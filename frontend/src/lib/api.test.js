import { beforeEach, describe, expect, it, vi } from 'vitest';
import { json, mockApi, noContent } from '../test/mockApi.js';

let lib;
beforeEach(async () => {
  // Estado de módulo (tratador de 401, aviso de servidor) começa limpo em cada teste
  vi.resetModules();
  lib = await import('./api.js');
});

describe('api', () => {
  it('envia token, corpo em JSON e devolve os dados', async () => {
    lib.tokenStore.set('abc');
    const server = mockApi({ 'POST /api/projects': json({ id: 1 }, 201) });

    await expect(lib.api('/api/projects', { method: 'POST', body: { name: 'X' } })).resolves.toEqual({ id: 1 });
    expect(server.calls[0].headers).toEqual({ Authorization: 'Bearer abc', 'Content-Type': 'application/json' });
    expect(server.calls[0].body).toEqual({ name: 'X' });
  });

  it('devolve null em 204', async () => {
    mockApi({ 'DELETE /api/tasks/1': noContent() });
    await expect(lib.api('/api/tasks/1', { method: 'DELETE' })).resolves.toBeNull();
  });

  it('em 401 apaga o token, avisa a aplicação e informa sessão expirada', async () => {
    lib.tokenStore.set('velho');
    const handler = vi.fn();
    lib.onUnauthorized(handler);
    mockApi({ 'GET /api/tasks': new Response('', { status: 401 }) });

    await expect(lib.api('/api/tasks')).rejects.toMatchObject({ status: 401, message: 'Sua sessão expirou. Entre novamente.' });
    expect(lib.tokenStore.get()).toBeNull();
    expect(handler).toHaveBeenCalledOnce();
  });

  it('401 de requisição anônima (login) não encerra a sessão e não envia token', async () => {
    lib.tokenStore.set('atual');
    const handler = vi.fn();
    lib.onUnauthorized(handler);
    const server = mockApi({ 'POST /api/auth/login': json({ message: 'E-mail ou senha incorretos.' }, 401) });

    await expect(lib.api('/api/auth/login', { method: 'POST', body: {}, anonymous: true })).rejects.toThrow('E-mail ou senha incorretos.');
    expect(server.calls[0].headers.Authorization).toBeUndefined();
    expect(lib.tokenStore.get()).toBe('atual');
    expect(handler).not.toHaveBeenCalled();
  });

  it('401 atrasado de uma sessão já trocada não derruba a nova', async () => {
    lib.tokenStore.set('velho');
    const handler = vi.fn();
    lib.onUnauthorized(handler);
    mockApi({
      'GET /api/tasks': () => {
        lib.tokenStore.set('novo');
        return new Response('', { status: 401 });
      },
    });

    await expect(lib.api('/api/tasks')).rejects.toMatchObject({ status: 401 });
    expect(lib.tokenStore.get()).toBe('novo');
    expect(handler).not.toHaveBeenCalled();
  });

  it('o registro do tratador de 401 pode ser desfeito', async () => {
    lib.tokenStore.set('x');
    const handler = vi.fn();
    lib.onUnauthorized(handler)();
    mockApi({ 'GET /api/tasks': new Response('', { status: 401 }) });

    await expect(lib.api('/api/tasks')).rejects.toBeInstanceOf(Error);
    expect(handler).not.toHaveBeenCalled();
  });

  it.each([
    [429, 'Muitas tentativas. Aguarde um instante e tente novamente.'],
    [403, 'Você não tem permissão para esta ação.'],
    [500, 'Não foi possível concluir a operação.'],
  ])('usa a mensagem padrão em %i sem corpo e mantém a sessão', async (status, message) => {
    lib.tokenStore.set('abc');
    mockApi({ 'GET /api/tasks': new Response('', { status }) });

    await expect(lib.api('/api/tasks')).rejects.toMatchObject({ status, message });
    expect(lib.tokenStore.get()).toBe('abc');
  });

  it('prefere a mensagem enviada pela API no 429', async () => {
    mockApi({ 'GET /api/tasks': json({ message: 'Espere 30 segundos.' }, 429) });
    await expect(lib.api('/api/tasks')).rejects.toThrow('Espere 30 segundos.');
  });

  it('falha de rede vira mensagem amigável e começa a acordar o servidor', async () => {
    lib.tokenStore.set('abc');
    const fetch = vi.fn(async (url) => {
      if (url.endsWith('/health')) return new Response('ok');
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetch);

    await expect(lib.api('/api/tasks')).rejects.toThrow('Servidor indisponível. Tente novamente em instantes.');
    expect(fetch).toHaveBeenCalledWith('http://api.test/health', expect.anything());
    expect(lib.tokenStore.get()).toBe('abc');
  });
});

describe('downloadFile', () => {
  it('baixa o arquivo com o nome pedido e libera a URL temporária', async () => {
    mockApi({ 'GET /api/reports/tasks.csv': new Response('a;b') });
    URL.createObjectURL = vi.fn(() => 'blob:teste');
    URL.revokeObjectURL = vi.fn();
    const names = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
      names.push(this.download);
    });

    await lib.downloadFile('/api/reports/tasks.csv', 'tarefas.csv');
    expect(names).toEqual(['tarefas.csv']);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:teste');
  });

  it('informa o erro quando o arquivo não pode ser gerado', async () => {
    mockApi({ 'GET /api/reports/tasks.csv': new Response('', { status: 500 }) });
    await expect(lib.downloadFile('/api/reports/tasks.csv', 'x.csv')).rejects.toThrow('Não foi possível gerar o arquivo.');
  });
});
