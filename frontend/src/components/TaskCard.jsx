import { useDraggable } from '@dnd-kit/core';
import { motion } from 'framer-motion';
import { CalendarClock, TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import { formatDay, hueFor, PRIORITY_LABELS } from '../lib/labels.js';
import { Avatar } from './ui.jsx';

export function PriorityIcon({ priority }) {
  const level = { LOW: 1, MEDIUM: 2, HIGH: 3 }[priority];
  return (
    <span className={`priority priority--${priority.toLowerCase()}`} title={`Prioridade ${PRIORITY_LABELS[priority].toLowerCase()}`} role="img" aria-label={`Prioridade ${PRIORITY_LABELS[priority].toLowerCase()}`}>
      {[1, 2, 3].map((bar) => (
        <i key={bar} className={bar <= level ? 'is-on' : ''} style={{ height: 3 + bar * 3 }} />
      ))}
    </span>
  );
}

export function TaskCardBody({ task }) {
  return (
    <>
      <p className="task__title">{task.title}</p>
      <div className="task__project">
        <span className="project-dot" style={{ background: `hsl(${hueFor(task.projectName)} 62% 56%)` }} />
        {task.projectName}
      </div>
      <footer className="task__meta">
        {task.status !== 'DONE' && <PriorityIcon priority={task.priority} />}
        {task.dueDate && (
          <span className={task.overdue ? 'task__due is-overdue' : 'task__due'} title={task.overdue ? 'Atrasada' : undefined}>
            {task.overdue ? <TriangleAlert size={13} aria-hidden="true" /> : <CalendarClock size={13} aria-hidden="true" />}
            {formatDay(task.dueDate)}
          </span>
        )}
        <span className="task__assignee">{task.assignee && <Avatar name={task.assignee.name} size={22} />}</span>
      </footer>
    </>
  );
}

// O nome do cartão é o título; o restante entra como descrição
function describe(task) {
  return [
    `Projeto ${task.projectName}`,
    `prioridade ${PRIORITY_LABELS[task.priority].toLowerCase()}`,
    task.dueDate && `prazo ${formatDay(task.dueDate)}${task.overdue ? ', atrasada' : ''}`,
    task.assignee ? `responsável ${task.assignee.name}` : 'sem responsável',
  ]
    .filter(Boolean)
    .join(', ');
}

export default function TaskCard({ task, draggable, onOpen }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, disabled: !draggable, data: { task }, attributes: { roleDescription: 'cartão arrastável' } });
  const descriptionId = useId();

  function handleKeyDown(event) {
    // Durante o arrasto, Enter e Espaço soltam o cartão (o dnd-kit trata): não abrir o painel
    if (isDragging) return;
    if (event.key === 'Enter' || (event.key === ' ' && !draggable)) {
      event.preventDefault();
      onOpen(task);
    } else if (draggable) {
      listeners.onKeyDown(event);
    }
  }

  return (
    <motion.article
      layout="position"
      layoutId={`task-${task.id}`}
      initial={false}
      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
      ref={setNodeRef}
      className={`task ${task.status === 'DONE' ? 'task--done' : ''} ${isDragging ? 'is-dragging' : ''} ${draggable ? 'is-draggable' : ''}`}
      data-draggable={draggable}
      data-task={task.title}
      onClick={() => onOpen(task)}
      onContextMenu={(event) => isDragging && event.preventDefault()}
      {...(draggable ? { ...attributes, ...listeners } : {})}
      onKeyDown={handleKeyDown}
      data-task-id={task.id}
      role="button"
      tabIndex={0}
      aria-label={task.title}
      aria-describedby={[descriptionId, draggable && attributes['aria-describedby']].filter(Boolean).join(' ')}
    >
      <TaskCardBody task={task} />
      <span id={descriptionId} className="sr-only">
        {describe(task)}
      </span>
    </motion.article>
  );
}
