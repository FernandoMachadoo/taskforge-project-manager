export const COLUMNS = [
  { status: 'TODO', label: 'A fazer' },
  { status: 'IN_PROGRESS', label: 'Em andamento' },
  { status: 'REVIEW', label: 'Em revisão' },
  { status: 'DONE', label: 'Concluído' },
];

export const STATUS_LABELS = Object.fromEntries(COLUMNS.map(({ status, label }) => [status, label]));
export const PRIORITY_LABELS = { LOW: 'Baixa', MEDIUM: 'Média', HIGH: 'Alta' };
export const ROLE_LABELS = { ADMIN: 'Administração', MANAGER: 'Gestão', MEMBER: 'Membro' };

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const fullDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const numericDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

// Datas sem horário vêm como AAAA-MM-DD; new Date() as leria em UTC e voltaria um dia no Brasil
export function parseDay(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// O ano só aparece quando não é o atual
export function formatDay(value) {
  const date = parseDay(value);
  return (date.getFullYear() === new Date().getFullYear() ? shortDate : fullDate).format(date);
}

/** Rótulos de eixo, onde não cabe mais que dia e mês. */
export const formatAxisDay = (value) => shortDate.format(parseDay(value));
export const formatNumericDay = (value) => numericDate.format(parseDay(value));

export function initials(name) {
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function timeAgo(value) {
  const minutes = Math.round((new Date(value).getTime() - Date.now()) / 60000);
  if (Math.abs(minutes) < 1) return 'agora';
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, 'hour');
  return relative.format(Math.round(hours / 24), 'day');
}

/** Matiz estável por nome: pessoas e projetos mantêm a mesma cor em toda a interface. */
export function hueFor(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  return hour < 18 ? 'Boa tarde' : 'Boa noite';
}
