import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let server;
beforeEach(async () => {
  vi.useFakeTimers({ now: 1_000_000 });
  vi.resetModules();
  server = await import('./server.js');
});
afterEach(() => vi.useRealTimers());

const phase = () => server.serverStatus.get().phase;

describe('partida a frio', () => {
  it('só avisa quando a espera passa de 4 segundos e some ao terminar', async () => {
    const listener = vi.fn();
    server.serverStatus.subscribe(listener);
    const done = server.trackWait();

    await vi.advanceTimersByTimeAsync(3999);
    expect(phase()).toBe('ok');
    await vi.advanceTimersByTimeAsync(1);
    expect(server.serverStatus.get()).toEqual({ phase: 'waking', since: 1_000_000 });
    done();
    expect(phase()).toBe('ok');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('espera curta nunca mostra o aviso', async () => {
    const listener = vi.fn();
    const unsubscribe = server.serverStatus.subscribe(listener);
    server.trackWait()();
    await vi.advanceTimersByTimeAsync(10000);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('insiste em /health até o servidor responder, sem sondagens paralelas', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError('fora')).mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValue(new Response('ok'));
    vi.stubGlobal('fetch', fetch);

    const probe = server.wakeServer();
    server.wakeServer();
    await vi.advanceTimersByTimeAsync(5000);
    expect(phase()).toBe('waking');
    await vi.advanceTimersByTimeAsync(2000);
    await probe;

    expect(fetch).toHaveBeenCalledTimes(3);
    expect(phase()).toBe('ok');
  });

  it('desiste após o prazo, marca como fora do ar e volta quando outra requisição responde', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fora')));

    const probe = server.wakeServer();
    await vi.advanceTimersByTimeAsync(110000);
    await probe;
    expect(phase()).toBe('down');

    server.markReachable();
    expect(phase()).toBe('ok');
  });

  it('reconectar depois de uma queda mostra o aviso de imediato', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('fora'));
    vi.stubGlobal('fetch', fetch);
    const first = server.wakeServer();
    await vi.advanceTimersByTimeAsync(110000);
    await first;

    fetch.mockResolvedValue(new Response('ok'));
    const second = server.wakeServer();
    expect(phase()).toBe('waking');
    await second;
    expect(phase()).toBe('ok');
  });

  it('aborta uma tentativa pendurada depois de 30 segundos', async () => {
    const hang = (url, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('abortada'))));
    const fetch = vi.fn().mockImplementationOnce(hang).mockResolvedValue(new Response('ok'));
    vi.stubGlobal('fetch', fetch);

    const probe = server.wakeServer();
    await vi.advanceTimersByTimeAsync(33000);
    await probe;
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(phase()).toBe('ok');
  });
});
