import { motion, useReducedMotion } from 'framer-motion';
import { BarChart3, Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, LoadError } from '../components/states.jsx';
import { CountUp, Skeleton } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, downloadFile } from '../lib/api.js';
import { COLUMNS, formatAxisDay, formatDay, formatNumericDay, STATUS_LABELS } from '../lib/labels.js';

// As mesmas cores dos indicadores de status do quadro
const STATUS_SERIES = { TODO: 'var(--ink-3)', IN_PROGRESS: 'var(--priority-medium)', REVIEW: 'var(--series-1)', DONE: 'var(--good)' };
const formatDays = (value) => `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} d`;

function WeeklyChart({ weeks }) {
  const [hovered, setHovered] = useState(null);
  const reduced = useReducedMotion();
  const top = Math.max(...weeks.flatMap((week) => [week.created, week.completed]), 1);

  return (
    <>
      <div className="weekly" role="img" aria-label="Tarefas criadas e concluídas por semana" onPointerLeave={() => setHovered(null)}>
        {weeks.map((week, index) => (
          <div key={week.weekStart} className={`weekly__slot ${hovered === index ? 'is-on' : ''}`} onPointerEnter={() => setHovered(index)}>
            {hovered === index && (
              <div className={`weekly__tip ${index > weeks.length - 3 ? 'is-left' : ''}`}>
                <strong>Semana de {formatDay(week.weekStart)}</strong>
                <span>
                  <i style={{ background: 'var(--series-1)' }} />
                  {week.created} criadas
                </span>
                <span>
                  <i style={{ background: 'var(--series-2)' }} />
                  {week.completed} concluídas
                </span>
              </div>
            )}
            <div className="weekly__bars">
              {[
                ['created', 'var(--series-1)'],
                ['completed', 'var(--series-2)'],
              ].map(([key, color], position) => (
                <motion.span
                  key={key}
                  style={{ background: color }}
                  initial={reduced ? false : { height: 0 }}
                  animate={{ height: `${(week[key] / top) * 100}%` }}
                  transition={{ delay: index * 0.04 + position * 0.05, type: 'spring', stiffness: 150, damping: 20 }}
                >
                  <b>{week[key]}</b>
                </motion.span>
              ))}
            </div>
            <span className="weekly__label">
              <span className="weekly__long">{formatAxisDay(week.weekStart)}</span>
              <span className="weekly__short">{formatNumericDay(week.weekStart)}</span>
            </span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>Tarefas criadas e concluídas por semana</caption>
        <thead>
          <tr>
            <th scope="col">Semana</th>
            <th scope="col">Criadas</th>
            <th scope="col">Concluídas</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.weekStart}>
              <th scope="row">{formatDay(week.weekStart)}</th>
              <td>{week.created}</td>
              <td>{week.completed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="legend">
        <li>
          <i style={{ background: 'var(--series-1)' }} />
          Criadas
        </li>
        <li>
          <i style={{ background: 'var(--series-2)' }} />
          Concluídas
        </li>
      </ul>
    </>
  );
}

function StatusBar({ items }) {
  const total = items.reduce((sum, item) => sum + item.total, 0) || 1;
  const reduced = useReducedMotion();
  const ordered = COLUMNS.map((column) => items.find((item) => item.status === column.status)).filter(Boolean);

  return (
    <>
      <div className="status-bar" role="img" aria-label={ordered.map((item) => `${STATUS_LABELS[item.status]}: ${item.total}`).join(', ')}>
        {ordered
          .filter((item) => item.total > 0)
          .map((item, index) => (
            <motion.span
              key={item.status}
              style={{ background: STATUS_SERIES[item.status] }}
              initial={reduced ? false : { width: 0 }}
              animate={{ width: `${(item.total / total) * 100}%` }}
              transition={{ delay: index * 0.07, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              title={`${STATUS_LABELS[item.status]}: ${item.total}`}
            />
          ))}
      </div>
      <ul className="rows">
        {ordered.map((item) => (
          <li key={item.status}>
            <span>
              <i style={{ background: STATUS_SERIES[item.status] }} />
              {STATUS_LABELS[item.status]}
            </span>
            <strong>{item.total}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

function Meter({ percent, delay }) {
  const reduced = useReducedMotion();
  return (
    <div className="meter" aria-hidden="true">
      <motion.i initial={reduced ? false : { width: 0 }} animate={{ width: `${percent}%` }} transition={{ delay, duration: 0.8, ease: [0.16, 1, 0.3, 1] }} />
    </div>
  );
}

export default function Reports() {
  const notify = useToast();
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api('/api/reports/overview')
      .then(setReport)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function exportCsv() {
    try {
      await downloadFile('/api/reports/tasks.csv', 'tarefas.csv');
      notify('Relatório exportado');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  if (error) {
    return (
      <>
        <header className="page-head">
          <h1>Relatórios</h1>
        </header>
        <LoadError message={error} onRetry={load} />
      </>
    );
  }

  if (!report) {
    return (
      <div className="report-loading" role="status" aria-label="Carregando relatório">
        <Skeleton height={36} width="30%" />
        <Skeleton height={92} radius={12} />
        <Skeleton height={300} radius={12} />
      </div>
    );
  }

  if (report.total === 0) {
    return (
      <>
        <header className="page-head">
          <h1>Relatórios</h1>
        </header>
        <EmptyState icon={BarChart3} title="Ainda não há o que medir" text="Os relatórios aparecem assim que a primeira tarefa for criada." />
      </>
    );
  }

  const maxOpen = Math.max(...report.workload.map((person) => person.open), 1);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Relatórios</h1>
          <p className="muted">Andamento das entregas e carga da equipe.</p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn" onClick={exportCsv}>
            <Download size={15} />
            Exportar CSV
          </button>
        </div>
      </header>

      <section className="stats stats--five">
        {[
          ['Total de tarefas', report.total],
          ['Em aberto', report.open],
          ['Atrasadas', report.overdue, report.overdue > 0],
          ['Concluídas em 7 dias', report.completedLast7Days],
        ].map(([label, value, alert]) => (
          <div key={label} className="stat">
            <span>{label}</span>
            <strong className={alert ? 'is-alert' : ''}>
              <CountUp value={value} />
            </strong>
          </div>
        ))}
        <div className="stat">
          <span>Tempo médio de entrega</span>
          <strong>
            <CountUp value={report.avgCycleDays} format={formatDays} />
          </strong>
        </div>
      </section>

      <div className="report-grid">
        <section className="card report-grid__wide">
          <h2>Criadas e concluídas por semana</h2>
          <WeeklyChart weeks={report.completedByWeek} />
        </section>

        <section className="card">
          <h2>Tarefas por status</h2>
          <StatusBar items={report.byStatus} />
        </section>

        <section className="card">
          <h2>Carga da equipe</h2>
          <ul className="meters">
            {report.workload.map((person, index) => (
              <li key={person.userId}>
                <div className="meters__head">
                  <span>{person.name}</span>
                  <span className="muted">
                    {person.open} em aberto{person.overdue > 0 && `, ${person.overdue} atrasadas`}
                  </span>
                </div>
                <Meter percent={(person.open / maxOpen) * 100} delay={index * 0.05} />
              </li>
            ))}
          </ul>
        </section>

        <section className="card report-grid__wide">
          <h2>Progresso dos projetos</h2>
          <ul className="meters meters--columns">
            {report.projects.map((project, index) => {
              const percent = project.total ? Math.round((project.done / project.total) * 100) : 0;
              return (
                <li key={project.id}>
                  <div className="meters__head">
                    <span>{project.name}</span>
                    <span className="muted">
                      {project.done} de {project.total} ({percent}%)
                    </span>
                  </div>
                  <Meter percent={percent} delay={index * 0.06} />
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
