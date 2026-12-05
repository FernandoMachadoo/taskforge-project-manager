package dev.taskforge.config;

import dev.taskforge.domain.Notification;
import dev.taskforge.domain.Project;
import dev.taskforge.domain.Task;
import dev.taskforge.domain.TaskActivity;
import dev.taskforge.domain.TaskComment;
import dev.taskforge.domain.TaskStatus;
import dev.taskforge.domain.User;
import dev.taskforge.repository.NotificationRepository;
import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.repository.TaskActivityRepository;
import dev.taskforge.repository.TaskCommentRepository;
import dev.taskforge.repository.TaskRepository;
import dev.taskforge.repository.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cria os dados de demonstração, com datas relativas ao dia atual. Fora do modo demonstração só age em
 * banco vazio. No modo demonstração também repõe o que faltar a cada boot, sem apagar nada nem duplicar.
 */
@Component
public class DemoDataSeeder implements ApplicationRunner {

    private static final String DEMO_PASSWORD = "demo1234";
    private static final long RECENT_HOURS = 24;

    private final AppProperties properties;
    private final Clock clock;
    private final UserRepository users;
    private final ProjectRepository projects;
    private final TaskRepository tasks;
    private final TaskCommentRepository comments;
    private final TaskActivityRepository activity;
    private final NotificationRepository notifications;
    private final PasswordEncoder passwordEncoder;

    public DemoDataSeeder(
            AppProperties properties,
            Clock clock,
            UserRepository users,
            ProjectRepository projects,
            TaskRepository tasks,
            TaskCommentRepository comments,
            TaskActivityRepository activity,
            NotificationRepository notifications,
            PasswordEncoder passwordEncoder) {
        this.properties = properties;
        this.clock = clock;
        this.users = users;
        this.projects = projects;
        this.tasks = tasks;
        this.comments = comments;
        this.activity = activity;
        this.notifications = notifications;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.seedDemo() || (!properties.demoMode() && users.count() > 0)) {
            return;
        }

        List<User> team = DemoData.PEOPLE.stream().map(this::ensureUser).toList();
        for (int index = 0; index < DemoData.PROJECTS.size(); index++) {
            fill(index, ensureProject(DemoData.PROJECTS.get(index)), team);
        }
    }

    private User ensureUser(DemoData.Person person) {
        User user = users.findByEmail(person.email()).orElseGet(() -> users.save(
                new User(person.name(), person.email(), passwordEncoder.encode(DEMO_PASSWORD), person.role())));
        // As contas anunciadas na página inicial precisam continuar entrando com o perfil certo
        user.setRole(person.role());
        user.setActive(true);
        return user;
    }

    private Project ensureProject(DemoData.DemoProject demo) {
        return projects.findFirstByNameOrderByIdAsc(demo.name())
                .orElseGet(() -> projects.save(new Project(demo.name(), demo.description())));
    }

    /**
     * Repõe os exemplos pelo título, que no modo demonstração não pode ser reescrito. Uma descrição vazia
     * é preenchida; nada que já tenha conteúdo é sobrescrito.
     */
    private void fill(int projectIndex, Project project, List<User> team) {
        Map<String, Task> existing = tasks.search(project.getId(), null).stream()
                .collect(Collectors.toMap(Task::getTitle, Function.identity(), (first, second) ->
                        first.getId() < second.getId() ? first : second));

        for (DemoData.DemoTask planned : DemoData.TASKS) {
            if (planned.project() != projectIndex) {
                continue;
            }
            Task task = existing.get(planned.title());
            if (task == null) {
                create(planned, project, team);
            } else if (task.getDescription() == null || task.getDescription().isBlank()) {
                task.setDescription(planned.description());
            }
        }
    }

    private void create(DemoData.DemoTask demo, Project project, List<User> team) {
        Instant now = clock.instant();
        User manager = team.get(DemoData.MANAGER);
        User assignee = team.get(demo.assignee());
        // Prazos de entrega variados dão um tempo médio plausível ao relatório
        int leadDays = 4 + Math.floorMod(demo.title().length(), 11);
        Instant createdAt = now.minus(Math.max(leadDays - demo.dueInDays(), 1), ChronoUnit.DAYS);

        Task task = new Task(project, demo.title(), manager);
        task.setDescription(demo.description());
        task.setPriority(demo.priority());
        task.setAssignee(assignee);
        task.setDueDate(LocalDate.now(clock).plusDays(demo.dueInDays()));
        task.setCreatedAt(createdAt);
        Instant finishedAt = now.plus(Math.min(demo.dueInDays(), 0), ChronoUnit.DAYS);
        task.moveTo(demo.status(), finishedAt);
        tasks.save(task);

        log(task, manager, "criou a tarefa", createdAt);
        if (demo.status() != TaskStatus.TODO) {
            Instant movedAt = demo.status() == TaskStatus.DONE ? finishedAt : earliest(createdAt.plus(1, ChronoUnit.DAYS), now);
            log(task, assignee, "moveu para " + label(demo.status()), movedAt);
        }

        // As contas demo já abrem com notificações para mostrar o recurso
        boolean open = demo.status() != TaskStatus.DONE;
        if (open && (demo.assignee() == DemoData.MEMBER || demo.assignee() == DemoData.ADMIN)) {
            notifications.save(new Notification(
                    assignee, task, "%s atribuiu \"%s\" a você".formatted(manager.getName(), demo.title())));
        }

        for (DemoData.Remark remark : demo.remarks()) {
            User author = team.get(remark.author());
            Instant at = now.minus(remark.hoursAgo(), ChronoUnit.HOURS);
            TaskComment comment = new TaskComment(task, author, remark.body());
            comment.setCreatedAt(at);
            comments.save(comment);
            log(task, author, "comentou", at);

            if (remark.author() != DemoData.MANAGER && remark.hoursAgo() < RECENT_HOURS) {
                notifications.save(new Notification(
                        manager, task, "%s comentou em \"%s\"".formatted(author.getName(), demo.title())));
            }
        }
    }

    private void log(Task task, User actor, String message, Instant at) {
        TaskActivity entry = new TaskActivity(task, actor, message);
        entry.setCreatedAt(at);
        activity.save(entry);
    }

    private Instant earliest(Instant first, Instant second) {
        return first.isBefore(second) ? first : second;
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
