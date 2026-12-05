import { motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useDialog } from '../lib/dialog.js';
import { PRIORITY_LABELS } from '../lib/labels.js';

export default function NewTaskDialog({ projects, users, defaultProjectId, onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', projectId: defaultProjectId || projects[0]?.id || '', priority: 'MEDIUM', assigneeId: '', dueDate: '' });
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
      const task = await api('/api/tasks', {
        method: 'POST',
        body: {
          ...form,
          projectId: Number(form.projectId),
          assigneeId: form.assigneeId ? Number(form.assigneeId) : null,
          dueDate: form.dueDate || null,
        },
      });
      onCreated(task);
    } catch (err) {
      setError(err.message);
      setSaving(false);
      busy.current = false;
    }
  }

  return (
    <div className="modal" ref={dialog} role="dialog" aria-modal="true" aria-label="Nova tarefa">
      <motion.div className="modal__backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.form
        className="modal__card"
        onSubmit={submit}
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      >
        <h2>Nova tarefa</h2>
        <label className="field">
          Título
          <input data-autofocus required maxLength={160} value={form.title} onChange={update('title')} />
        </label>
        <div className="field-row">
          <label className="field">
            Projeto
            <select required value={form.projectId} onChange={update('projectId')}>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Prioridade
            <select value={form.priority} onChange={update('priority')}>
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            Responsável
            <select value={form.assigneeId} onChange={update('assigneeId')}>
              <option value="">Sem responsável</option>
              {users
                .filter((person) => person.active)
                .map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            Prazo
            <input type="date" value={form.dueDate} onChange={update('dueDate')} />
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
            {saving ? 'Criando…' : 'Criar tarefa'}
          </button>
        </footer>
      </motion.form>
    </div>
  );
}
