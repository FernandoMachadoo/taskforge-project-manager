package dev.taskforge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import dev.taskforge.config.DemoDataSeeder;
import dev.taskforge.domain.Task;
import dev.taskforge.domain.User;
import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.repository.TaskActivityRepository;
import dev.taskforge.repository.TaskRepository;
import dev.taskforge.repository.UserRepository;
import dev.taskforge.service.DemoResetJob;
import jakarta.persistence.EntityManager;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:demo;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "app.demo-mode=true",
    "app.demo-limits.projects=6",
    "app.demo-limits.tasks=34",
    "app.demo-limits.comments-per-task=2",
    "app.demo-limits.activity-per-task=3",
    "app.demo-limits.notifications-per-user=5"
})
@Transactional
class DemoModeIntegrationTest extends ApiTestSupport {

    @Autowired
    private DemoDataSeeder seeder;

    @Autowired
    private DemoResetJob resetJob;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private TaskRepository tasks;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserRepository users;

    @Autowired
    private TaskActivityRepository activity;

    private void reseed() {
        seeder.run(new DefaultApplicationArguments());
    }

    @Test
    void usersCannotBeCreatedOrChanged() throws Exception {
        String admin = token(ADMIN);
        var body = Map.of("name", "Nova", "email", "nova@taskforge.dev", "password", "senha-segura", "role", "ADMIN");

        send(post("/api/users"), admin, body).andExpect(status().isForbidden()).andExpect(jsonPath("$.message").exists());
        send(patch("/api/users/" + userId(MEMBER)), admin, Map.of("active", false)).andExpect(status().isForbidden());
    }

    @Test
    void seedProjectsCannotBeDeletedButNewOnesCan() throws Exception {
        String admin = token(ADMIN);
        for (var project : projects(admin)) {
            send(delete("/api/projects/" + project.get("id").asLong()), admin, null).andExpect(status().isForbidden());
        }

        for (String name : new String[] {"Temporário", "Novo checkout"}) {
            long id = read(send(post("/api/projects"), admin, Map.of("name", name)).andExpect(status().isCreated()))
                    .get("id").asLong();
            send(delete("/api/projects/" + id), admin, null).andExpect(status().isNoContent());
        }
    }

    @Test
    void recordCountsAreCapped() throws Exception {
        String manager = token(MANAGER);
        send(post("/api/projects"), manager, Map.of("name", "A")).andExpect(status().isCreated());
        send(post("/api/projects"), manager, Map.of("name", "B")).andExpect(status().isCreated());
        send(post("/api/projects"), manager, Map.of("name", "C")).andExpect(status().isConflict());

        long taskId = createTask(manager, "Primeira", Map.of());
        createTask(manager, "Segunda", Map.of());
        var task = Map.of("projectId", projects(manager).get(0).get("id").asLong(), "title", "Terceira", "priority", "LOW");
        send(post("/api/tasks"), manager, task).andExpect(status().isConflict());

        var comment = Map.of("body", "Oi");
        send(post("/api/tasks/" + taskId + "/comments"), manager, comment).andExpect(status().isCreated());
        send(post("/api/tasks/" + taskId + "/comments"), manager, comment).andExpect(status().isCreated());
        send(post("/api/tasks/" + taskId + "/comments"), manager, comment).andExpect(status().isConflict());

        // O histórico é rotativo: não passa do teto e guarda o mais recente
        send(patch("/api/tasks/" + taskId + "/status"), manager, Map.of("status", "DONE")).andExpect(status().isOk());
        assertThat(activity.countByTaskId(taskId)).isEqualTo(3);
        send(get("/api/tasks/" + taskId + "/activity"), manager, null)
                .andExpect(jsonPath("$[0].message").value("moveu para Concluído"));
    }

    @Test
    void reseedingDoesNotDuplicate() {
        long userCount = users.count();
        long projectCount = projectRepository.count();
        long taskCount = tasks.count();

        reseed();
        reseed();

        assertThat(users.count()).isEqualTo(userCount);
        assertThat(projectRepository.count()).isEqualTo(projectCount);
        assertThat(tasks.count()).isEqualTo(taskCount);
    }

