package dev.taskforge.repository;

import dev.taskforge.domain.Project;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectRepository extends JpaRepository<Project, Long> {

    List<Project> findAllByOrderByNameAsc();

    Optional<Project> findFirstByNameOrderByIdAsc(String name);

    List<Project> findByCreatedAtBefore(Instant cutoff);
}
