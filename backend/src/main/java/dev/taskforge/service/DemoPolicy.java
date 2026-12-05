package dev.taskforge.service;

import dev.taskforge.config.AppProperties;
import dev.taskforge.config.DemoData;
import dev.taskforge.domain.Project;
import dev.taskforge.domain.Task;
import dev.taskforge.repository.NotificationRepository;
import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.repository.TaskActivityRepository;
import dev.taskforge.repository.TaskCommentRepository;
import dev.taskforge.repository.TaskRepository;
import dev.taskforge.web.ApiException;
import java.util.Objects;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

/** Regras que protegem a demonstração pública, cuja senha de administração é conhecida. */
@Component
public class DemoPolicy {

    private final boolean enabled;
    private final AppProperties.DemoLimits limits;
    private final ProjectRepository projects;
    private final TaskRepository tasks;
    private final TaskCommentRepository comments;
    private final TaskActivityRepository activity;
    private final NotificationRepository notifications;
    private final DemoContent content;

    public DemoPolicy(
            AppProperties properties,
            ProjectRepository projects,
            TaskRepository tasks,
            TaskCommentRepository comments,
            TaskActivityRepository activity,
            NotificationRepository notifications,
            DemoContent content) {
        this.content = content;
        this.enabled = properties.demoMode();
        this.limits = properties.demoLimits();
        this.projects = projects;
        this.tasks = tasks;
        this.comments = comments;
        this.activity = activity;
        this.notifications = notifications;
    }

    public void checkUserManagement() {
        if (enabled) {
            throw ApiException.forbidden("Na demonstração pública não é possível criar ou alterar usuários.");
        }
    }

    public void checkProjectRemoval(Project project) {
        if (enabled && content.isSeeded(project)) {
            throw ApiException.forbidden("Os projetos de exemplo não podem ser excluídos na demonstração.");
        }
    }

    public void checkTaskRemoval(Task task) {
        if (enabled && content.isSeeded(task)) {
            throw ApiException.forbidden("As tarefas de exemplo não podem ser excluídas na demonstração.");
        }
    }

    /** Trocar de projeto também é bloqueado: tiraria a tarefa do lugar que a identifica como exemplo. */
    public void checkTaskRewrite(Task task, Long projectId, String title, String description) {
        if (enabled
                && content.isSeeded(task)
                && (!task.getProject().getId().equals(projectId)
                        || !task.getTitle().equals(title)
                        || !Objects.equals(task.getDescription(), description))) {
            throw ApiException.forbidden(
                    "Nas tarefas de exemplo da demonstração, título, descrição e projeto não podem ser alterados.");
        }
    }

    /** Impede uma segunda tarefa com título de exemplo no mesmo projeto, que confundiria a identificação. */
    public void checkReservedTitle(Project project, String title, Long taskId) {
        if (enabled
                && DemoData.isDemoTaskTitle(project.getName(), title)
                && content.isSeeded(project)
                && tasks.findFirstByProjectIdAndTitleOrderByIdAsc(project.getId(), title)
                        .filter(existing -> !existing.getId().equals(taskId))
                        .isPresent()) {
            throw ApiException.conflict("Já existe uma tarefa de exemplo com este título neste projeto.");
        }
    }

    public void checkNewProject() {
        if (enabled && projects.count() >= limits.projects()) {
            throw limitReached("projetos");
        }
    }

    public void checkNewTask() {
        if (enabled && tasks.count() >= limits.tasks()) {
            throw limitReached("tarefas");
        }
    }

    public void checkNewComment(Long taskId) {
        if (enabled
                && (comments.count() >= limits.comments() || comments.countByTaskId(taskId) >= limits.commentsPerTask())) {
            throw limitReached("comentários");
        }
    }

    /** O histórico funciona como um log rotativo: ao passar do teto, saem os registros mais antigos. */
    public void rotateActivity(Long taskId) {
        if (!enabled) {
            return;
        }
        long excess = activity.countByTaskId(taskId) - limits.activityPerTask();
        if (excess > 0) {
            activity.deleteAll(activity.findByTaskIdOrderByCreatedAtAscIdAsc(taskId, PageRequest.of(0, (int) excess)));
        }
    }

    public void rotateNotifications(Long userId) {
        if (!enabled) {
            return;
        }
        long excess = notifications.countByUserId(userId) - limits.notificationsPerUser();
        if (excess > 0) {
            notifications.deleteAll(
                    notifications.findByUserIdOrderByCreatedAtAscIdAsc(userId, PageRequest.of(0, (int) excess)));
        }
    }

    private ApiException limitReached(String what) {
        return ApiException.conflict("A demonstração atingiu o limite de " + what + ".");
    }
}
