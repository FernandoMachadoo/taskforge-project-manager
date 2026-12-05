import { AnimatePresence, motion } from 'framer-motion';
import { Send, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { useDialog } from '../lib/dialog.js';
import { COLUMNS, PRIORITY_LABELS, timeAgo } from '../lib/labels.js';
import { LoadError } from './states.jsx';
import { Avatar, ConfirmDialog, Segmented, Skeleton } from './ui.jsx';

const TABS = [
  { value: 'comments', label: 'Comentários' },
  { value: 'activity', label: 'Atividade' },
];

function toForm(task) {
  return {
    title: task.title,
    description: task.description ?? '',
    projectId: task.projectId,
    priority: task.priority,
    assigneeId: task.assignee?.id ?? '',
    dueDate: task.dueDate ?? '',
  };
}

const FIELDS = ['title', 'description', 'projectId', 'priority', 'assigneeId', 'dueDate'];
const sameForm = (a, b) => FIELDS.every((field) => String(a[field]) === String(b[field]));
// Enquanto o ano é digitado, o campo de data passa por valores como 0002-01-01
const isPartialDate = (value) => value !== '' && value < '2000';

// Reserva para navegadores sem field-sizing: a altura acompanha o conteúdo
function useAutoHeight(value) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || globalThis.CSS?.supports?.('field-sizing', 'content')) return;
    node.style.height = 'auto';
    if (node.scrollHeight) node.style.height = `${node.scrollHeight + 2}px`;
  }, [value]);
  return ref;
}

