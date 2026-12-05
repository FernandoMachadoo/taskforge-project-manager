import { API_URL, markReachable, trackWait, wakeServer } from './server.js';

const TOKEN_KEY = 'taskforge.token';

const FALLBACK_MESSAGES = {
  401: 'Sua sessão expirou. Entre novamente.',
  403: 'Você não tem permissão para esta ação.',
  429: 'Muitas tentativas. Aguarde um instante e tente novamente.',
};

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let handleUnauthorized = () => {};

/** Registra o que fazer quando a API recusa a sessão atual. Devolve a função que desfaz o registro. */
export function onUnauthorized(handler) {
  handleUnauthorized = handler;
  return () => {
    handleUnauthorized = () => {};
  };
}

async function request(path, { method = 'GET', body, anonymous = false } = {}) {
  const headers = {};
  const token = anonymous ? null : tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  const done = trackWait();
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    markReachable();
  } catch {
    wakeServer();
    throw new Error('Servidor indisponível. Tente novamente em instantes.');
  } finally {
    done();
  }

  // Resposta atrasada de uma sessão que já foi trocada não derruba a atual
  if (response.status === 401 && !anonymous && tokenStore.get() === token) {
    tokenStore.clear();
    handleUnauthorized();
  }
  return response;
}

function toError(response, data, fallback = 'Não foi possível concluir a operação.') {
  const error = new Error(data?.message ?? FALLBACK_MESSAGES[response.status] ?? fallback);
  error.status = response.status;
  return error;
}

export async function api(path, options) {
  const response = await request(path, options);
  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) throw toError(response, data);
  return data;
}

export async function downloadFile(path, filename) {
  const response = await request(path);
  if (!response.ok) throw toError(response, await response.json().catch(() => null), 'Não foi possível gerar o arquivo.');

  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
