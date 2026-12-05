import { motion } from 'framer-motion';
import { useId, useRef, useState } from 'react';
import { useProjects } from '../context/ProjectsContext.jsx';
import { useDialog } from '../lib/dialog.js';

export default function ProjectDialog({ onClose, onCreated }) {
  const { create } = useProjects();
  const [form, setForm] = useState({ name: '', description: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const dialog = useDialog(onClose);
  const nameInput = useRef(null);
  const errorId = useId();
  const [blankName, setBlankName] = useState(false);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    if (!form.name.trim()) {
      setError('Informe o nome do projeto.');
      setBlankName(true);
      nameInput.current.focus();
      return;
    }
    busy.current = true;
    setSaving(true);
    setError('');
    setBlankName(false);
    try {
      onCreated(await create({ name: form.name.trim(), description: form.description.trim() || null }));
    } catch (err) {
      setError(err.message);
      setSaving(false);
      busy.current = false;
    }
  }

  return (
    <div className="modal" ref={dialog} role="dialog" aria-modal="true" aria-label="Novo projeto">
      <motion.div className="modal__backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.form
        className="modal__card"
        onSubmit={submit}
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      >
        <h2>Novo projeto</h2>
        <label className="field">
          Nome
          <input
            ref={nameInput}
            data-autofocus
            required
            maxLength={120}
            aria-invalid={blankName || undefined}
            aria-describedby={blankName ? errorId : undefined}
            value={form.name}
            onChange={(event) => {
              update('name')(event);
              if (blankName && event.target.value.trim()) {
                setBlankName(false);
                setError('');
              }
            }}
          />
        </label>
        <label className="field">
          Descrição (opcional)
          <input maxLength={500} value={form.description} onChange={update('description')} />
        </label>
        {error && (
          <p className="error" id={errorId} role="alert">
            {error}
          </p>
        )}
        <footer className="modal__actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Criando…' : 'Criar projeto'}
          </button>
        </footer>
      </motion.form>
    </div>
  );
}
