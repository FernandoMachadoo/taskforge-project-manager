package dev.taskforge.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.taskforge.TaskforgeApplication;
import org.junit.jupiter.api.Test;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;

class ProductionGuardTest {

    private static final String STRONG = "k3Jq9vXz2LmPa7RtYw4Nc8HsBd6FgUe1";
    private static final String POSTGRES = "jdbc:postgresql://db.example/taskforge";

    @Test
    void acceptsStrongSecretAndPostgres() {
        assertThat(ProductionGuard.problems(STRONG, POSTGRES)).isEmpty();
    }

    @Test
    void rejectsWeakSecrets() {
        assertThat(ProductionGuard.problems(null, POSTGRES)).hasSize(1);
        assertThat(ProductionGuard.problems("curto", POSTGRES)).hasSize(1);
        assertThat(ProductionGuard.problems("a".repeat(64), POSTGRES)).hasSize(1);
        assertThat(ProductionGuard.problems("dev-only-secret-troque-em-producao-0123456789", POSTGRES)).hasSize(1);
    }

    @Test
    void rejectsMissingOrInMemoryDatabase() {
        assertThat(ProductionGuard.problems(STRONG, "")).hasSize(1);
        assertThat(ProductionGuard.problems(STRONG, "jdbc:h2:mem:x")).hasSize(1);
    }

    @Test
    void prodProfileDoesNotBootWithoutSettings() {
        var application = new SpringApplicationBuilder(TaskforgeApplication.class)
                .web(WebApplicationType.SERVLET)
                .profiles("prod");

        assertThatThrownBy(() -> application.run("--server.port=0", "--JWT_SECRET=", "--DATABASE_URL="))
                .hasStackTraceContaining("Defina JWT_SECRET")
                .hasStackTraceContaining("Defina DATABASE_URL");
    }
}
