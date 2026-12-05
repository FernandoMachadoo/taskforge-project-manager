package dev.taskforge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class HardeningIntegrationTest extends ApiTestSupport {

    private Map<String, Object> newUser(String name, String email, String password) {
        return Map.of("name", name, "email", email, "password", password, "role", "MANAGER");
    }

    @Test
    void memberSeesTeamWithoutEmails() throws Exception {
        JsonNode list = read(send(get("/api/users"), token(MEMBER), null).andExpect(status().isOk()));

        assertThat(list).isNotEmpty().allSatisfy(user -> {
            assertThat(user.has("email")).isFalse();
            assertThat(user.get("id").asLong()).isPositive();
            assertThat(user.get("name").asText()).isNotBlank();
            assertThat(user.has("active")).isTrue();
        });
        send(get("/api/users"), token(MANAGER), null).andExpect(jsonPath("$[0].email").exists());
        send(get("/api/auth/me"), token(MEMBER), null).andExpect(jsonPath("$.email").value(MEMBER));
    }

    @Test
    void workloadIdentifiesPeopleById() throws Exception {
        JsonNode report = read(send(get("/api/reports/overview"), token(MANAGER), null));
        long memberId = userId(MEMBER);

        assertThat(report.get("workload"))
                .anySatisfy(item -> assertThat(item.get("userId").asLong()).isEqualTo(memberId));
    }

    @Test
    void outsideDemoModeUsersAndSeedProjectsAreManageable() throws Exception {
        String admin = token(ADMIN);

        send(post("/api/users"), admin, newUser("Nova", "nova@taskforge.dev", "senha-segura"))
                .andExpect(status().isCreated());
        send(delete("/api/projects/" + projects(admin).get(0).get("id").asLong()), admin, null)
                .andExpect(status().isNoContent());
    }

    @Test
    void rejectsOversizedLoginFields() throws Exception {
        send(post("/api/auth/login"), null, Map.of("email", "a".repeat(300), "password", PASSWORD))
                .andExpect(status().isBadRequest());
        send(post("/api/auth/login"), null, Map.of("email", ADMIN, "password", "x".repeat(73)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsOversizedUserFields() throws Exception {
        String admin = token(ADMIN);
        String longEmail = "a".repeat(60) + "@" + ("b".repeat(60) + ".").repeat(4) + "dev";

        send(post("/api/users"), admin, newUser("Nova", longEmail, "senha-segura")).andExpect(status().isBadRequest());
        // 40 caracteres, mas 80 bytes: acima do que o BCrypt aceita
        send(post("/api/users"), admin, newUser("Nova", "nova@taskforge.dev", "é".repeat(40)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("A senha é longa demais."));
    }

    @Test
    void longNotificationIsTruncatedInsteadOfFailing() throws Exception {
        String longName = "N".repeat(120);
        send(post("/api/users"), token(ADMIN), newUser(longName, "longo@taskforge.dev", PASSWORD))
                .andExpect(status().isCreated());
        String actor = token("longo@taskforge.dev");

        long taskId = createTask(actor, "T".repeat(160), Map.of("assigneeId", userId(MEMBER)));
        // Nome e título no limite fazem a mensagem de movimentação passar de 300 caracteres
        send(patch("/api/tasks/" + taskId + "/status"), actor, Map.of("status", "IN_PROGRESS"))
                .andExpect(status().isOk());

        JsonNode newest = read(send(get("/api/notifications"), token(MEMBER), null)).get(0);
        assertThat(newest.get("message").asText()).hasSize(300).endsWith("…");
    }

    @Test
    void csvOpensInSpreadsheetsAndNeutralizesMultilineFormulas() throws Exception {
        String manager = token(MANAGER);
        createTask(manager, "=1+1\nsegunda linha", Map.of());
        createTask(manager, "ponto; e vírgula", Map.of());

        byte[] bytes = send(get("/api/reports/tasks.csv"), manager, null)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        String csv = new String(bytes, StandardCharsets.UTF_8);

        assertThat(bytes).startsWith((byte) 0xEF, (byte) 0xBB, (byte) 0xBF);
        assertThat(csv)
                .contains("id;projeto;titulo;status;prioridade;responsavel;prazo;atrasada\r\n")
                .contains("\"'=1+1\nsegunda linha\"")
                .contains(";\"ponto; e vírgula\";")
                .endsWith("\r\n");
    }

    @Test
    void errorsKeepTheirStatusAndMessageFormat() throws Exception {
        String manager = token(MANAGER);

        send(get("/api/nao-existe"), manager, null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Recurso não encontrado."));
        send(delete("/api/reports/overview"), manager, null).andExpect(status().isMethodNotAllowed());
        send(get("/api/tasks?projectId=abc"), manager, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dados inválidos."));
        send(post("/api/tasks").contentType(MediaType.APPLICATION_JSON).content("{"), manager, null)
                .andExpect(status().isBadRequest());
        send(post("/api/tasks").contentType(MediaType.TEXT_PLAIN).content("x"), manager, null)
                .andExpect(status().isUnsupportedMediaType());
    }
}
