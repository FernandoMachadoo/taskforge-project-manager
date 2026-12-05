import { Inbox, RefreshCw, TriangleAlert } from 'lucide-react';

export function LoadError({ message, onRetry }) {
  return (
    <div className="alert" role="alert">
      <span className="alert__text">
        <TriangleAlert size={16} className="is-bad" aria-hidden="true" />
        {message}
      </span>
      <button type="button" className="btn" onClick={onRetry}>
        <RefreshCw size={14} aria-hidden="true" />
        Tentar novamente
      </button>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, children, className = '' }) {
  return (
    <div className={`card empty ${className}`}>
      <span className="empty__icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div className="empty__body">
        <strong>{title}</strong>
        {text && <p className="muted">{text}</p>}
      </div>
      {children}
    </div>
  );
}

export function SkipLink() {
  // O foco é movido à mão: um href com âncora criaria uma entrada no histórico
  function skip(event) {
    event.preventDefault();
    const target = document.getElementById('conteudo');
    target?.focus();
    target?.scrollIntoView();
  }

  return (
    <a className="skip-link" href="#conteudo" onClick={skip}>
      Pular para o conteúdo
    </a>
  );
}
