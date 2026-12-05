package dev.taskforge;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@AutoConfigureMockMvc
abstract class ApiTestSupport {

    static final String ADMIN = "admin@taskforge.dev";
    static final String MANAGER = "gerente@taskforge.dev";
    static final String MEMBER = "membro@taskforge.dev";
    static final String PASSWORD = "demo1234";

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    ResultActions send(MockHttpServletRequestBuilder request, String token, Object body) throws Exception {
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        return mvc.perform(request);
    }

    JsonNode read(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    JsonNode login(String email) throws Exception {
        var body = Map.of("email", email, "password", PASSWORD);
        return read(send(post("/api/auth/login"), null, body).andExpect(status().isOk()));
    }

    String token(String email) throws Exception {
        return login(email).get("token").asText();
    }

    long userId(String email) throws Exception {
        return login(email).get("user").get("id").asLong();
    }

    JsonNode projects(String token) throws Exception {
        return read(send(get("/api/projects"), token, null));
    }

    long createTask(String token, String title, Map<String, Object> extra) throws Exception {
        var body = new java.util.HashMap<String, Object>(Map.of(
                "projectId", projects(token).get(0).get("id").asLong(), "title", title, "priority", "LOW"));
        body.putAll(extra);
        return read(send(post("/api/tasks"), token, body).andExpect(status().isCreated())).get("id").asLong();
    }
}
