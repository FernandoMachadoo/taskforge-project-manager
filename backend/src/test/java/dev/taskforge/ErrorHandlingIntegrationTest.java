package dev.taskforge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.taskforge.service.ProjectService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:errors;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1")
@ExtendWith(OutputCaptureExtension.class)
class ErrorHandlingIntegrationTest extends ApiTestSupport {

    @MockitoBean
    private ProjectService projectService;

    @Autowired
    private TestRestTemplate http;

    @Test
    void unexpectedFailureReturnsGenericMessage() throws Exception {
        when(projectService.list()).thenThrow(new IllegalStateException("detalhe interno"));

        send(get("/api/projects"), token(MANAGER), null)
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value("Algo deu errado. Tente novamente em instantes."));
    }

    @Test
    void logShowsCausesWithoutTheirMessages(CapturedOutput output) throws Exception {
        when(projectService.list()).thenThrow(new IllegalStateException(
                "segredo-externo", new UnsupportedOperationException("pessoa@exemplo.dev")));

        send(get("/api/projects"), token(MANAGER), null).andExpect(status().isInternalServerError());

        assertThat(output)
                .contains("Erro inesperado: java.lang.IllegalStateException")
                .contains("Causado por: java.lang.UnsupportedOperationException")
                .contains("  at dev.taskforge.")
                .doesNotContain("segredo-externo")
                .doesNotContain("pessoa@exemplo.dev");
    }

    @Test
    void integrityViolationReturnsConflict() throws Exception {
        when(projectService.list()).thenThrow(new DataIntegrityViolationException("duplicado"));

        send(get("/api/projects"), token(MANAGER), null).andExpect(status().isConflict());
    }

    @Test
    void errorPageIsNotHiddenBehindUnauthorized() {
        assertThat(http.getForEntity("/error", String.class).getStatusCode()).isNotEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
