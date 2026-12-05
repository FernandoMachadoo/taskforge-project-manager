package dev.taskforge.repository;

import dev.taskforge.domain.TaskActivity;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TaskActivityRepository extends JpaRepository<TaskActivity, Long> {

    @Query("""
            select a from TaskActivity a
            join fetch a.task
            left join fetch a.actor
            where a.task.id = :taskId
            order by a.createdAt desc, a.id desc
            """)
    List<TaskActivity> findForTask(@Param("taskId") Long taskId);

    @Query("select a from TaskActivity a join fetch a.task left join fetch a.actor order by a.createdAt desc, a.id desc")
    List<TaskActivity> findRecent(Pageable page);

    long countByTaskId(Long taskId);

    List<TaskActivity> findByTaskIdOrderByCreatedAtAscIdAsc(Long taskId, Pageable page);
}
