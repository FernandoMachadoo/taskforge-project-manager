package dev.taskforge.security;

import dev.taskforge.config.AppProperties;
import dev.taskforge.web.ApiException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Limite de falhas de login por IP, em memória (há uma única instância da API).
 * A tentativa é reservada antes de conferir a senha, para que requisições paralelas não furem o limite,
 * e devolvida quando não resulta em falha.
 */
@Component
public class LoginRateLimiter {

    private static final int MAX_TRACKED_KEYS = 10_000;

    private final Map<String, Deque<Instant>> attempts = new ConcurrentHashMap<>();
    private final Clock clock;
    private final int maxFailures;
    private final Duration window;

    public LoginRateLimiter(AppProperties properties, Clock clock) {
        this.clock = clock;
        this.maxFailures = properties.loginLimit().maxFailures();
        this.window = Duration.ofSeconds(properties.loginLimit().windowSeconds());
    }

    /** @return a reserva, a ser devolvida com {@link #release} se a tentativa não falhar */
    public Instant acquire(String key) {
        Instant now = clock.instant();
        if (attempts.size() >= MAX_TRACKED_KEYS) {
            purge(now);
        }
        long[] retryAfter = {0};
        attempts.compute(key, (ignored, current) -> {
            Deque<Instant> recent = current == null ? new ArrayDeque<>() : current;
            expire(recent, now);
            if (recent.size() >= maxFailures) {
                retryAfter[0] = Math.max(1, Duration.between(now, recent.peekFirst().plus(window)).toSeconds());
            } else {
                recent.addLast(now);
            }
            return recent;
        });
        if (retryAfter[0] > 0) {
            throw ApiException.tooManyRequests(
                    "Muitas tentativas de login. Aguarde um instante e tente de novo.", retryAfter[0]);
        }
        return now;
    }

    public void release(String key, Instant reservation) {
        attempts.computeIfPresent(key, (ignored, recent) -> {
            recent.removeLastOccurrence(reservation);
            return recent.isEmpty() ? null : recent;
        });
    }

    private void expire(Deque<Instant> recent, Instant now) {
        while (!recent.isEmpty() && !recent.peekFirst().plus(window).isAfter(now)) {
            recent.removeFirst();
        }
    }

    private void purge(Instant now) {
        for (String key : attempts.keySet()) {
            attempts.computeIfPresent(key, (ignored, recent) -> {
                expire(recent, now);
                return recent.isEmpty() ? null : recent;
            });
        }
        // Sob ataque distribuído, a memória vale mais que o histórico
        if (attempts.size() >= MAX_TRACKED_KEYS) {
            attempts.clear();
        }
    }
}
