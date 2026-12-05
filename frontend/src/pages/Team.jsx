import { AnimatePresence, motion } from 'framer-motion';
import { UserPlus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LoadError } from '../components/states.jsx';
import { Avatar, Skeleton } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { useDialog } from '../lib/dialog.js';
import { ROLE_LABELS } from '../lib/labels.js';

const EMPTY_FORM = { name: '', email: '', password: '', role: 'MEMBER' };

function InviteDialog({ onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const dialog = useDialog(onClose);
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await api('/api/users', { method: 'POST', body: form });
      onCreated(form.name);
    } catch (err) {
      setError(err.message);
      setSaving(false);
      busy.current = false;
    }
  }

  return (
    <div className="modal" ref={dialog} role="dialog" aria-modal="true" aria-label="Adicionar pessoa">
      <motion.div className="modal__backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.form
        className="modal__card"
        onSubmit={submit}
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      >
        <h2>Adicionar pessoa</h2>
        <label className="field">
          Nome
          <input data-autofocus required maxLength={120} value={form.name} onChange={update('name')} />
        </label>
        <label className="field">
          E-mail
          <input type="email" required value={form.email} onChange={update('email')} />
        </label>
        <div className="field-row">
          <label className="field">
            Senha inicial
            <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={form.password} onChange={update('password')} />
          </label>
          <label className="field">
            Perfil
            <select value={form.role} onChange={update('role')}>
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer className="modal__actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Adicionando…' : 'Adicionar'}
          </button>
        </footer>
      </motion.form>
    </div>
  );
}

export default function Team() {
  const { user: currentUser } = useAuth();
  const notify = useToast();
  const [users, setUsers] = useState(null);
  const [workload, setWorkload] = useState({});
  const [inviting, setInviting] = useState(false);
  const [changing, setChanging] = useState(null);
  const [error, setError] = useState('');
  const patching = useRef(false);

  const load = useCallback(async () => {
    try {
      const [people, report] = await Promise.all([api('/api/users'), api('/api/reports/overview')]);
      setUsers(people);
      setWorkload(Object.fromEntries(report.workload.map((item) => [item.userId, item])));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function patch(user, body, message) {
    if (patching.current) return;
    patching.current = true;
    setChanging(user.id);
    try {
      await api(`/api/users/${user.id}`, { method: 'PATCH', body });
      notify(message);
      await load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      patching.current = false;
      setChanging(null);
    }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Equipe</h1>
          <p className="muted">{users ? `${users.length} pessoas` : error ? 'Lista indisponível' : 'Carregando…'}</p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn btn--primary" onClick={() => setInviting(true)}>
            <UserPlus size={15} />
            Adicionar pessoa
          </button>
        </div>
      </header>

      {error && <LoadError message={error} onRetry={load} />}

      <div className="team" aria-busy={!users && !error}>
        {!users && !error && [0, 1, 2, 3].map((index) => <Skeleton key={index} height={150} radius={12} />)}
        {users?.map((user, index) => {
          const isSelf = user.id === currentUser.id;
          const load_ = workload[user.id];
          return (
            <motion.article
              key={user.id}
              aria-label={user.name}
              className={`card person ${user.active ? '' : 'is-inactive'}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <header>
                <Avatar name={user.name} size={42} />
                <div>
                  <strong>
                    {user.name}
                    {isSelf && <span className="chip">você</span>}
                  </strong>
                  {user.email && <p className="muted">{user.email}</p>}
                </div>
              </header>
              <p className="person__load muted">
                {user.active ? `${load_?.open ?? 0} tarefas em aberto${load_?.overdue ? `, ${load_.overdue} atrasadas` : ''}` : 'Conta desativada'}
              </p>
              <footer>
                <select aria-label={`Perfil de ${user.name}`} aria-describedby={isSelf ? 'perfil-proprio' : undefined} value={user.role} disabled={isSelf || changing === user.id} onChange={(event) => patch(user, { role: event.target.value }, 'Perfil atualizado')}>
                  {Object.entries(ROLE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn" aria-describedby={isSelf ? 'perfil-proprio' : undefined} disabled={isSelf || changing === user.id} onClick={() => patch(user, { active: !user.active }, user.active ? 'Conta desativada' : 'Conta reativada')}>
                  {user.active ? 'Desativar' : 'Reativar'}
                </button>
              </footer>
              {isSelf && (
                <p className="muted person__note" id="perfil-proprio">
                  Seu perfil não pode ser alterado por você
                </p>
              )}
            </motion.article>
          );
        })}
      </div>

      <AnimatePresence>
        {inviting && (
          <InviteDialog
            onClose={() => setInviting(false)}
            onCreated={(name) => {
              setInviting(false);
              notify(`${name} entrou na equipe`);
              load();
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
