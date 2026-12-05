package dev.taskforge.service;

import dev.taskforge.config.AppProperties;
import dev.taskforge.domain.Project;
import dev.taskforge.domain.Task;
import dev.taskforge.domain.TaskComment;
import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.repository.TaskCommentRepository;
import dev.taskforge.repository.TaskRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Expira o que visitantes criaram na demonstração (projetos, tarefas e comentários). Apaga dados em
 * definitivo, por isso só roda com DEMO_MODE e DEMO_RESET_ENABLED ligados. Contas e conteúdo de exemplo
 * nunca são removidos.
 */
@Component
public class DemoResetJob {

    private static final Logger LOG = LoggerFactory.getLogger(DemoResetJob.class);

    private final boolean enabled;
    private final int maxAgeHours;
    private final Clock clock;
    private final DemoContent content;
    private final ProjectRepository projects;
    private final TaskRepository tasks;
    private final TaskCommentRepository comments;

    public DemoResetJob(
            AppProperties properties,
            Clock clock,
            DemoContent content,
            ProjectRepository projects,
            TaskRepository tasks,
            TaskCommentRepository comments) {
        this.enabled = properties.demoMode() && properties.demoReset().enabled();
        this.maxAgeHours = properties.demoReset().maxAgeHours();
        this.clock = clock;
        this.content = content;
        this.projects = projects;
        this.tasks = tasks;
        this.comments = comments;
    }

    /** No boot (depois do seed) e em intervalos regulares. */
    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(
            initialDelayString = "${app.demo-reset.interval-minutes:60}",
            fixedDelayString = "${app.demo-reset.interval-minutes:60}",
            timeUnit = TimeUnit.MINUTES)
    @Transactional
    public void expireVisitorContent() {
        if (!enabled) {
            return;
        }
        Instant cutoff = clock.instant().minus(maxAgeHours, ChronoUnit.HOURS);

        List<TaskComment> oldComments = comments.findByCreatedAtBefore(cutoff).stream()
                .filter(comment -> !content.isSeeded(comment))
                .toList();
        comments.deleteAll(oldComments);

        List<Task> oldTasks = tasks.findByCreatedAtBefore(cutoff).stream()
                .filter(task -> !content.isSeeded(task))
                .toList();
        tasks.deleteAll(oldTasks);

        // Um projeto antigo com tarefa recente fica até ela também expirar
        List<Project> oldProjects = projects.findByCreatedAtBefore(cutoff).stream()
                .filter(project -> !content.isSeeded(project))
                .filter(project -> tasks.countByProjectId(project.getId()) == 0)
                .toList();
        projects.deleteAll(oldProjects);

        if (!oldComments.isEmpty() || !oldTasks.isEmpty() || !oldProjects.isEmpty()) {
            LOG.info("Conteúdo de visitantes expirado: {} comentários, {} tarefas, {} projetos",
                    oldComments.size(), oldTasks.size(), oldProjects.size());
        }
    }
}
