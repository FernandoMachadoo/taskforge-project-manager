import { motion } from 'framer-motion';
import { PartyPopper, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, LoadError } from '../components/states.jsx';
import { PriorityIcon } from '../components/TaskCard.jsx';
import { Avatar, CountUp, Skeleton } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { formatDay, greeting, parseDay, STATUS_LABELS, timeAgo } from '../lib/labels.js';

const DAY_MS = 86400000;

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function groupTasks(tasks) {
  const today = startOfToday();
  const groups = { overdue: [], week: [], later: [], none: [] };
  for (const task of tasks) {
    if (task.status === 'DONE') continue;
    if (!task.dueDate) groups.none.push(task);
    else if (task.overdue) groups.overdue.push(task);
    else if (parseDay(task.dueDate).getTime() - today < 7 * DAY_MS) groups.week.push(task);
    else groups.later.push(task);
  }
  return [
    { id: 'overdue', title: 'Atrasadas', items: groups.overdue },
    { id: 'week', title: 'Próximos 7 dias', items: groups.week },
    { id: 'later', title: 'Depois', items: groups.later },
    { id: 'none', title: 'Sem prazo', items: groups.none },
  ].filter((group) => group.items.length > 0);
}

const list = { show: { transition: { staggerChildren: 0.04 } } };
const row = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } };

export default function MyWeek() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState(null);
  const [activity, setActivity] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    Promise.all([api(`/api/tasks?assigneeId=${user.id}`), api('/api/tasks/activity?limit=12')])
      .then(([mine, recent]) => {
        setTasks(mine);
        setActivity(recent);
      })
      .catch((err) => setError(err.message));
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => groupTasks(tasks ?? []), [tasks]);
  const open = (tasks ?? []).filter((task) => task.status !== 'DONE');
  const done = (tasks ?? []).length - open.length;
  const overdue = open.filter((task) => task.overdue).length;

  return (
    <>
      <header className="page-head">
        <div>
          <p className="muted">
            {greeting()}, {user.name.split(' ')[0]}
          </p>
          <h1>Minha semana</h1>
        </div>
      </header>

      {error && <LoadError message={error} onRetry={load} />}

      {!tasks && !error && (
        <div className="report-loading" role="status" aria-label="Carregando sua semana">
          <Skeleton height={76} radius={12} />
          <Skeleton height={220} radius={12} />
        </div>
      )}

      {tasks && (
        <>
          <section className="stats" aria-label="Resumo">
            <div className="stat">
              <span>Em aberto</span>
              <strong>
                <CountUp value={open.length} />
              </strong>
            </div>
            <div className="stat">
              <span>Atrasadas</span>
              <strong className={overdue > 0 ? 'is-alert' : ''}>
                <CountUp value={overdue} />
              </strong>
            </div>
            <div className="stat">
              <span>Concluídas</span>
              <strong>
                <CountUp value={done} />
              </strong>
            </div>
          </section>

          <div className="week">
            <section>
              {groups.length === 0 && <EmptyState icon={PartyPopper} title="Nada pendente" text="Nenhuma tarefa aberta está atribuída a você." />}
              {groups.map((group) => (
                <div key={group.id} className="week__group">
                  <h2>
                    {group.title} <span>{group.items.length}</span>
                  </h2>
                  <motion.ul variants={list} initial="hidden" animate="show">
                    {group.items.map((task) => (
                      <motion.li key={task.id} variants={row}>
                        <Link to={`/app?tarefa=${task.id}`} className="week__task">
                          <PriorityIcon priority={task.priority} />
                          <span className="week__title">{task.title}</span>
                          <span className="muted week__project">{task.projectName}</span>
                          <span className="chip">{STATUS_LABELS[task.status]}</span>
                          {task.dueDate && (
                            <span className={task.overdue ? 'week__due is-overdue' : 'week__due muted'} title={task.overdue ? 'Atrasada' : undefined}>
                              {task.overdue && <TriangleAlert size={13} aria-hidden="true" />}
                              {task.overdue && <span className="sr-only">Atrasada: </span>}
                              {formatDay(task.dueDate)}
                            </span>
                          )}
                        </Link>
                      </motion.li>
                    ))}
                  </motion.ul>
                </div>
              ))}
            </section>

            <aside className="card feed">
              <h2>Atividade da equipe</h2>
              {activity?.length === 0 && <p className="muted">Sem atividade recente.</p>}
              <ul>
                {activity?.map((item) => (
                  <li key={item.id}>
                    <Avatar name={item.actor?.name ?? '?'} size={26} />
                    <div>
                      <p>
                        <strong>{item.actor?.name.split(' ')[0] ?? 'Alguém'}</strong> {item.message}
                      </p>
                      <Link to={`/app?tarefa=${item.taskId}`}>{item.taskTitle}</Link>
                      <small className="muted">{timeAgo(item.createdAt)}</small>
                    </div>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
