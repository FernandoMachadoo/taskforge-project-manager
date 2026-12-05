// Estado do servidor para o aviso de partida a frio: a hospedagem gratuita hiberna e leva cerca de um minuto para voltar
const SLOW_MS = 4000;
const RETRY_MS = 3000;
const ATTEMPT_MS = 30000;
const GIVE_UP_MS = 100000;

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8081';

const slow = new Set();
const listeners = new Set();
let unreachable = false;
let probing = false;
let answered = false;
let snapshot = { phase: 'ok', since: 0 };

function publish() {
  const phase = unreachable ? 'down' : slow.size > 0 ? 'waking' : 'ok';
  const since = phase === 'waking' ? Math.min(...[...slow].map((item) => item.since)) : 0;
  if (phase === snapshot.phase && since === snapshot.since) return;
  snapshot = { phase, since };
  listeners.forEach((listener) => listener());
}

export const serverStatus = {
  get: () => snapshot,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/** Acompanha uma espera; se passar de alguns segundos, o aviso aparece. Devolve a função que a encerra. */
export function trackWait({ immediate = false } = {}) {
  const entry = { since: Date.now() };
  const show = () => {
    slow.add(entry);
    publish();
  };
  const timer = setTimeout(show, SLOW_MS);
  if (immediate) slow.add(entry);
  return () => {
    clearTimeout(timer);
    slow.delete(entry);
    publish();
  };
}

export function markReachable() {
  answered = true;
  unreachable = false;
  publish();
}

/** Consulta /health até o servidor responder: acorda a API cedo e explica a demora. */
export async function wakeServer() {
  if (probing) return;
  probing = true;
  answered = false;
  // Depois de uma queda o aviso não pode sumir antes de haver resposta
  const done = trackWait({ immediate: unreachable || slow.size > 0 });
  unreachable = false;
  publish();
  const deadline = Date.now() + GIVE_UP_MS;
  let awake = false;
  while (!awake && !answered && Date.now() < deadline) {
    const attempt = new AbortController();
    const timer = setTimeout(() => attempt.abort(), ATTEMPT_MS);
    try {
      const response = await fetch(`${API_URL}/health`, { signal: attempt.signal, cache: 'no-store' });
      // Ler o corpo encerra a requisição
      await response.text();
      awake = response.ok;
    } catch {
      awake = false;
    } finally {
      clearTimeout(timer);
    }
    if (!awake) await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
  }
  unreachable = !awake && !answered;
  probing = false;
  done();
}
