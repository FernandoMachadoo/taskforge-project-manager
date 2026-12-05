package dev.taskforge;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.ResultActions;

/** Cada teste usa um IP próprio, porque o limitador vive enquanto o contexto viver. */
@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:ratelimit;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "app.login-limit.trusted-proxy-hops=1"
})
class LoginRateLimitIntegrationTest extends ApiTestSupport {

    private ResultActions attempt(String forwardedFor, String password) throws Exception {
        return send(
                post("/api/auth/login").header("X-Forwarded-For", forwardedFor),
                null,
                Map.of("email", ADMIN, "password", password));
    }

    @Test
    void sixthQuickFailureIsBlockedEvenWithTheRightPassword() throws Exception {
        for (int i = 0; i < 5; i++) {
            attempt("203.0.113.10", "errada").andExpect(status().isUnauthorized());
        }

        attempt("203.0.113.10", "errada")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.message").exists());
        attempt("203.0.113.10", PASSWORD).andExpect(status().isTooManyRequests());
        attempt("203.0.113.11", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void successfulLoginsDoNotCount() throws Exception {
        for (int i = 0; i < 12; i++) {
            attempt("203.0.113.20", PASSWORD).andExpect(status().isOk());
        }
    }

    @Test
    void forgedForwardedEntriesDoNotEscapeTheLimit() throws Exception {
        for (int i = 0; i < 5; i++) {
            attempt("198.51.100." + i + ", 203.0.113.30", "errada").andExpect(status().isUnauthorized());
        }

        attempt("198.51.100.99, 203.0.113.30, 10.0.0.7", "errada").andExpect(status().isTooManyRequests());
    }
}
