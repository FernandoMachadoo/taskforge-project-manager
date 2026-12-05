import { useIsPresent } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Pilha de diálogos abertos: só o de cima responde a Esc e prende o Tab
const stack = [];

const focusable = (node) => [...node.querySelectorAll(FOCUSABLE)].filter((item) => item.tabIndex !== -1 && item.getClientRects().length > 0);

function handleKey(event) {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (event.key === 'Escape' && !event.isComposing) {
    event.preventDefault();
    event.stopPropagation();
    top.close.current();
    return;
  }
  if (event.key !== 'Tab') return;
  const items = focusable(top.node);
  const first = items[0];
  const last = items[items.length - 1];
  const inside = top.node.contains(document.activeElement);
  if (!first) {
    event.preventDefault();
  } else if (event.shiftKey && (!inside || document.activeElement === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * Comportamento de diálogo modal: foco inicial em [data-autofocus], Tab preso, Esc em pilha,
 * rolagem travada e foco devolvido a quem abriu.
 */
export function useDialog(onClose, { restoreTo } = {}) {
  const ref = useRef(null);
  const present = useIsPresent();
  // Lido durante a renderização, antes de qualquer foco mudar
  const [opener] = useState(() => document.activeElement);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    // Durante a animação de saída o diálogo já não conta
    if (!present) return undefined;
    const node = ref.current;
    const entry = { node, close };
    if (stack.length === 0) {
      document.addEventListener('keydown', handleKey, true);
      document.body.style.overflow = 'hidden';
    }
    stack.push(entry);
    (node.querySelector('[data-autofocus]') ?? focusable(node)[0])?.focus({ preventScroll: true });

    return () => {
      stack.splice(stack.indexOf(entry), 1);
      if (stack.length === 0) {
        document.removeEventListener('keydown', handleKey, true);
        document.body.style.overflow = '';
      }
      const active = document.activeElement;
      // Se o foco já foi para outro lugar de propósito, não é puxado de volta
      if (active && active !== document.body && !node.contains(active)) return;
      const usable = opener && opener !== document.body && opener.isConnected;
      const target = usable ? opener : ((restoreTo && document.querySelector(restoreTo)) ?? document.getElementById('conteudo'));
      target?.focus({ preventScroll: true });
    };
  }, [present, opener, restoreTo]);

  return ref;
}

/** Painéis soltos (notificações, conta): fecham com Esc, clique fora ou quando o foco sai. */
export function usePopover(open, setOpen) {
  const container = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => {
      if (!container.current.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('mousedown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open, setOpen]);

  return { container, trigger };
}
