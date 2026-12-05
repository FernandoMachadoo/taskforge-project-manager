import { vi } from 'vitest';

export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
export const noContent = () => new Response(null, { status: 204 });

export function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/**
 * Substitui o fetch por uma tabela "MÉTODO /caminho" -> resposta (ou função que a devolve).
 * Rota não declarada falha o teste de forma visível.
 */
export function mockApi(routes) {
  const calls = [];
  const fetch = vi.fn(async (url, options = {}) => {
    const { pathname, search } = new URL(url);
    const method = options.method ?? 'GET';
    const call = { method, path: pathname + search, headers: options.headers ?? {}, body: options.body ? JSON.parse(options.body) : undefined };
    calls.push(call);
    const handler = routes[`${method} ${call.path}`] ?? routes[`${method} ${pathname}`];
    if (!handler) throw new Error(`Rota sem mock: ${method} ${call.path}`);
    const result = typeof handler === 'function' ? await handler(call) : handler;
    return result.clone();
  });
  vi.stubGlobal('fetch', fetch);
  return {
    routes,
    calls,
    find: (method, path) => calls.filter((call) => call.method === method && call.path === path),
  };
}
