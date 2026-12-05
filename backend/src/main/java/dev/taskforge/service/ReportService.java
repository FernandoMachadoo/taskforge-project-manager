package dev.taskforge.service;

import dev.taskforge.domain.Project;
import dev.taskforge.domain.Task;
import dev.taskforge.domain.TaskStatus;
import dev.taskforge.domain.User;
import dev.taskforge.repository.ProjectRepository;
import dev.taskforge.repository.TaskRepository;
import dev.taskforge.repository.UserRepository;
import dev.taskforge.web.dto.Dtos.ProjectProgress;
import dev.taskforge.web.dto.Dtos.ReportOverview;
import dev.taskforge.web.dto.Dtos.StatusCount;
import dev.taskforge.web.dto.Dtos.WeekCount;
import dev.taskforge.web.dto.Dtos.Workload;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportService {

    private static final int WEEKS = 8;
    private static final double HOURS_PER_DAY = 24;
    // BOM e ponto e vírgula para o Excel em pt-BR abrir com acentos e colunas corretos
    private static final String CSV_HEADER = "\uFEFFid;projeto;titulo;status;prioridade;responsavel;prazo;atrasada\r\n";
    private static final String CSV_FORMULA_STARTS = "=+-@\t\r\n";

    private final TaskRepository tasks;
    private final ProjectRepository projects;
    private final UserRepository users;

    private final Clock clock;

    public ReportService(TaskRepository tasks, ProjectRepository projects, UserRepository users, Clock clock) {
        this.clock = clock;
        this.tasks = tasks;
        this.projects = projects;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public ReportOverview overview() {
        List<Task> all = tasks.search(null, null);
        LocalDate today = LocalDate.now(clock);
        Instant weekAgo = clock.instant().minus(7, ChronoUnit.DAYS);

        return new ReportOverview(
                all.size(),
                all.stream().filter(task -> task.getStatus() != TaskStatus.DONE).count(),
                all.stream().filter(task -> task.isOverdue(today)).count(),
                all.stream().filter(task -> isCompletedAfter(task, weekAgo)).count(),
                avgCycleDays(all),
                byStatus(all),
                completedByWeek(all, today),
                workload(all, today),
                projectProgress(all));
    }

    @Transactional(readOnly = true)
    public String exportCsv() {
        LocalDate today = LocalDate.now(clock);
        return tasks.search(null, null).stream()
                .map(task -> csvRow(task, today))
                .map(row -> row + "\r\n")
                .collect(Collectors.joining("", CSV_HEADER, ""));
    }

    private boolean isCompletedAfter(Task task, Instant moment) {
        return task.getCompletedAt() != null && task.getCompletedAt().isAfter(moment);
    }

    private List<StatusCount> byStatus(List<Task> all) {
        return Arrays.stream(TaskStatus.values())
                .map(status -> new StatusCount(status, all.stream().filter(t -> t.getStatus() == status).count()))
                .toList();
    }

    private List<WeekCount> completedByWeek(List<Task> all, LocalDate today) {
        LocalDate currentWeek = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<WeekCount> weeks = new ArrayList<>();
        for (int offset = WEEKS - 1; offset >= 0; offset--) {
            LocalDate start = currentWeek.minusWeeks(offset);
            LocalDate end = start.plusWeeks(1);
            long created = all.stream().filter(task -> isWithin(task.getCreatedAt(), start, end)).count();
            long completed = all.stream().filter(task -> isWithin(task.getCompletedAt(), start, end)).count();
            weeks.add(new WeekCount(start, created, completed));
        }
        return weeks;
    }

    private boolean isWithin(Instant moment, LocalDate start, LocalDate end) {
        if (moment == null) {
            return false;
        }
        LocalDate date = moment.atZone(clock.getZone()).toLocalDate();
        return !date.isBefore(start) && date.isBefore(end);
    }

    private double avgCycleDays(List<Task> all) {
        double average = all.stream()
                .filter(task -> task.getCompletedAt() != null)
                .mapToLong(task -> ChronoUnit.HOURS.between(task.getCreatedAt(), task.getCompletedAt()))
                .average()
                .orElse(0);
        return Math.round(average / HOURS_PER_DAY * 10) / 10.0;
    }

    private List<Workload> workload(List<Task> all, LocalDate today) {
        return users.findAllByOrderByNameAsc().stream()
                .filter(User::isActive)
                .map(user -> {
                    List<Task> open = all.stream()
                            .filter(task -> task.getStatus() != TaskStatus.DONE)
                            .filter(task -> task.getAssignee() != null && task.getAssignee().getId().equals(user.getId()))
                            .toList();
                    long overdue = open.stream().filter(task -> task.isOverdue(today)).count();
                    return new Workload(user.getId(), user.getName(), open.size(), overdue);
                })
                .sorted(Comparator.comparingLong(Workload::open).reversed())
                .toList();
    }

    private List<ProjectProgress> projectProgress(List<Task> all) {
        return projects.findAllByOrderByNameAsc().stream().map(project -> progressOf(project, all)).toList();
    }

    private ProjectProgress progressOf(Project project, List<Task> all) {
        List<Task> own = all.stream().filter(task -> task.getProject().getId().equals(project.getId())).toList();
        long done = own.stream().filter(task -> task.getStatus() == TaskStatus.DONE).count();
        return new ProjectProgress(project.getId(), project.getName(), own.size(), done);
    }

    private String csvRow(Task task, LocalDate today) {
        return String.join(";",
                task.getId().toString(),
                csvCell(task.getProject().getName()),
                csvCell(task.getTitle()),
                task.getStatus().name(),
                task.getPriority().name(),
                csvCell(task.getAssignee() == null ? "" : task.getAssignee().getName()),
                task.getDueDate() == null ? "" : task.getDueDate().toString(),
                task.isOverdue(today) ? "sim" : "nao");
    }

    private String csvCell(String value) {
        // Prefixo neutraliza fórmulas ao abrir o arquivo no Excel (CSV injection)
        boolean formula = !value.isEmpty() && CSV_FORMULA_STARTS.indexOf(value.charAt(0)) >= 0;
        String safe = formula ? "'" + value : value;
        return "\"" + safe.replace("\"", "\"\"") + "\"";
    }
}
