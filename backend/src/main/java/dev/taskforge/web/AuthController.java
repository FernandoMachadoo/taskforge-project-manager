package dev.taskforge.web;

import dev.taskforge.security.ClientIpResolver;
import dev.taskforge.security.CurrentUser;
import dev.taskforge.security.LoginRateLimiter;
import dev.taskforge.service.UserService;
import dev.taskforge.web.dto.Dtos.LoginRequest;
import dev.taskforge.web.dto.Dtos.LoginResponse;
import dev.taskforge.web.dto.Dtos.UserResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {

    private final UserService users;
    private final LoginRateLimiter limiter;
    private final ClientIpResolver clientIp;

    public AuthController(UserService users, LoginRateLimiter limiter, ClientIpResolver clientIp) {
        this.users = users;
        this.limiter = limiter;
        this.clientIp = clientIp;
    }

    @PostMapping("/api/auth/login")
    LoginResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest servletRequest) {
        String ip = clientIp.resolve(servletRequest);
        Instant reservation = limiter.acquire(ip);
        boolean failed = false;
        try {
            return users.login(request);
        } catch (ApiException error) {
            failed = error.getStatus() == HttpStatus.UNAUTHORIZED;
            throw error;
        } finally {
            if (!failed) {
                limiter.release(ip, reservation);
            }
        }
    }

    @GetMapping("/api/auth/me")
    UserResponse me(@AuthenticationPrincipal CurrentUser user) {
        return users.get(user.id());
    }

    @GetMapping("/health")
    Map<String, String> health() {
        return Map.of("status", "ok");
    }
}
