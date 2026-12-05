import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from '../context/AuthContext.jsx';
import { admin, makeTask, member, projects } from '../test/fixtures.js';
import { deferred, json, mockApi, noContent } from '../test/mockApi.js';
import { renderApp } from '../test/render.jsx';
import TaskPanel from './TaskPanel.jsx';

function Gate(props) {
  const { user } = useAuth();
  return user ? <TaskPanel {...props} /> : null;
}

async function setup({ me = admin, task = makeTask(), routes = {} } = {}) {
  const server = mockApi({
    'GET /api/auth/me': json(me),
    'GET /api/tasks/100/comments': json([]),
    'GET /api/tasks/100/activity': json([]),
    ...routes,
  });
  const handlers = { onClose: vi.fn(), onChanged: vi.fn(), onDeleted: vi.fn() };
  const view = renderApp(<Gate task={task} projects={projects} users={[admin, member]} {...handlers} />);
  await screen.findByRole('dialog', { name: 'Detalhes da tarefa' });
  return { server, ...handlers, ...view };
}

const fail = () => json({ message: 'Não deu' }, 500);
const field = (name) => screen.getByLabelText(name);

async function confirmDelete(user) {
  await user.click(screen.getByRole('button', { name: 'Excluir tarefa' }));
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Excluir' }));
}

describe('TaskPanel: reversão em falha', () => {
  it('status volta ao valor confirmado', async () => {
    const { user, onChanged } = await setup({ routes: { 'PATCH /api/tasks/100/status': fail() } });
    await user.selectOptions(field('Status'), 'DONE');

    expect(await screen.findByText('Não deu')).toBeInTheDocument();
    expect(field('Status')).toHaveValue('TODO');
    expect(onChanged).toHaveBeenCalledOnce();
  });

  it('título volta ao valor salvo', async () => {
    const { user } = await setup({ routes: { 'PUT /api/tasks/100': fail() } });
    await user.clear(field('Título'));
    await user.type(field('Título'), 'Outro título');
    await user.tab();

    expect(await screen.findByText('Não deu')).toBeInTheDocument();
    expect(field('Título')).toHaveValue('Revisar contrato');
  });

  it('reverte só o campo enviado, preservando o que está sendo digitado em outro', async () => {
    const answer = deferred();
    const { user } = await setup({ routes: { 'PUT /api/tasks/100': () => answer.promise } });
    await user.selectOptions(field('Prioridade'), 'HIGH');
    await user.type(field('Descrição'), ' e mais');
    answer.resolve(fail());

    await screen.findByText('Não deu');
    expect(field('Prioridade')).toHaveValue('MEDIUM');
    expect(field('Descrição')).toHaveValue('Texto original e mais');
  });

  it('quando há outra edição na fila, a mais nova decide o resultado', async () => {
    const first = deferred();
    let puts = 0;
    const { user, server, onChanged } = await setup({ routes: { 'PUT /api/tasks/100': () => (++puts === 1 ? first.promise : json({})) } });
    await user.selectOptions(field('Prioridade'), 'HIGH');
    await user.selectOptions(field('Responsável'), '3');
    first.resolve(fail());

    await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
    const sent = server.find('PUT', '/api/tasks/100');
    expect(sent).toHaveLength(2);
    expect(sent[1].body).toMatchObject({ priority: 'HIGH', assigneeId: 3 });
    expect(field('Prioridade')).toHaveValue('HIGH');
    expect(field('Responsável')).toHaveValue('3');
  });

  it('falha na exclusão mantém a tarefa aberta', async () => {
    const { user, onDeleted, onChanged } = await setup({ routes: { 'DELETE /api/tasks/100': fail() } });
    await confirmDelete(user);

    expect(await screen.findByText('Não deu')).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalled();
  });

  it('comentário não enviado continua no campo', async () => {
    const { user } = await setup({ routes: { 'POST /api/tasks/100/comments': fail() } });
    await user.type(field('Escreva um comentário'), 'Meu texto');
    await user.click(screen.getByRole('button', { name: 'Enviar comentário' }));

    expect(await screen.findByText('Não deu')).toBeInTheDocument();
    expect(field('Escreva um comentário')).toHaveValue('Meu texto');
  });
});

describe('TaskPanel: edição', () => {
  it('não envia nada quando nada mudou e restaura título em branco', async () => {
    const { user, server } = await setup();
    await user.clear(field('Título'));
    await user.tab();

    expect(field('Título')).toHaveValue('Revisar contrato');
    expect(server.calls.filter((call) => call.method === 'PUT')).toHaveLength(0);
  });

  it('data parcial não é enviada; data completa grava na hora', async () => {
    const { server } = await setup({ routes: { 'PUT /api/tasks/100': json({}) } });
    fireEvent.change(field('Prazo'), { target: { value: '0002-03-10' } });
    fireEvent.blur(field('Prazo'));
    expect(field('Prazo')).toHaveValue('');

    fireEvent.change(field('Prazo'), { target: { value: '2027-03-10' } });
    await waitFor(() => expect(server.find('PUT', '/api/tasks/100')).toHaveLength(1));
    expect(server.find('PUT', '/api/tasks/100')[0].body.dueDate).toBe('2027-03-10');
  });

  it('Esc grava a edição pendente antes de fechar', async () => {
    const { user, server, onClose } = await setup({ routes: { 'PUT /api/tasks/100': json({}) } });
    await user.type(field('Descrição'), '!');
    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledOnce();
    await waitFor(() => expect(server.find('PUT', '/api/tasks/100')).toHaveLength(1));
    expect(server.find('PUT', '/api/tasks/100')[0].body.description).toBe('Texto original!');
  });

  it('exclui após confirmação', async () => {
    const { user, onDeleted } = await setup({ routes: { 'DELETE /api/tasks/100': noContent() } });
    await confirmDelete(user);
    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
  });

  it('publica comentário com Ctrl+Enter e mostra a atividade na outra aba', async () => {
    const now = new Date().toISOString();
    const { user } = await setup({
      routes: {
        'POST /api/tasks/100/comments': json({ id: 1, author: { id: 1, name: 'Ana Admin' }, body: 'Pronto para revisão', createdAt: now }, 201),
        'GET /api/tasks/100/activity': json([{ id: 5, actor: null, message: 'criou a tarefa', createdAt: now }]),
      },
    });
    await user.type(field('Escreva um comentário'), 'Pronto para revisão');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByRole('listitem')).toHaveTextContent('Pronto para revisão');
    expect(field('Escreva um comentário')).toHaveValue('');

    await user.click(screen.getByRole('tab', { name: 'Atividade' }));
    expect(screen.getByRole('tab', { name: 'Atividade' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Atividade' })).toBeInTheDocument();
    expect(await screen.findByText('Conta removida')).toBeInTheDocument();
  });

  it('membro sem atribuição só lê', async () => {
    await setup({ me: member });
    for (const name of ['Título', 'Descrição', 'Status', 'Prioridade', 'Responsável', 'Prazo', 'Projeto']) expect(field(name)).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Excluir tarefa' })).not.toBeInTheDocument();
    expect(screen.getByText('Somente a gestão edita os detalhes.')).toBeInTheDocument();
  });

  it('membro responsável pode mover o status', async () => {
    await setup({ me: member, task: makeTask({ assignee: { id: 3, name: 'Mia Membro' } }) });
    expect(field('Status')).toBeEnabled();
    expect(field('Título')).toBeDisabled();
    expect(screen.getByText(/Você pode mudar o status\./)).toBeInTheDocument();
  });
});
