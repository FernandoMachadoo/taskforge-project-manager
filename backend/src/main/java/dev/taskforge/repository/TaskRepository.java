package dev.taskforge.repository;

import dev.taskforge.domain.Task;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TaskRepository extends JpaRepository<Task, Long> {

    Optional<Task> findFirstByProjectIdAndTitleOrderByIdAsc(Long projectId, String title);

    List<Task> findByCreatedAtBefore(Instant cutoff);

    long countByProjectId(Long projectId);

    // join fetch evita uma consulta extra por tarefa ao montar as respostas (N+1)
    @Query("""
            select t from Task t
            join fetch t.project
            left join fetch t.assignee
            where (:projectId is null or t.project.id = :projectId)
              and (:assigneeId is null or t.assignee.id = :assigneeId)
            order by t.createdAt desc
            """)
    List<Task> search(@Param("projectId") Long projectId, @Param("assigneeId") Long assigneeId);
}
