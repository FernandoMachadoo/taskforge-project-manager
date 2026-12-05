package dev.taskforge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.repository.TaskCommentRepository;
import dev.taskforge.repository.TaskRepository;
import dev.taskforge.repository.UserRepository;
import dev.taskforge.service.DemoResetJob;
import jakarta.persistence.EntityManager;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:reset;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "app.demo-mode=true",
    "app.demo-reset.enabled=true",
    "app.demo-reset.max-age-hours=24"
})
@Transactional
class DemoResetIntegrationTest extends ApiTestSupport {

    @Autowired
    private DemoResetJob resetJob;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private TaskRepository tasks;

    @Autowired
    private TaskCommentRepository comments;

    @Autowired
    private UserRepository users;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private EntityManager entityManager;

    private long createProject(String token, String name) throws Exception {
        return read(send(post("/api/projects"), token, Map.of("name", name)).andExpect(status().isCreated()))
                .get("id").asLong();
    }

    private long createTaskIn(String token, long projectId, String title) throws Exception {
        var body = Map.of("projectId", projectId, "title", title, "priority", "LOW");
        return read(send(post("/api/tasks"), token, body).andExpect(status().isCreated())).get("id").asLong();
    }

    private long comment(String token, long taskId, String body) throws Exception {
        return read(send(post("/api/tasks/" + taskId + "/comments"), token, Map.of("body", body))
                .andExpect(status().isCreated())).get("id").asLong();
    }

    private void age(String table, long id) {
        jdbc.update("update " + table + " set created_at = dateadd('HOUR', -25, created_at) where id = ?", id);
    }

    @Test
    void removesOnlyOldVisitorContent() throws Exception {
        String manager = token(MANAGER);
        long seedProjects = projectRepository.count();
        long seedTasks = tasks.count();
        long seedComments = comments.count();
        long userCount = users.count();
        long seededTask = tasks.search(null, null).stream()
                .filter(task -> task.getTitle().equals("Integrar gateway de pagamento"))
                .findFirst().orElseThrow().getId();

        long oldProject = createProject(manager, "Antigo");
        long oldTask = createTaskIn(manager, oldProject, "Velha");
        long busyProject = createProject(manager, "Antigo com tarefa nova");
        long newTask = createTaskIn(manager, busyProject, "Nova");
        long homonym = createProject(manager, "Novo checkout");
        long oldComment = comment(manager, seededTask, "Spam antigo");
        long newComment = comment(manager, seededTask, "Comentário recente");
        entityManager.flush();
        age("projects", oldProject);
        age("projects", busyProject);
        age("projects", homonym);
        age("tasks", oldTask);
        age("task_comments", oldComment);
        // Exemplos envelhecidos continuam protegidos
        jdbc.update("update projects set created_at = dateadd('DAY', -90, created_at) where id < ?", oldProject);
        jdbc.update("update task_comments set created_at = dateadd('DAY', -90, created_at) where id < ?", oldComment);
        entityManager.clear();

        resetJob.expireVisitorContent();
        entityManager.flush();

        assertThat(projectRepository.existsById(oldProject)).isFalse();
        assertThat(projectRepository.existsById(homonym)).isFalse();
        assertThat(projectRepository.existsById(busyProject)).isTrue();
        assertThat(tasks.existsById(oldTask)).isFalse();
        assertThat(tasks.existsById(newTask)).isTrue();
        assertThat(comments.existsById(oldComment)).isFalse();
        assertThat(comments.existsById(newComment)).isTrue();
        assertThat(projectRepository.count()).isEqualTo(seedProjects + 1);
        assertThat(tasks.count()).isEqualTo(seedTasks + 1);
        assertThat(comments.count()).isEqualTo(seedComments + 1);
        assertThat(users.count()).isEqualTo(userCount);
    }
}
