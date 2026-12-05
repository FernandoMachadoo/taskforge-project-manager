import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const VISIBLE_MS = 4000;
const ToastContext = createContext(null);

// Sucesso some sozinho (o tempo para sob o ponteiro ou o foco); erro fica até ser fechado
function Toast({ toast, onClose }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remaining = useRef(VISIBLE_MS);
  const failed = toast.tone === 'error';
  const paused = hovered || focused;
  const { id } = toast;

  useEffect(() => {
    if (failed || paused) return undefined;
    const started = Date.now();
    const timer = setTimeout(() => onClose(id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started));
    };
  }, [failed, paused, id, onClose]);

  function dismiss() {
    onClose(id);
    // O botão some junto com o aviso: o foco não pode cair no vazio
    if (!document.querySelector('[aria-modal="true"]')) document.getElementById('conteudo')?.focus({ preventScroll: true });
  }

  return (
    <motion.div
      layout
      className="toast"
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {failed ? <XCircle size={16} className="is-bad" aria-hidden="true" /> : <CheckCircle2 size={16} className="is-good" aria-hidden="true" />}
      <span className="toast__text">{toast.message}</span>
      {failed && (
        <button type="button" className="icon-btn icon-btn--small" aria-label="Fechar aviso" onClick={dismiss}>
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const notify = useCallback((message, tone = 'success') => {
    const id = nextId.current++;
    // O mesmo erro repetido substitui o anterior em vez de empilhar
    setToasts((current) => [...current.filter((toast) => !(tone === 'error' && toast.tone === 'error' && toast.message === message)), { id, message, tone }]);
  }, []);

  const close = useCallback((id) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);

  // As duas regiões existem sempre, para o leitor de tela anunciar o que entrar nelas
  const region = (role, tone) => (
    <div className="toasts__region" role={role} aria-atomic="false">
      <AnimatePresence initial={false}>
        {toasts
          .filter((toast) => toast.tone === tone)
          .map((toast) => (
            <Toast key={toast.id} toast={toast} onClose={close} />
          ))}
      </AnimatePresence>
    </div>
  );

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toasts">
        {region('status', 'success')}
        {region('alert', 'error')}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
