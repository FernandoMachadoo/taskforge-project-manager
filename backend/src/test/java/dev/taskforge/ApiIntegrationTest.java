package dev.taskforge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ApiIntegrationTest {

    private static final String ADMIN = "admin@taskforge.dev";
    private static final String MANAGER = "gerente@taskforge.dev";
    private static final String MEMBER = "membro@taskforge.dev";
    private static final String OTHER_MEMBER = "tiago@taskforge.dev";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper json;

    private ResultActions send(MockHttpServletRequestBuilder request, String token, Object body) throws Exception {
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        return mvc.perform(request);
    }

    private JsonNode read(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    private JsonNode login(String email) throws Exception {
        var body = Map.of("email", email, "password", "demo1234");
        return read(send(post("/api/auth/login"), null, body).andExpect(status().isOk()));
    }

    private String token(String email) throws Exception {
        return login(email).get("token").asText();
    }

    private long userId(String email) throws Exception {
        return login(email).get("user").get("id").asLong();
    }

    private long firstProjectId(String token) throws Exception {
        return read(send(get("/api/projects"), token, null)).get(0).get("id").asLong();
    }

    private long createTask(String token, long assigneeId) throws Exception {
        var body = Map.of(
                "projectId", firstProjectId(token),
                "title", "Tarefa de teste",
                "priority", "HIGH",
                "assigneeId", assigneeId);
        return read(send(post("/api/tasks"), token, body).andExpect(status().isCreated())).get("id").asLong();
    }

    private long unreadCount(String token) throws Exception {
        JsonNode list = read(send(get("/api/notifications"), token, null));
        long unread = 0;
        for (JsonNode item : list) {
            if (!item.get("read").asBoolean()) {
                unread++;
            }
        }
        return unread;
    }

    @Test
    void rejectsWrongPassword() throws Exception {
        send(post("/api/auth/login"), null, Map.of("email", ADMIN, "password", "senha-errada"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("E-mail ou senha incorretos."));
    }

    @Test
    void requiresTokenForProtectedRoutes() throws Exception {
        send(get("/api/tasks"), null, null).andExpect(status().isUnauthorized());
        send(get("/api/tasks"), "token-invalido", null).andExpect(status().isUnauthorized());
    }

    @Test
    void healthIsPublic() throws Exception {
        send(get("/health"), null, null).andExpect(status().isOk());
    }

    @Test
    void memberCannotCreateTasksOrSeeReports() throws Exception {
        String member = token(MEMBER);
        var body = Map.of("projectId", firstProjectId(member), "title", "Sem permissão", "priority", "LOW");

        send(post("/api/tasks"), member, body).andExpect(status().isForbidden());
        send(get("/api/reports/overview"), member, null).andExpect(status().isForbidden());
    }

    @Test
    void validatesTaskInput() throws Exception {
        String manager = token(MANAGER);
        var body = Map.of("projectId", firstProjectId(manager), "title", " ", "priority", "HIGH");

        send(post("/api/tasks"), manager, body)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Informe o título."));
    }

    @Test
    void demoMemberStartsWithNotifications() throws Exception {
        assertThat(unreadCount(token(MEMBER))).isEqualTo(4);
    }

    @Test
    void assigningTaskNotifiesAssigneeButNotActor() throws Exception {
        String manager = token(MANAGER);
        String member = token(MEMBER);
        long before = unreadCount(member);
        long managerBefore = unreadCount(manager);

        createTask(manager, userId(MEMBER));
        createTask(manager, userId(MANAGER));

        assertThat(unreadCount(member)).isEqualTo(before + 1);
        assertThat(unreadCount(manager)).isEqualTo(managerBefore);
    }

    @Test
    void memberMovesOnlyOwnTasks() throws Exception {
        String manager = token(MANAGER);
        long taskId = createTask(manager, userId(MEMBER));
        var body = Map.of("status", "IN_PROGRESS");

        send(patch("/api/tasks/" + taskId + "/status"), token(OTHER_MEMBER), body).andExpect(status().isForbidden());
        send(patch("/api/tasks/" + taskId + "/status"), token(MEMBER), body)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
    }

    @Test
    void completingTaskNotifiesCreator() throws Exception {
        String manager = token(MANAGER);
        long taskId = createTask(manager, userId(MEMBER));
        long before = unreadCount(manager);

        send(patch("/api/tasks/" + taskId + "/status"), token(MEMBER), Map.of("status", "DONE"))
                .andExpect(status().isOk());

        assertThat(unreadCount(manager)).isEqualTo(before + 1);
    }

    @Test
    void reassigningNotifiesNewAssigneeOnly() throws Exception {
        String manager = token(MANAGER);
        long projectId = firstProjectId(manager);
        long taskId = createTask(manager, userId(MEMBER));
        String other = token(OTHER_MEMBER);
        long before = unreadCount(other);

        var body = Map.of(
                "projectId", projectId,
                "title", "Tarefa de teste",
                "priority", "HIGH",
                "assigneeId", userId(OTHER_MEMBER));
        send(put("/api/tasks/" + taskId), manager, body).andExpect(status().isOk());
        send(put("/api/tasks/" + taskId), manager, body).andExpect(status().isOk());

        assertThat(unreadCount(other)).isEqualTo(before + 1);
    }

    @Test
    void userCannotReadNotificationOfAnotherUser() throws Exception {
        String member = token(MEMBER);
        createTask(token(MANAGER), userId(MEMBER));
        long notificationId = read(send(get("/api/notifications"), member, null)).get(0).get("id").asLong();

        send(patch("/api/notifications/" + notificationId + "/read"), token(OTHER_MEMBER), null)
                .andExpect(status().isNotFound());
        send(patch("/api/notifications/" + notificationId + "/read"), member, null)
                .andExpect(status().isNoContent());
    }

    @Test
    void onlyAdminManagesUsers() throws Exception {
        var body = Map.of("name", "Nova Pessoa", "email", "nova@taskforge.dev", "password", "senha-segura", "role", "MEMBER");

        send(post("/api/users"), token(MANAGER), body).andExpect(status().isForbidden());
        send(post("/api/users"), token(ADMIN), body).andExpect(status().isCreated());
        send(post("/api/users"), token(ADMIN), body).andExpect(status().isConflict());
    }

    @Test
    void adminCannotChangeOwnAccount() throws Exception {
        send(patch("/api/users/" + userId(ADMIN)), token(ADMIN), Map.of("active", false))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deactivatedUserLosesAccessImmediately() throws Exception {
        String member = token(MEMBER);
        send(patch("/api/users/" + userId(MEMBER)), token(ADMIN), Map.of("active", false))
                .andExpect(status().isOk());

        send(get("/api/tasks"), member, null).andExpect(status().isUnauthorized());
    }

    @Test
    void anyMemberCanCommentAndAssigneeIsNotified() throws Exception {
        String manager = token(MANAGER);
        long taskId = createTask(manager, userId(MEMBER));
        String member = token(MEMBER);
        long before = unreadCount(member);
        long managerBefore = unreadCount(manager);

        send(post("/api/tasks/" + taskId + "/comments"), token(OTHER_MEMBER), Map.of("body", "Posso ajudar nessa?"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.author.name").value("Tiago Nunes"));

        send(get("/api/tasks/" + taskId + "/comments"), member, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].body").value("Posso ajudar nessa?"));
        assertThat(unreadCount(member)).isEqualTo(before + 1);
        assertThat(unreadCount(manager)).isEqualTo(managerBefore + 1);
    }

    @Test
    void commentMustNotBeBlank() throws Exception {
        String manager = token(MANAGER);
        long taskId = createTask(manager, userId(MEMBER));

        send(post("/api/tasks/" + taskId + "/comments"), manager, Map.of("body", "  "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Escreva um comentário."));
    }

    @Test
    void commentingOnMissingTaskReturnsNotFound() throws Exception {
        send(post("/api/tasks/999999/comments"), token(MANAGER), Map.of("body", "Oi"))
                .andExpect(status().isNotFound());
    }

    @Test
    void taskHistoryRecordsEachChangeNewestFirst() throws Exception {
        String manager = token(MANAGER);
        long taskId = createTask(manager, userId(MEMBER));
        send(patch("/api/tasks/" + taskId + "/status"), manager, Map.of("status", "REVIEW")).andExpect(status().isOk());

        send(get("/api/tasks/" + taskId + "/activity"), manager, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].message").value("moveu para Em revisão"))
                .andExpect(jsonPath("$[0].actor.name").value("Rafael Mendes"))
                .andExpect(jsonPath("$[1].message").value("criou a tarefa"));
    }

    @Test
    void recentActivityRespectsLimit() throws Exception {
        send(get("/api/tasks/activity?limit=5"), token(MEMBER), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5));
    }

    @Test
    void reportIncludesCycleTimeAndCreatedTasks() throws Exception {
        JsonNode report = read(send(get("/api/reports/overview"), token(MANAGER), null));
        long created = 0;
        for (JsonNode week : report.get("completedByWeek")) {
            created += week.get("created").asLong();
        }

        assertThat(report.get("avgCycleDays").asDouble()).isPositive();
        assertThat(created).isPositive();
    }

    @Test
    void reportSummarizesSeededData() throws Exception {
        send(get("/api/reports/overview"), token(MANAGER), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(32))
                .andExpect(jsonPath("$.overdue").value(3))
                .andExpect(jsonPath("$.completedByWeek.length()").value(8))
                .andExpect(jsonPath("$.projects.length()").value(4));
    }

    @Test
    void exportsCsvWithEscapedFormulas() throws Exception {
        String manager = token(MANAGER);
        var body = Map.of("projectId", firstProjectId(manager), "title", "=SOMA(A1)", "priority", "LOW");
        send(post("/api/tasks"), manager, body).andExpect(status().isCreated());

        String csv = send(get("/api/reports/tasks.csv"), manager, null)
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);

        assertThat(csv).startsWith("\uFEFFid;projeto;titulo").contains(";\"'=SOMA(A1)\";");
    }
}
