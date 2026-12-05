import { screen } from '@testing-library/react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { useAuth } from '../context/AuthContext.jsx';
import { api, tokenStore } from '../lib/api.js';
import { DEMO_PASSWORD } from '../lib/demo.js';
import { admin } from '../test/fixtures.js';
import { deferred, json, mockApi } from '../test/mockApi.js';
import { renderApp } from '../test/render.jsx';
import Login from './Login.jsx';

function Area() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <h1>Área logada</h1>
      <button type="button" onClick={() => api('/api/tasks').catch(() => {})}>
        Buscar
      </button>
    </>
  );
}

const open = ({ route = '/login', token = null } = {}) =>
  renderApp(
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/app" element={<Area />} />
    </Routes>,
    { route, token },
  );

async function fill(user) {
  await user.type(screen.getByLabelText('E-mail'), 'ana@taskforge.dev');
  await user.type(screen.getByLabelText('Senha'), 'senha-de-teste');
}

describe('Login', () => {
  it('entra e vai para a área logada, bloqueando envio repetido', async () => {
    const answer = deferred();
    const server = mockApi({ 'POST /api/auth/login': () => answer.promise });
    const { user } = open();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByRole('button', { name: 'Entrando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Membro' })).toBeDisabled();
    answer.resolve(json({ token: 't', user: admin }));

    expect(await screen.findByRole('heading', { name: 'Área logada' })).toBeInTheDocument();
    expect(server.calls).toHaveLength(1);
    expect(tokenStore.get()).toBe('t');
  });

  it.each([
    [401, json({ message: 'E-mail ou senha incorretos.' }, 401), 'E-mail ou senha incorretos.'],
    [429, new Response('', { status: 429 }), 'Muitas tentativas. Aguarde um instante e tente novamente.'],
  ])('em %i mostra o erro, preserva o formulário e libera nova tentativa', async (status, response, message) => {
    mockApi({ 'POST /api/auth/login': response });
    const { user } = open();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect((await screen.findByText(message)).closest('[role="alert"]')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@taskforge.dev');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });

  it('conta de demonstração envia as credenciais públicas da demo', async () => {
    const server = mockApi({ 'POST /api/auth/login': json({ token: 't', user: admin }) });
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Gestão' }));

    await screen.findByRole('heading', { name: 'Área logada' });
    expect(server.calls[0].body).toEqual({ email: 'gerente@taskforge.dev', password: DEMO_PASSWORD });
  });

  it('avisa quando a sessão expirou', async () => {
    mockApi({ 'GET /api/auth/me': json(admin), 'GET /api/tasks': new Response('', { status: 401 }) });
    const { user } = open({ route: '/app', token: 'velho' });

    await user.click(await screen.findByRole('button', { name: 'Buscar' }));
    expect(await screen.findByText('Sua sessão expirou. Entre novamente.')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });
});
