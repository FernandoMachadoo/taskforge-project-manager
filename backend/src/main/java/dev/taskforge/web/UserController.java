package dev.taskforge.web;

import dev.taskforge.security.CurrentUser;
import dev.taskforge.service.UserService;
import dev.taskforge.web.dto.Dtos.UserCreateRequest;
import dev.taskforge.web.dto.Dtos.UserResponse;
import dev.taskforge.web.dto.Dtos.UserUpdateRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService users;

    public UserController(UserService users) {
        this.users = users;
    }

    @GetMapping
    List<UserResponse> list(@AuthenticationPrincipal CurrentUser viewer) {
        return users.list(viewer);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    UserResponse create(@Valid @RequestBody UserCreateRequest request) {
        return users.create(request);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    UserResponse update(
            @PathVariable Long id,
            @RequestBody UserUpdateRequest request,
            @AuthenticationPrincipal CurrentUser actor) {
        return users.update(id, request, actor);
    }
}
