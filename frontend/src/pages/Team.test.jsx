import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAuth } from '../context/AuthContext.jsx';
import { admin, member } from '../test/fixtures.js';
import { json, mockApi } from '../test/mockApi.js';
import { renderApp } from '../test/render.jsx';
import Team from './Team.jsx';

function Gate() {
  const { user } = useAuth();
  return user ? <Team /> : null;
}

// A API omite o campo (JsonInclude.NON_NULL) quando não deve revelar o e-mail
const noEmail = { id: 4, name: 'Sem Email', role: 'MEMBER', active: true };
const overview = { workload: [{ userId: 3, name: 'Mia Membro', open: 4, overdue: 1 }] };

function setup(routes = {}) {
  const server = mockApi({
    'GET /api/auth/me': json(admin),
    'GET /api/users': json([admin, member, noEmail]),
    'GET /api/reports/overview': json(overview),
    ...routes,
  });
  return { server, ...renderApp(<Gate />) };
}

const personCard = (name) => screen.getByRole('article', { name });

describe('Team', () => {
  it('pessoa sem e-mail aparece sem linha vazia nem "undefined"', async () => {
    setup();
    await screen.findByText('3 pessoas');
    const card = personCard('Sem Email');

    expect(card.querySelector('header p')).toBeNull();
    expect(card).not.toHaveTextContent(/undefined|null|@/);
    expect(within(card).getByRole('button', { name: 'Desativar' })).toBeEnabled();
    expect(personCard('Mia Membro')).toHaveTextContent('mia@taskforge.dev');
    expect(personCard('Mia Membro')).toHaveTextContent('4 tarefas em aberto, 1 atrasadas');
  });

  it('não deixa alterar a própria conta', async () => {
    setup();
    await screen.findByText('3 pessoas');
    expect(screen.getByLabelText('Perfil de Ana Admin')).toBeDisabled();
    expect(within(personCard('Ana Admin')).getByRole('button', { name: 'Desativar' })).toBeDisabled();
  });

  it('avisa quando a API recusa a mudança de perfil', async () => {
    const { user, server } = setup({ 'PATCH /api/users/3': json({ message: 'Recusado' }, 403) });
    await screen.findByText('3 pessoas');
    await user.selectOptions(screen.getByLabelText('Perfil de Mia Membro'), 'MANAGER');

    expect(await screen.findByText('Recusado')).toBeInTheDocument();
    expect(server.find('PATCH', '/api/users/3')[0].body).toEqual({ role: 'MANAGER' });
    expect(screen.getByLabelText('Perfil de Mia Membro')).toHaveValue('MEMBER');
  });

  it('erro no convite mantém o diálogo; sucesso fecha e avisa', async () => {
    const { user, server } = setup({ 'POST /api/users': json({ message: 'E-mail já cadastrado.' }, 409) });
    await screen.findByText('3 pessoas');
    await user.click(screen.getByRole('button', { name: 'Adicionar pessoa' }));
    const dialog = screen.getByRole('dialog', { name: 'Adicionar pessoa' });
    await user.type(within(dialog).getByLabelText('Nome'), 'Novo Nome');
    await user.type(within(dialog).getByLabelText('E-mail'), 'novo@taskforge.dev');
    await user.type(within(dialog).getByLabelText('Senha inicial'), 'senha-de-teste');
    await user.click(within(dialog).getByRole('button', { name: 'Adicionar' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('E-mail já cadastrado.');

    server.routes['POST /api/users'] = json({ id: 9 }, 201);
    await user.click(within(dialog).getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByText('Novo Nome entrou na equipe')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
