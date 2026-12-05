package dev.taskforge.web;

import dev.taskforge.security.CurrentUser;
import dev.taskforge.service.TaskService;
import dev.taskforge.web.dto.Dtos.ActivityResponse;
import dev.taskforge.web.dto.Dtos.CommentRequest;
import dev.taskforge.web.dto.Dtos.CommentResponse;
import dev.taskforge.web.dto.Dtos.TaskRequest;
import dev.taskforge.web.dto.Dtos.TaskResponse;
import dev.taskforge.web.dto.Dtos.TaskStatusRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private static final int MAX_ACTIVITY = 50;

    private final TaskService tasks;

    public TaskController(TaskService tasks) {
        this.tasks = tasks;
    }

    @GetMapping
    List<TaskResponse> search(
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Long assigneeId) {
        return tasks.search(projectId, assigneeId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    TaskResponse create(@Valid @RequestBody TaskRequest request, @AuthenticationPrincipal CurrentUser actor) {
        return tasks.create(request, actor);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    TaskResponse update(
            @PathVariable Long id,
            @Valid @RequestBody TaskRequest request,
            @AuthenticationPrincipal CurrentUser actor) {
        return tasks.update(id, request, actor);
    }

    @PatchMapping("/{id}/status")
    TaskResponse move(
            @PathVariable Long id,
            @Valid @RequestBody TaskStatusRequest request,
            @AuthenticationPrincipal CurrentUser actor) {
        return tasks.move(id, request.status(), actor);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    void delete(@PathVariable Long id) {
        tasks.delete(id);
    }

    @GetMapping("/{id}/comments")
    List<CommentResponse> comments(@PathVariable Long id) {
        return tasks.comments(id);
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    CommentResponse addComment(
            @PathVariable Long id,
            @Valid @RequestBody CommentRequest request,
            @AuthenticationPrincipal CurrentUser actor) {
        return tasks.addComment(id, request.body(), actor);
    }

    @GetMapping("/{id}/activity")
    List<ActivityResponse> activity(@PathVariable Long id) {
        return tasks.activity(id);
    }

    @GetMapping("/activity")
    List<ActivityResponse> recentActivity(@RequestParam(defaultValue = "12") int limit) {
        return tasks.recentActivity(Math.max(1, Math.min(limit, MAX_ACTIVITY)));
    }
}
