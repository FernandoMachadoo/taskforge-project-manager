package dev.taskforge.security;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.taskforge.config.AppProperties;
import dev.taskforge.web.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class LoginRateLimiterTest {

    private Instant now = Instant.parse("2026-03-10T12:00:00Z");

    private final Clock clock = new Clock() {
        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    };

    private final LoginRateLimiter limiter = new LoginRateLimiter(
            new AppProperties(null, 8, null, false, false, ZoneOffset.UTC,
                    new AppProperties.LoginLimit(2, 60, 0), null, null),
            clock);

    @Test
    void windowExpires() {
        limiter.acquire("ip");
        limiter.acquire("ip");
        assertThatThrownBy(() -> limiter.acquire("ip")).isInstanceOf(ApiException.class);

        now = now.plusSeconds(60);

        assertThatCode(() -> limiter.acquire("ip")).doesNotThrowAnyException();
    }

    @Test
    void releasedAttemptsDoNotCount() {
        for (int i = 0; i < 10; i++) {
            limiter.release("ip", limiter.acquire("ip"));
        }
        assertThatCode(() -> limiter.acquire("ip")).doesNotThrowAnyException();
    }
}
