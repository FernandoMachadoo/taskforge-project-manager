import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App.jsx';
import { api, tokenStore } from '../lib/api.js';
import { admin, member } from '../test/fixtures.js';
import { json, mockApi } from '../test/mockApi.js';
import { renderApp } from '../test/render.jsx';
import { useAuth } from './AuthContext.jsx';

function Probe() {
  const { user, loading, sessionError, expired, canManage, login, logout, restore } = useAuth();
  return (
    <>
      <p data-testid="state">{JSON.stringify({ user: user?.name ?? null, loading, sessionError, expired, canManage })}</p>
      <button type="button" onClick={() => login('ana@taskforge.dev', 'senha-de-teste')}>
        login
      </button>
      <button type="button" onClick={logout}>
        logout
      </button>
      <button type="button" onClick={restore}>
        restore
      </button>
      <button type="button" onClick={() => api('/api/tasks').catch(() => {})}>
        tasks
      </button>
    </>
  );
}

const state = () => JSON.parse(screen.getByTestId('state').textContent);

describe('AuthContext', () => {
  it('sem token não consulta a API', () => {
    const server = mockApi({});
    renderApp(<Probe />, { token: null });
    expect(state()).toMatchObject({ user: null, loading: false });
    expect(server.calls).toHaveLength(0);
  });

  it('restaura a sessão a partir do token salvo', async () => {
    mockApi({ 'GET /api/auth/me': json(admin) });
    renderApp(<Probe />);
    expect(state().loading).toBe(true);
    await waitFor(() => expect(state()).toMatchObject({ user: 'Ana Admin', loading: false, canManage: true }));
  });

  it('falha que não é 401 mantém o token e permite tentar de novo', async () => {
    const server = mockApi({ 'GET /api/auth/me': json({ message: 'Instável' }, 503) });
    const { user } = renderApp(<Probe />);
    await waitFor(() => expect(state().sessionError).toBe('Instável'));
    expect(tokenStore.get()).toBe('token-de-teste');

    server.routes['GET /api/auth/me'] = json(member);
    await user.click(screen.getByRole('button', { name: 'restore' }));
    await waitFor(() => expect(state()).toMatchObject({ user: 'Mia Membro', sessionError: '', canManage: false }));
  });

  it('401 no meio do uso encerra a sessão e marca como expirada', async () => {
    mockApi({ 'GET /api/auth/me': json(admin), 'GET /api/tasks': new Response('', { status: 401 }) });
    const { user } = renderApp(<Probe />);
    await waitFor(() => expect(state().user).toBe('Ana Admin'));

    await user.click(screen.getByRole('button', { name: 'tasks' }));
    await waitFor(() => expect(state()).toMatchObject({ user: null, expired: true }));
    expect(tokenStore.get()).toBeNull();
  });

  it('login guarda o token e logout apaga', async () => {
    const server = mockApi({ 'POST /api/auth/login': json({ token: 'novo', user: admin }) });
    const { user } = renderApp(<Probe />, { token: null });

    await user.click(screen.getByRole('button', { name: 'login' }));
    await waitFor(() => expect(state().user).toBe('Ana Admin'));
    expect(tokenStore.get()).toBe('novo');
    expect(server.calls[0].body).toEqual({ email: 'ana@taskforge.dev', password: 'senha-de-teste' });

    await user.click(screen.getByRole('button', { name: 'logout' }));
    expect(state()).toMatchObject({ user: null, expired: false });
    expect(tokenStore.get()).toBeNull();
  });
});

describe('rotas protegidas', () => {
  it('sem sessão leva ao login', async () => {
    mockApi({});
    renderApp(<App />, { route: '/app', token: null });
    expect(await screen.findByRole('heading', { name: 'Entrar no TaskForge' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('erro ao restaurar oferece tentar novamente ou sair', async () => {
    mockApi({ 'GET /api/auth/me': json({ message: 'Instável' }, 503) });
    const { user } = renderApp(<App />, { route: '/app' });
    expect((await screen.findByText('Instável')).closest('[role="alert"]')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sair' }));
    expect(await screen.findByRole('heading', { name: 'Entrar no TaskForge' })).toBeInTheDocument();
  });
});
