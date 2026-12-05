import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAuth } from '../context/AuthContext.jsx';
import { admin, makeTask, member, projects } from '../test/fixtures.js';
import { deferred, json, mockApi, noContent } from '../test/mockApi.js';
import { renderApp } from '../test/render.jsx';
import Board from './Board.jsx';

// Como nas rotas protegidas: o quadro só monta com a sessão carregada
function Gate() {
  const { user } = useAuth();
  return user ? <Board /> : null;
}

const tasks = [
  makeTask({ id: 100, title: 'Revisar contrato', assignee: { id: 3, name: 'Mia Membro' } }),
  makeTask({ id: 101, title: 'Publicar versão', projectId: 11, projectName: 'Aplicativo', status: 'DONE' }),
];

function setup({ me = admin, list = tasks, projectList = projects, route = '/app', routes = {} } = {}) {
  const server = mockApi({
    'GET /api/auth/me': json(me),
    'GET /api/tasks': json(list),
    'GET /api/users': json([admin, member]),
    'GET /api/projects': json(projectList),
    ...routes,
  });
  return { server, ...renderApp(<Gate />, { route, withProjects: true }) };
}

const card = (name) => screen.queryByRole('button', { name });
const column = (name) => screen.getByRole('region', { name });
const location = () => screen.getByTestId('location');

describe('Board: filtros', () => {
  it('distribui por coluna e filtra por texto, projeto e pessoa', async () => {
    const { user } = setup();
    expect(await screen.findByText('2 tarefas')).toBeInTheDocument();
    expect(within(column('A fazer')).getByRole('button', { name: 'Revisar contrato' })).toBeInTheDocument();
    expect(within(column('Concluído')).getByRole('button', { name: 'Publicar versão' })).toBeInTheDocument();

    const search = screen.getByLabelText('Filtrar tarefas');
    await user.type(search, '  PUBLICAR ');
    expect(screen.getByText('1 tarefa')).toBeInTheDocument();
    expect(card('Revisar contrato')).not.toBeInTheDocument();
    await user.clear(search);

    await user.selectOptions(screen.getByLabelText('Filtrar por projeto'), '10');
    expect(location()).toHaveTextContent('/app?projeto=10');
    expect(card('Publicar versão')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Filtrar por projeto'), '');

    const person = screen.getByRole('button', { name: 'Tarefas de Mia Membro' });
    await user.click(person);
    expect(person).toHaveAttribute('aria-pressed', 'true');
    expect(card('Revisar contrato')).toBeInTheDocument();
    expect(card('Publicar versão')).not.toBeInTheDocument();
    await user.click(person);
    expect(card('Publicar versão')).toBeInTheDocument();
  });

  it('filtro sem resultado mostra estado vazio e "Limpar filtros" restaura', async () => {
    const { user } = setup({ route: '/app?projeto=10' });
    await screen.findByText('1 tarefa');
    await user.type(screen.getByLabelText('Filtrar tarefas'), 'inexistente');
    expect(screen.getByText('Nada com esses filtros')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(screen.getByText('2 tarefas')).toBeInTheDocument();
    expect(screen.getByLabelText('Filtrar tarefas')).toHaveValue('');
    expect(location()).toHaveTextContent(/^\/app$/);
  });

  it('remove da URL o filtro de um projeto que não existe', async () => {
    setup({ route: '/app?projeto=999' });
    await waitFor(() => expect(location()).toHaveTextContent(/^\/app$/));
  });
});

describe('Board: estados', () => {
  it('quadro vazio sem filtros', async () => {
    setup({ list: [] });
    expect(await screen.findByText('O quadro está vazio')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).not.toBeInTheDocument();
  });

  it('sem projetos, a gestão é convidada a criar o primeiro', async () => {
    setup({ list: [], projectList: [] });
    expect(await screen.findByText('Nenhum projeto ainda')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criar projeto' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nova tarefa' })).toBeDisabled();
  });

  it('membro não vê ações de criação', async () => {
    setup({ me: member });
    await screen.findByText('2 tarefas');
    expect(screen.queryByRole('button', { name: 'Adicionar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nova tarefa' })).not.toBeInTheDocument();
  });

  it('erro ao carregar oferece nova tentativa', async () => {
    const { user, server } = setup({ routes: { 'GET /api/tasks': json({ message: 'Falhou' }, 500) } });
    expect((await screen.findByText('Falhou')).closest('[role="alert"]')).toBeInTheDocument();
    expect(screen.getByText('Quadro indisponível')).toBeInTheDocument();

    server.routes['GET /api/tasks'] = json(tasks);
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('2 tarefas')).toBeInTheDocument();
    expect(screen.queryByText('Falhou')).not.toBeInTheDocument();
  });
});

