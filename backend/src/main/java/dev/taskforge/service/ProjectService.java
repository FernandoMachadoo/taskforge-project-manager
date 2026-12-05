package dev.taskforge.service;

import dev.taskforge.domain.Project;
import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.web.ApiException;
import dev.taskforge.web.dto.Dtos.ProjectRequest;
import dev.taskforge.web.dto.Dtos.ProjectResponse;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectService {

    private final ProjectRepository projects;

    private final DemoPolicy demo;

    public ProjectService(ProjectRepository projects, DemoPolicy demo) {
        this.projects = projects;
        this.demo = demo;
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> list() {
        return projects.findAllByOrderByNameAsc().stream().map(ProjectResponse::from).toList();
    }

    @Transactional
    public ProjectResponse create(ProjectRequest request) {
        demo.checkNewProject();
        return ProjectResponse.from(projects.save(new Project(request.name().trim(), request.description())));
    }

    @Transactional
    public void delete(Long id) {
        Project project = projects.findById(id).orElseThrow(() -> ApiException.notFound("Projeto não encontrado."));
        demo.checkProjectRemoval(project);
        projects.delete(project);
    }
}
