import { useEffect, useState, useSyncExternalStore } from 'react';
import { serverStatus, wakeServer } from '../lib/server.js';

const EXPECTED_SECONDS = 60;

function Waking({ since }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.round((now - since) / 1000));

  return (
    <>
      <span className="server-status__spinner" aria-hidden="true" />
      <div>
        <strong>Acordando o servidor…</strong>
        <p>A hospedagem gratuita hiberna sem uso. A primeira resposta pode levar cerca de 1 minuto.</p>
        <span className="server-status__bar" aria-hidden="true">
          <i style={{ width: `${Math.min(95, (seconds / EXPECTED_SECONDS) * 100)}%` }} />
        </span>
      </div>
      <span className="server-status__time" aria-hidden="true">
        {seconds}s
      </span>
    </>
  );
}

export default function ServerStatus() {
  const { phase, since } = useSyncExternalStore(serverStatus.subscribe, serverStatus.get);

  // A região existe sempre, para o leitor de tela anunciar quando o aviso entrar
  return (
    <div className="server-status" role="status">
      {phase !== 'ok' && (
        <div className="server-status__card">
          {phase === 'waking' ? (
            <Waking since={since} />
          ) : (
            <>
              <div>
                <strong>Servidor sem resposta</strong>
                <p>Verifique sua conexão e tente de novo.</p>
              </div>
              <button type="button" className="btn" onClick={wakeServer}>
                Reconectar
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
