package dev.taskforge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.transaction.annotation.Transactional;

/** Às 23h de 9 de março em São Paulo já é dia 10 em UTC. */
@SpringBootTest(properties =
        "spring.datasource.url=jdbc:h2:mem:timezone;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1")
@Import(TimeZoneIntegrationTest.LateNight.class)
@Transactional
class TimeZoneIntegrationTest extends ApiTestSupport {

    @Autowired
    private Clock clock;

    @TestConfiguration
    static class LateNight {
        @Bean
        @Primary
        Clock fixedClock(Clock clock) {
            return Clock.fixed(Instant.parse("2026-03-10T02:00:00Z"), clock.getZone());
        }
    }

    private void assertOverdue(String dueDate, boolean overdue) throws Exception {
        String manager = token(MANAGER);
        var body = Map.of(
                "projectId", projects(manager).get(0).get("id").asLong(),
                "title", "Prazo", "priority", "LOW", "dueDate", dueDate);
        send(post("/api/tasks"), manager, body)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.overdue").value(overdue));
    }

    @Test
    void dueTodayInSaoPauloIsNotOverdue() throws Exception {
        assertOverdue("2026-03-09", false);
        assertOverdue("2026-03-08", true);
        send(get("/api/reports/overview"), token(MANAGER), null)
                .andExpect(jsonPath("$.completedByWeek[7].weekStart").value("2026-03-09"));
    }

    @Test
    void zoneIsSaoPaulo() {
        assertThat(clock.getZone()).isEqualTo(ZoneId.of("America/Sao_Paulo"));
    }
}
