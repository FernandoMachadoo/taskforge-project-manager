package dev.taskforge.service;

import dev.taskforge.config.DemoData;
import dev.taskforge.domain.Project;
import dev.taskforge.domain.Task;
import dev.taskforge.domain.TaskComment;
import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.repository.TaskCommentRepository;
import dev.taskforge.repository.TaskRepository;
import org.springframework.stereotype.Component;

/**
 * Distingue o conteúdo de exemplo do criado por visitantes, sem coluna extra no banco: é semeado o
 * registro mais antigo com um dos nomes, títulos ou textos conhecidos, no lugar original.
 */
@Component
public class DemoContent {

    private final ProjectRepository projects;
    private final TaskRepository tasks;
    private final TaskCommentRepository comments;

    public DemoContent(ProjectRepository projects, TaskRepository tasks, TaskCommentRepository comments) {
        this.projects = projects;
        this.tasks = tasks;
        this.comments = comments;
    }

    public boolean isSeeded(Project project) {
        return DemoData.isDemoProjectName(project.getName())
                && projects.findFirstByNameOrderByIdAsc(project.getName())
                        .filter(original -> original.getId().equals(project.getId()))
                        .isPresent();
    }

    public boolean isSeeded(Task task) {
        return DemoData.isDemoTaskTitle(task.getProject().getName(), task.getTitle())
                && isSeeded(task.getProject())
                && tasks.findFirstByProjectIdAndTitleOrderByIdAsc(task.getProject().getId(), task.getTitle())
                        .filter(original -> original.getId().equals(task.getId()))
                        .isPresent();
    }

    public boolean isSeeded(TaskComment comment) {
        Task task = comment.getTask();
        return DemoData.isDemoRemark(task.getProject().getName(), task.getTitle(), comment.getBody())
                && isSeeded(task)
                && comments.findFirstByTaskIdAndBodyOrderByIdAsc(task.getId(), comment.getBody())
                        .filter(original -> original.getId().equals(comment.getId()))
                        .isPresent();
    }
}