describe('Board: adição rápida', () => {
  async function openQuickAdd(user, name = 'Em revisão') {
    await screen.findByText('2 tarefas');
    await user.click(within(column(name)).getByRole('button', { name: 'Adicionar' }));
    return screen.getByLabelText(`Nova tarefa em ${name}`);
  }

  it('cria, move para a coluna escolhida e limpa o campo', async () => {
    const { user, server } = setup({
      routes: { 'POST /api/tasks': json(makeTask({ id: 200 }), 201), 'PATCH /api/tasks/200/status': noContent() },
    });
    const input = await openQuickAdd(user);
    expect(input).toHaveFocus();
    await user.type(input, '  Nova coisa {Enter}');

    await waitFor(() => expect(input).toHaveValue(''));
    expect(server.find('POST', '/api/tasks')[0].body).toEqual({ title: 'Nova coisa', projectId: 10, priority: 'MEDIUM' });
    expect(server.find('PATCH', '/api/tasks/200/status')[0].body).toEqual({ status: 'REVIEW' });
  });

  it('falha na criação preserva o texto digitado', async () => {
    const { user } = setup({ routes: { 'POST /api/tasks': json({ message: 'Sem conexão' }, 500) } });
    const input = await openQuickAdd(user);
    await user.type(input, 'Importante{Enter}');

    expect(await screen.findByText('Sem conexão')).toBeInTheDocument();
    expect(input).toHaveValue('Importante');
    expect(input).not.toHaveAttribute('readonly');
  });

  it('falha só ao mover não leva a criar a tarefa duas vezes', async () => {
    const { user, server } = setup({
      routes: { 'POST /api/tasks': json(makeTask({ id: 200 }), 201), 'PATCH /api/tasks/200/status': json({ message: 'Ops.' }, 500) },
    });
    const input = await openQuickAdd(user);
    await user.type(input, 'Uma vez{Enter}');

    expect(await screen.findByText('Tarefa criada em A fazer. Ops.')).toBeInTheDocument();
    await waitFor(() => expect(input).toHaveValue(''));
    expect(server.find('POST', '/api/tasks')).toHaveLength(1);
  });

  it('Enter repetido durante o envio cria uma só tarefa', async () => {
    const answer = deferred();
    const { user, server } = setup({ routes: { 'POST /api/tasks': () => answer.promise } });
    const input = await openQuickAdd(user, 'A fazer');
    await user.type(input, 'Única{Enter}{Enter}');
    answer.resolve(json(makeTask({ id: 200 }), 201));

    await waitFor(() => expect(input).toHaveValue(''));
    expect(server.find('POST', '/api/tasks')).toHaveLength(1);
  });

  it('Esc ou envio vazio fecham o campo', async () => {
    const { user, server } = setup();
    const input = await openQuickAdd(user);
    await user.type(input, '{Escape}');
    expect(input).not.toBeInTheDocument();

    await user.type(await openQuickAdd(user), '   {Enter}');
    expect(screen.queryByLabelText('Nova tarefa em Em revisão')).not.toBeInTheDocument();
    expect(server.find('POST', '/api/tasks')).toHaveLength(0);
  });
});

describe('Board: link direto para tarefa', () => {
  it('abre o painel da tarefa pedida', async () => {
    setup({ route: '/app?tarefa=100', routes: { 'GET /api/tasks/100/comments': json([]) } });
    expect(await screen.findByRole('dialog', { name: 'Detalhes da tarefa' })).toBeInTheDocument();
  });

  it('avisa e limpa a URL quando a tarefa não existe', async () => {
    setup({ route: '/app?tarefa=999' });
    expect(await screen.findByText('Essa tarefa não existe mais.')).toBeInTheDocument();
    // A navegação do roteador é uma transição: pode assentar depois do aviso
    await waitFor(() => expect(location()).toHaveTextContent(/^\/app$/));
  });

  it('a resposta atrasada de um link inexistente não desfaz o que mudou na URL depois', async () => {
    const answer = deferred();
    let loads = 0;
    const { user } = setup({
      route: '/app?tarefa=999',
      routes: { 'GET /api/tasks': () => (++loads === 1 ? json(tasks) : answer.promise) },
    });
    await screen.findByText('2 tarefas');
    await waitFor(() => expect(loads).toBe(2));

    await user.selectOptions(screen.getByLabelText('Filtrar por projeto'), '10');
    answer.resolve(json(tasks));

    await screen.findByText('Essa tarefa não existe mais.');
    await waitFor(() => expect(location()).not.toHaveTextContent('tarefa='));
    expect(location()).toHaveTextContent(/^\/app\?projeto=10$/);
  });
});
