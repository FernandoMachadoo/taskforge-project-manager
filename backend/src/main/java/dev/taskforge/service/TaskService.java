package dev.taskforge.service;

import dev.taskforge.domain.Project;
import dev.taskforge.domain.Task;
import dev.taskforge.domain.TaskActivity;
import dev.taskforge.domain.TaskComment;
import dev.taskforge.domain.TaskStatus;
import dev.taskforge.domain.User;
import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.repository.TaskActivityRepository;
import dev.taskforge.repository.TaskCommentRepository;
import dev.taskforge.repository.TaskRepository;
import dev.taskforge.repository.UserRepository;
import dev.taskforge.security.CurrentUser;
import dev.taskforge.web.ApiException;
import dev.taskforge.web.dto.Dtos.ActivityResponse;
import dev.taskforge.web.dto.Dtos.CommentResponse;
import dev.taskforge.web.dto.Dtos.TaskRequest;
import dev.taskforge.web.dto.Dtos.TaskResponse;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TaskService {

    private final TaskRepository tasks;
    private final ProjectRepository projects;
    private final UserRepository users;
    private final TaskCommentRepository comments;
    private final TaskActivityRepository activity;
    private final NotificationService notifications;
    private final DemoPolicy demo;
    private final Clock clock;

    public TaskService(
            TaskRepository tasks,
            ProjectRepository projects,
            UserRepository users,
            TaskCommentRepository comments,
            TaskActivityRepository activity,
            NotificationService notifications,
            DemoPolicy demo,
            Clock clock) {
        this.demo = demo;
        this.clock = clock;
        this.tasks = tasks;
        this.projects = projects;
        this.users = users;
        this.comments = comments;
        this.activity = activity;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> search(Long projectId, Long assigneeId) {
        LocalDate today = today();
        return tasks.search(projectId, assigneeId).stream().map(task -> TaskResponse.from(task, today)).toList();
    }

    @Transactional
    public TaskResponse create(TaskRequest request, CurrentUser actor) {
        demo.checkNewTask();
        Project project = findProject(request.projectId());
        demo.checkReservedTitle(project, request.title().trim(), null);
        Task task = new Task(project, request.title().trim(), users.getReferenceById(actor.id()));
        apply(task, request);
        tasks.save(task);
        record(task, actor, "criou a tarefa");
        notifyAssigned(task, actor);
        return TaskResponse.from(task, today());
    }

    @Transactional
    public TaskResponse update(Long id, TaskRequest request, CurrentUser actor) {
        Task task = findTask(id);
        Long previousAssignee = task.getAssignee() == null ? null : task.getAssignee().getId();

        Project project = findProject(request.projectId());
        String title = request.title().trim();
        demo.checkTaskRewrite(task, project.getId(), title, request.description());
        demo.checkReservedTitle(project, title, id);

        task.setProject(project);
        task.setTitle(title);
        apply(task, request);

        Long currentAssignee = task.getAssignee() == null ? null : task.getAssignee().getId();
        if (!Objects.equals(previousAssignee, currentAssignee)) {
            record(task, actor, task.getAssignee() == null
                    ? "removeu o responsável"
                    : "atribuiu a " + task.getAssignee().getName());
            notifyAssigned(task, actor);
        } else {
            record(task, actor, "editou a tarefa");
        }
        return TaskResponse.from(task, today());
    }

    @Transactional
    public TaskResponse move(Long id, TaskStatus status, CurrentUser actor) {
        Task task = findTask(id);
        boolean isAssignee = task.getAssignee() != null && task.getAssignee().getId().equals(actor.id());
        if (!actor.canManage() && !isAssignee) {
            throw ApiException.forbidden("Você só pode mover tarefas atribuídas a você.");
        }

        if (task.getStatus() != status) {
            task.moveTo(status, clock.instant());
            record(task, actor, "moveu para " + label(status));
            notifications.notify(task.getAssignee(), actor, task,
                    "%s moveu \"%s\" para %s".formatted(actor.name(), task.getTitle(), label(status)));
            if (status == TaskStatus.DONE && !sameUser(task.getCreatedBy(), task.getAssignee())) {
                notifications.notify(task.getCreatedBy(), actor, task,
                        "%s concluiu \"%s\"".formatted(actor.name(), task.getTitle()));
            }
        }
        return TaskResponse.from(task, today());
    }

    @Transactional
    public void delete(Long id) {
        Task task = findTask(id);
        demo.checkTaskRemoval(task);
        tasks.delete(task);
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> comments(Long id) {
        findTask(id);
        return comments.findForTask(id).stream().map(CommentResponse::from).toList();
    }

    @Transactional
    public CommentResponse addComment(Long id, String body, CurrentUser actor) {
        Task task = findTask(id);
        demo.checkNewComment(id);
        TaskComment comment = comments.save(new TaskComment(task, users.getReferenceById(actor.id()), body.trim()));
        record(task, actor, "comentou");

        String message = "%s comentou em \"%s\"".formatted(actor.name(), task.getTitle());
        notifications.notify(task.getAssignee(), actor, task, message);
        if (!sameUser(task.getCreatedBy(), task.getAssignee())) {
            notifications.notify(task.getCreatedBy(), actor, task, message);
        }
        return new CommentResponse(
                comment.getId(),
                new dev.taskforge.web.dto.Dtos.Person(actor.id(), actor.name()),
                comment.getBody(),
                comment.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public List<ActivityResponse> activity(Long id) {
        findTask(id);
        return activity.findForTask(id).stream().map(ActivityResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<ActivityResponse> recentActivity(int limit) {
        return activity.findRecent(PageRequest.of(0, limit)).stream().map(ActivityResponse::from).toList();
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    private void record(Task task, CurrentUser actor, String message) {
        activity.save(new TaskActivity(task, users.getReferenceById(actor.id()), message));
        demo.rotateActivity(task.getId());
    }

    private void apply(Task task, TaskRequest request) {
        task.setDescription(request.description());
        task.setPriority(request.priority());
        task.setDueDate(request.dueDate());
        task.setAssignee(request.assigneeId() == null ? null : findAssignee(request.assigneeId()));
    }

    private void notifyAssigned(Task task, CurrentUser actor) {
        notifications.notify(task.getAssignee(), actor, task,
                "%s atribuiu \"%s\" a você".formatted(actor.name(), task.getTitle()));
    }

    private boolean sameUser(User first, User second) {
        return first != null && second != null && first.getId().equals(second.getId());
    }

    private Task findTask(Long id) {
        return tasks.findById(id).orElseThrow(() -> ApiException.notFound("Tarefa não encontrada."));
    }

    private Project findProject(Long id) {
        return projects.findById(id).orElseThrow(() -> ApiException.notFound("Projeto não encontrado."));
    }

    private User findAssignee(Long id) {
        User user = users.findById(id).orElseThrow(() -> ApiException.notFound("Responsável não encontrado."));
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Este usuário está inativo.");
        }
        return user;
    }

    private String label(TaskStatus status) {
        return switch (status) {
            case TODO -> "A fazer";
            case IN_PROGRESS -> "Em andamento";
            case REVIEW -> "Em revisão";
            case DONE -> "Concluído";
        };
    }
}
