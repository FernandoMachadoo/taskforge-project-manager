import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useDialog } from '../lib/dialog.js';
import { hueFor, initials } from '../lib/labels.js';

export function Logo() {
  return (
    <span className="logo">
      <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--accent)" />
        <path d="M9 9h14v4h-5v10h-4V13H9z" fill="#fff" />
      </svg>
      TaskForge
    </span>
  );
}

export function Avatar({ name, size = 28 }) {
  const hue = hueFor(name);
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, size * 0.38),
        background: `linear-gradient(135deg, hsl(${hue} 58% 30%), hsl(${(hue + 40) % 360} 62% 22%))`,
      }}
      title={name}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function Skeleton({ height = 16, width = '100%', radius = 8 }) {
  return <span className="skeleton" style={{ height, width, borderRadius: radius }} aria-hidden="true" />;
}

export function CountUp({ value, format = (number) => Math.round(number).toLocaleString('pt-BR') }) {
  const node = useRef(null);
  const previous = useRef(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      node.current.textContent = format(value);
      return undefined;
    }
    const controls = animate(previous.current, value, {
      duration: 1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        if (node.current) node.current.textContent = format(latest);
      },
    });
    previous.current = value;
    return () => controls.stop();
  }, [value, format, reduced]);

  return <span ref={node}>{format(0)}</span>;
}

/** Com `tabs` (prefixo de id) vira lista de abas, ligada aos painéis `<tabs>-painel-<valor>`. */
export function Segmented({ options, value, onChange, label, tabs }) {
  const buttons = useRef(new Map());
  const [pill, setPill] = useState({ x: 0, width: 0 });
  const reduced = useReducedMotion();

  // Grupo de opções ou abas: um só ponto de Tab e setas para trocar
  function handleKey(event) {
    const current = options.findIndex((option) => option.value === value);
    const target = { ArrowRight: current + 1, ArrowDown: current + 1, ArrowLeft: current - 1, ArrowUp: current - 1, Home: 0, End: options.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = options[(target + options.length) % options.length].value;
    onChange(next);
    buttons.current.get(next)?.focus();
  }

  // A marca é um elemento só, movido por medida: layoutId travaria a saída de quem estiver em AnimatePresence
  useLayoutEffect(() => {
    const measure = () => {
      const button = buttons.current.get(value);
      if (button) setPill({ x: button.offsetLeft, width: button.offsetWidth });
    };
    measure();
    document.fonts?.ready.then(measure);
  }, [value]);

  return (
    <div className="segmented" role={tabs ? 'tablist' : 'radiogroup'} aria-label={label}>
      <motion.span className="segmented__pill" aria-hidden="true" initial={false} animate={pill} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }} />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              if (node) buttons.current.set(option.value, node);
            }}
            type="button"
            {...(tabs
              ? { role: 'tab', id: `${tabs}-aba-${option.value}`, 'aria-selected': selected, 'aria-controls': `${tabs}-painel-${option.value}` }
              : { role: 'radio', 'aria-checked': selected })}
            tabIndex={selected ? 0 : -1}
            className={selected ? 'is-on' : ''}
            onClick={() => onChange(option.value)}
            onKeyDown={handleKey}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function Confirmation({ title, text, confirmLabel, onConfirm, onCancel }) {
  const ref = useDialog(onCancel);
  const textId = useId();

  return (
    <div className="modal" ref={ref} role="alertdialog" aria-modal="true" aria-label={title} aria-describedby={textId}>
      <motion.div className="modal__backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel} />
      <motion.div
        className="modal__card modal__card--small"
        initial={{ opacity: 0, scale: 0.94, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      >
        <h2>{title}</h2>
        <p className="muted" id={textId}>
          {text}
        </p>
        <footer className="modal__actions">
          <button type="button" className="btn" data-autofocus onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="btn btn--danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </footer>
      </motion.div>
    </div>
  );
}

export function ConfirmDialog({ open, ...props }) {
  return <AnimatePresence>{open && <Confirmation {...props} />}</AnimatePresence>;
}