    @Test
    void reseedingRestoresWhatWasLost() {
        long taskCount = tasks.count();
        Task first = tasks.search(null, null).get(0);
        tasks.delete(first);
        User member = users.findByEmail(MEMBER).orElseThrow();
        member.setActive(false);

        reseed();

        assertThat(tasks.count()).isEqualTo(taskCount);
        assertThat(users.findByEmail(MEMBER).orElseThrow().isActive()).isTrue();
    }

    @Test
    void oldNotificationsGiveWayToNewOnes() throws Exception {
        String manager = token(MANAGER);
        long memberId = userId(MEMBER);
        for (String title : new String[] {"Aviso um", "Aviso dois"}) {
            createTask(manager, title, Map.of("assigneeId", memberId));
        }

        JsonNode list = read(send(get("/api/notifications"), token(MEMBER), null));

        assertThat(list).hasSize(5);
        assertThat(list.get(0).get("message").asText()).contains("Aviso dois");
    }

    @Test
    void seededTasksCannotBeRewrittenMovedAwayOrDeleted() throws Exception {
        String admin = token(ADMIN);
        Task seeded = seededTask("Salvar carrinho entre dispositivos");
        long otherProject = seededTask("Auditoria de acessos").getProject().getId();
        String url = "/api/tasks/" + seeded.getId();
        long projectId = seeded.getProject().getId();
        String title = seeded.getTitle();
        String description = seeded.getDescription();

        send(delete(url), admin, null).andExpect(status().isForbidden()).andExpect(jsonPath("$.message").exists());
        send(put(url), admin, edit(projectId, "Vandalizada", description)).andExpect(status().isForbidden());
        send(put(url), admin, edit(projectId, title, "Texto trocado")).andExpect(status().isForbidden());
        send(put(url), admin, edit(otherProject, title, description)).andExpect(status().isForbidden());

        var allowed = edit(projectId, title, description);
        allowed.put("priority", "LOW");
        allowed.put("assigneeId", userId(MANAGER));
        send(put(url), admin, allowed).andExpect(status().isOk()).andExpect(jsonPath("$.priority").value("LOW"));
        send(patch(url + "/status"), admin, Map.of("status", "DONE")).andExpect(status().isOk());
        send(post(url + "/comments"), admin, Map.of("body", "Liberado")).andExpect(status().isCreated());
    }

    @Test
    void visitorTasksStayEditableAndCannotImpersonateSeededOnes() throws Exception {
        String admin = token(ADMIN);
        Task seeded = seededTask("Integrar gateway de pagamento");
        long projectId = seeded.getProject().getId();

        send(post("/api/tasks"), admin, edit(projectId, seeded.getTitle(), null)).andExpect(status().isConflict());
        long id = read(send(post("/api/tasks"), admin, edit(projectId, "De visitante", null))
                .andExpect(status().isCreated())).get("id").asLong();
        send(put("/api/tasks/" + id), admin, edit(projectId, seeded.getTitle(), null)).andExpect(status().isConflict());
        send(put("/api/tasks/" + id), admin, edit(projectId, "Editada", "ok")).andExpect(status().isOk());
        send(delete("/api/tasks/" + id), admin, null).andExpect(status().isNoContent());
    }

    @Test
    void resetStaysOffByDefault() throws Exception {
        long id = createTask(token(MANAGER), "Antiga de visitante", Map.of());
        entityManager.flush();
        jdbc.update("update tasks set created_at = dateadd('DAY', -30, created_at) where id = ?", id);
        entityManager.clear();

        resetJob.expireVisitorContent();

        assertThat(tasks.existsById(id)).isTrue();
    }

    @Test
    void renamedSeedTaskIsRestoredOnceWithoutRemovingTheRenamedOne() {
        long taskCount = tasks.count();
        tasks.search(null, null).get(0).setTitle("Renomeada");

        reseed();
        reseed();

        assertThat(tasks.count()).isEqualTo(taskCount + 1);
    }

    private Task seededTask(String title) {
        return tasks.search(null, null).stream().filter(task -> task.getTitle().equals(title)).findFirst().orElseThrow();
    }

    private Map<String, Object> edit(long projectId, String title, String description) {
        var body = new HashMap<String, Object>(Map.of("projectId", projectId, "title", title, "priority", "HIGH"));
        body.put("description", description);
        return body;
    }
}
