import { AnimatePresence, motion } from 'framer-motion';
import { Bell } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { usePopover } from '../lib/dialog.js';
import { timeAgo } from '../lib/labels.js';
import { LoadError } from './states.jsx';
import { Skeleton } from './ui.jsx';

const POLL_INTERVAL_MS = 30000;

export default function Notifications() {
  const navigate = useNavigate();
  const notify = useToast();
  const [data, setItems] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const { container, trigger } = usePopover(open, setOpen);
  const items = data ?? [];

  const load = useCallback(() => {
    api('/api/notifications')
      .then((list) => {
        setItems(list);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function openItem(item) {
    trigger.current?.focus();
    setOpen(false);
    if (!item.read) {
      await api(`/api/notifications/${item.id}/read`, { method: 'PATCH' }).catch(() => undefined);
      load();
    }
    // O carimbo faz o quadro buscar de novo mesmo que a tarefa já esteja aberta
    if (item.taskId) navigate(`/app?tarefa=${item.taskId}`, { state: { refresh: Date.now() } });
  }

  async function markAll() {
    try {
      await api('/api/notifications/read-all', { method: 'POST' });
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  const unread = items.filter((item) => !item.read).length;

  return (
    <div className="notifications" ref={container}>
      <button ref={trigger} type="button" className="icon-btn" aria-label={`Notificações, ${unread} não lidas`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={17} />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span className="notifications__count" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
              {unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="notifications__panel"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
          >
            <header>
              <strong>Notificações</strong>
              {unread > 0 && (
                <button type="button" className="link" onClick={markAll}>
                  Marcar todas como lidas
                </button>
              )}
            </header>
            {error && !data && <LoadError message={error} onRetry={load} />}
            {!data && !error && <Skeleton height={48} />}
            {data?.length === 0 && <p className="muted notifications__empty">Nada novo por aqui.</p>}
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" className={item.read ? '' : 'is-unread'} onClick={() => openItem(item)}>
                    {!item.read && <span className="notifications__dot" aria-hidden="true" />}
                    <span>
                      {!item.read && <span className="sr-only">Não lida: </span>}
                      {item.message}
                      <small>{timeAgo(item.createdAt)}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
