package dev.taskforge.web.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import dev.taskforge.domain.Notification;
import dev.taskforge.domain.Project;
import dev.taskforge.domain.Role;
import dev.taskforge.domain.Task;
import dev.taskforge.domain.TaskActivity;
import dev.taskforge.domain.TaskComment;
import dev.taskforge.domain.TaskPriority;
import dev.taskforge.domain.TaskStatus;
import dev.taskforge.domain.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Contratos de entrada e saída da API. */
public final class Dtos {

    private Dtos() {
    }

    public record LoginRequest(
            @NotBlank(message = "Informe o e-mail.") @Size(max = 254, message = "E-mail longo demais.") String email,
            @NotBlank(message = "Informe a senha.") @Size(max = 72, message = "A senha tem no máximo 72 caracteres.")
            String password) {
    }

    public record LoginResponse(String token, UserResponse user) {
    }

    public record UserResponse(
            Long id, String name, @JsonInclude(JsonInclude.Include.NON_NULL) String email, Role role, boolean active) {
        public static UserResponse from(User user) {
            return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole(), user.isActive());
        }

        public static UserResponse withoutEmail(User user) {
            return new UserResponse(user.getId(), user.getName(), null, user.getRole(), user.isActive());
        }
    }

    public record UserCreateRequest(
            @NotBlank(message = "Informe o nome.") @Size(max = 120, message = "O nome tem no máximo 120 caracteres.")
            String name,
            @NotBlank(message = "Informe o e-mail.") @Email(message = "E-mail inválido.")
            @Size(max = 254, message = "E-mail longo demais.") String email,
            @NotBlank @Size(min = 8, max = 72, message = "A senha precisa ter de 8 a 72 caracteres.") String password,
            @NotNull(message = "Informe o perfil.") Role role) {
    }

    public record UserUpdateRequest(Role role, Boolean active) {
    }

    public record ProjectRequest(
            @NotBlank(message = "Informe o nome do projeto.") @Size(max = 120) String name,
            @Size(max = 500) String description) {
    }

    public record ProjectResponse(Long id, String name, String description) {
        public static ProjectResponse from(Project project) {
            return new ProjectResponse(project.getId(), project.getName(), project.getDescription());
        }
    }

    public record TaskRequest(
            @NotNull(message = "Selecione o projeto.") Long projectId,
            @NotBlank(message = "Informe o título.") @Size(max = 160) String title,
            @Size(max = 2000) String description,
            @NotNull(message = "Informe a prioridade.") TaskPriority priority,
            Long assigneeId,
            LocalDate dueDate) {
    }

    public record TaskStatusRequest(@NotNull(message = "Informe o status.") TaskStatus status) {
    }

    public record Person(Long id, String name) {
    }

    public record TaskResponse(
            Long id,
            Long projectId,
            String projectName,
            String title,
            String description,
            TaskStatus status,
            TaskPriority priority,
            Person assignee,
            LocalDate dueDate,
            boolean overdue,
            Instant createdAt) {

        public static TaskResponse from(Task task, LocalDate today) {
            User assignee = task.getAssignee();
            return new TaskResponse(
                    task.getId(),
                    task.getProject().getId(),
                    task.getProject().getName(),
                    task.getTitle(),
                    task.getDescription(),
                    task.getStatus(),
                    task.getPriority(),
                    assignee == null ? null : new Person(assignee.getId(), assignee.getName()),
                    task.getDueDate(),
                    task.isOverdue(today),
                    task.getCreatedAt());
        }
    }

    public record NotificationResponse(Long id, String message, Long taskId, boolean read, Instant createdAt) {
        public static NotificationResponse from(Notification notification) {
            Task task = notification.getTask();
            return new NotificationResponse(
                    notification.getId(),
                    notification.getMessage(),
                    task == null ? null : task.getId(),
                    notification.isRead(),
                    notification.getCreatedAt());
        }
    }

    public record CommentRequest(
            @NotBlank(message = "Escreva um comentário.") @Size(max = 1000, message = "O limite é de 1000 caracteres.") String body) {
    }

    public record CommentResponse(Long id, Person author, String body, Instant createdAt) {
        public static CommentResponse from(TaskComment comment) {
            User author = comment.getAuthor();
            return new CommentResponse(
                    comment.getId(),
                    author == null ? null : new Person(author.getId(), author.getName()),
                    comment.getBody(),
                    comment.getCreatedAt());
        }
    }

    public record ActivityResponse(Long id, Person actor, String message, Long taskId, String taskTitle, Instant createdAt) {
        public static ActivityResponse from(TaskActivity activity) {
            User actor = activity.getActor();
            return new ActivityResponse(
                    activity.getId(),
                    actor == null ? null : new Person(actor.getId(), actor.getName()),
                    activity.getMessage(),
                    activity.getTask().getId(),
                    activity.getTask().getTitle(),
                    activity.getCreatedAt());
        }
    }

    public record StatusCount(TaskStatus status, long total) {
    }

    public record WeekCount(LocalDate weekStart, long created, long completed) {
    }

    public record Workload(Long userId, String name, long open, long overdue) {
    }

    public record ProjectProgress(Long id, String name, long total, long done) {
    }

    public record ReportOverview(
            long total,
            long open,
            long overdue,
            long completedLast7Days,
            double avgCycleDays,
            List<StatusCount> byStatus,
            List<WeekCount> completedByWeek,
            List<Workload> workload,
            List<ProjectProgress> projects) {
    }
}