function Comments({ taskId, refresh, onAdded }) {
  const notify = useToast();
  const [items, setItems] = useState(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api(`/api/tasks/${taskId}/comments`)
      .then(setItems)
      .catch((err) => setError(err.message));
  }, [taskId]);

  useEffect(() => {
    load();
  }, [load, refresh]);

  async function send(event) {
    event.preventDefault();
    if (!body.trim() || busy.current) return;
    busy.current = true;
    setSending(true);
    try {
      const comment = await api(`/api/tasks/${taskId}/comments`, { method: 'POST', body: { body } });
      setItems((current) => [...(current ?? []), comment]);
      setBody('');
      onAdded();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return (
    <>
      {error && <LoadError message={error} onRetry={load} />}
      {!items && !error && <Skeleton height={56} />}
      {items?.length === 0 && <p className="muted panel__empty">Nenhum comentário ainda. Comece a conversa.</p>}
      <ul className="comments">
        <AnimatePresence initial={false}>
          {items?.map((comment) => (
            <motion.li key={comment.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Avatar name={comment.author?.name ?? '?'} size={26} />
              <div>
                <p className="comments__head">
                  <strong>{comment.author?.name ?? 'Conta removida'}</strong>
                  <small className="muted">{timeAgo(comment.createdAt)}</small>
                </p>
                <p>{comment.body}</p>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <form className="composer" onSubmit={send}>
        <textarea
          rows={2}
          maxLength={1000}
          placeholder="Escreva um comentário"
          aria-label="Escreva um comentário"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') send(event);
          }}
        />
        <button type="submit" className="icon-btn icon-btn--accent" disabled={sending || !body.trim()} aria-label="Enviar comentário">
          <Send size={15} />
        </button>
      </form>
    </>
  );
}

function Activity({ taskId, version }) {
  const [items, setItems] = useState(null);

  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api(`/api/tasks/${taskId}/activity`)
      .then(setItems)
      .catch((err) => setError(err.message));
  }, [taskId]);

  useEffect(() => {
    load();
  }, [load, version]);

  if (error) return <LoadError message={error} onRetry={load} />;
  if (!items) return <Skeleton height={56} />;
  if (items.length === 0) return <p className="muted panel__empty">Nenhuma atividade registrada.</p>;
  return (
    <ol className="timeline">
      {items.map((item) => (
        <li key={item.id}>
          <span className="timeline__dot" />
          <p>
            <strong>{item.actor?.name ?? 'Conta removida'}</strong> {item.message}
          </p>
          <small className="muted">{timeAgo(item.createdAt)}</small>
        </li>
      ))}
    </ol>
  );
}

export default function TaskPanel({ task, refresh, projects, users, onClose, onChanged, onDeleted }) {
  const { user, canManage } = useAuth();
  const notify = useToast();
  const [form, setFormState] = useState(() => toForm(task));
  const [status, setStatus] = useState(task.status);
  const [tab, setTab] = useState('comments');
  const [version, setVersion] = useState(0);
  const [confirming, setConfirming] = useState(false);

  const formRef = useRef(form);
  const savedForm = useRef(form); // o que a API confirmou
  const requestedForm = useRef(form); // o que já está na fila de envio
  const savedStatus = useRef(task.status);
  const queue = useRef(Promise.resolve());
  const pending = useRef(0); // envios na fila (edições e status)
  const pendingEdits = useRef(0); // só os PUT: um PATCH de status não reenvia os campos
  const removing = useRef(false);

  const canMove = canManage || task.assignee?.id === user.id;
  const tabsId = useId();
  const titleRef = useAutoHeight(form.title);
  const descriptionRef = useAutoHeight(form.description);
  const bump = useCallback(() => setVersion((current) => current + 1), []);

  const setForm = useCallback((next) => {
    formRef.current = next;
    setFormState(next);
  }, []);

  const edit = (changes) => setForm({ ...formRef.current, ...changes });

  // Dados novos do servidor entram sem apagar o que está sendo digitado
  useEffect(() => {
    if (pending.current > 0) return;
    const incoming = toForm(task);
    const next = { ...formRef.current };
    for (const field of FIELDS) {
      if (String(next[field]) === String(savedForm.current[field])) next[field] = incoming[field];
    }
    savedForm.current = incoming;
    requestedForm.current = incoming;
    savedStatus.current = task.status;
    setForm(next);
    setStatus(task.status);
  }, [task, setForm]);

  // Um envio por vez, na ordem das edições: respostas fora de ordem não desfazem a última alteração
  function enqueue(send, revert) {
    pending.current += 1;
    queue.current = queue.current.then(async () => {
      try {
        await send();
        bump();
      } catch (err) {
        revert();
        notify(err.message, 'error');
      } finally {
        pending.current -= 1;
        if (pending.current === 0 && !removing.current) onChanged();
      }
    });
  }

  function commit(changes = {}) {
    if (!canManage || removing.current) return;
    const next = { ...formRef.current, ...changes };
    if (!next.title.trim()) next.title = savedForm.current.title;
    if (isPartialDate(next.dueDate)) next.dueDate = savedForm.current.dueDate;
    setForm(next);
    if (sameForm(next, requestedForm.current)) return;
    requestedForm.current = next;
    pendingEdits.current += 1;

    enqueue(
      async () => {
        try {
          await api(`/api/tasks/${task.id}`, {
            method: 'PUT',
            body: {
              title: next.title,
              description: next.description || null,
              projectId: Number(next.projectId),
              priority: next.priority,
              assigneeId: next.assigneeId ? Number(next.assigneeId) : null,
              dueDate: next.dueDate || null,
            },
          });
          savedForm.current = next;
        } finally {
          pendingEdits.current -= 1;
        }
      },
      () => {
        // Se há outro PUT na fila, ele leva o estado mais novo e decide o resultado
        if (pendingEdits.current > 0) return;
        const restored = { ...formRef.current };
        for (const field of FIELDS) {
          if (String(restored[field]) === String(next[field])) restored[field] = savedForm.current[field];
        }
        requestedForm.current = savedForm.current;
        setForm(restored);
      },
    );
  }

  function move(next) {
    setStatus(next);
    enqueue(
      async () => {
        await api(`/api/tasks/${task.id}/status`, { method: 'PATCH', body: { status: next } });
        savedStatus.current = next;
      },
      () => setStatus(savedStatus.current),
    );
  }

  async function remove() {
    setConfirming(false);
    if (removing.current) return;
    removing.current = true;
    await queue.current;
    try {
      await api(`/api/tasks/${task.id}`, { method: 'DELETE' });
      notify('Tarefa excluída');
      onDeleted();
    } catch (err) {
      removing.current = false;
      notify(err.message, 'error');
      onChanged();
    }
  }

  // Fechar com Esc não tira o foco do campo: grava o que estiver pendente antes
  function close() {
    commit();
    onClose();
  }

  const dialog = useDialog(close, { restoreTo: `[data-task-id="${task.id}"]` });

  const options = users.filter((person) => person.active || person.id === task.assignee?.id);

  return (
    <div className="panel" ref={dialog} role="dialog" aria-modal="true" aria-label="Detalhes da tarefa">
      <motion.div className="modal__backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
      <motion.aside className="panel__sheet" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 340, damping: 36 }}>
        <header className="panel__head">
          <span className="muted">Tarefa #{task.id}</span>
          <span className="panel__tools">
            {canManage && (
              <button type="button" className="icon-btn icon-btn--small" aria-label="Excluir tarefa" onClick={() => setConfirming(true)}>
                <Trash2 size={15} />
              </button>
            )}
            <button type="button" className="icon-btn icon-btn--small" aria-label="Fechar" data-autofocus onClick={close}>
              <X size={16} />
            </button>
          </span>
        </header>

        <div className="panel__body">
          <textarea
            ref={titleRef}
            className="panel__title"
            rows={1}
            maxLength={160}
            aria-label="Título"
            disabled={!canManage}
            value={form.title}
            onChange={(event) => edit({ title: event.target.value })}
            onBlur={() => commit()}
          />
          <textarea
            ref={descriptionRef}
            className="panel__description"
            rows={2}
            maxLength={2000}
            aria-label="Descrição"
            placeholder={canManage ? 'Adicione uma descrição' : 'Sem descrição'}
            disabled={!canManage}
            value={form.description}
            onChange={(event) => edit({ description: event.target.value })}
            onBlur={() => commit()}
          />

          {!canManage && <p className="muted panel__readonly">Somente a gestão edita os detalhes.{canMove && ' Você pode mudar o status.'}</p>}

          <dl className="props">
            <div>
              <dt>Status</dt>
              <dd>
                <select aria-label="Status" disabled={!canMove} value={status} onChange={(event) => move(event.target.value)}>
                  {COLUMNS.map((column) => (
                    <option key={column.status} value={column.status}>
                      {column.label}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
            <div>
              <dt>Prioridade</dt>
              <dd>
                <select aria-label="Prioridade" disabled={!canManage} value={form.priority} onChange={(event) => commit({ priority: event.target.value })}>
                  {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
            <div>
              <dt>Responsável</dt>
              <dd>
                <select aria-label="Responsável" disabled={!canManage} value={form.assigneeId} onChange={(event) => commit({ assigneeId: event.target.value })}>
                  <option value="">Sem responsável</option>
                  {options.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
            <div>
              <dt>Prazo</dt>
              <dd>
                <input
                  type="date"
                  aria-label="Prazo"
                  disabled={!canManage}
                  value={form.dueDate}
                  onChange={(event) => {
                    const dueDate = event.target.value;
                    // Data completa grava na hora; digitação parcial ou campo limpo, só ao sair
                    if (dueDate && !isPartialDate(dueDate)) commit({ dueDate });
                    else edit({ dueDate });
                  }}
                  onBlur={() => commit()}
                />
              </dd>
            </div>
            <div>
              <dt>Projeto</dt>
              <dd>
                <select aria-label="Projeto" disabled={!canManage} value={form.projectId} onChange={(event) => commit({ projectId: event.target.value })}>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
          </dl>

          <div className="panel__tabs">
            <Segmented label="Seção" tabs={tabsId} options={TABS} value={tab} onChange={setTab} />
          </div>
          {TABS.map(({ value }) => (
            <div key={value} role="tabpanel" id={`${tabsId}-painel-${value}`} aria-labelledby={`${tabsId}-aba-${value}`} tabIndex={0} hidden={tab !== value}>
              {tab === value && (value === 'comments' ? <Comments taskId={task.id} refresh={refresh} onAdded={bump} /> : <Activity taskId={task.id} version={`${version}-${refresh ?? ''}`} />)}
            </div>
          ))}
        </div>
      </motion.aside>

      <ConfirmDialog
        open={confirming}
        title="Excluir esta tarefa?"
        text="Os comentários e o histórico também serão apagados. Essa ação não pode ser desfeita."
        confirmLabel="Excluir"
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
