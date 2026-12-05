-- Consultas de conferência: batem com a tela de relatórios (PostgreSQL).

-- Tarefas por status
SELECT status, COUNT(*) AS total
FROM tasks
GROUP BY status;

-- Tarefas atrasadas
SELECT t.title, p.name AS project, u.name AS assignee, t.due_date
FROM tasks t
JOIN projects p ON p.id = t.project_id
LEFT JOIN users u ON u.id = t.assignee_id
WHERE t.status <> 'DONE' AND t.due_date < CURRENT_DATE
ORDER BY t.due_date;

-- Carga de trabalho aberta por pessoa
SELECT u.name, COUNT(t.id) AS open_tasks
FROM users u
LEFT JOIN tasks t ON t.assignee_id = u.id AND t.status <> 'DONE'
WHERE u.active
GROUP BY u.name
ORDER BY open_tasks DESC;

-- Progresso por projeto
SELECT p.name,
       COUNT(t.id) AS total,
       COUNT(t.id) FILTER (WHERE t.status = 'DONE') AS done
FROM projects p
LEFT JOIN tasks t ON t.project_id = p.id
GROUP BY p.name;
