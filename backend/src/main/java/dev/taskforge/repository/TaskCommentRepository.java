package dev.taskforge.repository;

import dev.taskforge.domain.TaskComment;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TaskCommentRepository extends JpaRepository<TaskComment, Long> {

    @Query("select c from TaskComment c left join fetch c.author where c.task.id = :taskId order by c.createdAt asc")
    List<TaskComment> findForTask(@Param("taskId") Long taskId);

    long countByTaskId(Long taskId);

    Optional<TaskComment> findFirstByTaskIdAndBodyOrderByIdAsc(Long taskId, String body);

    List<TaskComment> findByCreatedAtBefore(Instant cutoff);
}
