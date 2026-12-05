// Formatos espelham backend/src/main/java/dev/taskforge/web/dto/Dtos.java
export const admin = { id: 1, name: 'Ana Admin', email: 'ana@taskforge.dev', role: 'ADMIN', active: true };
export const member = { id: 3, name: 'Mia Membro', email: 'mia@taskforge.dev', role: 'MEMBER', active: true };

export const projects = [
  { id: 10, name: 'Portal', description: null },
  { id: 11, name: 'Aplicativo', description: null },
];

export function makeTask(overrides = {}) {
  return {
    id: 100,
    projectId: 10,
    projectName: 'Portal',
    title: 'Revisar contrato',
    description: 'Texto original',
    status: 'TODO',
    priority: 'MEDIUM',
    assignee: null,
    dueDate: null,
    overdue: false,
    createdAt: '2026-01-10T12:00:00Z',
    ...overrides,
  };
}
