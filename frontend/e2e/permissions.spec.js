import { API_URL, apiSession, card, column, createTask, drag, expect, loginAs, test } from './fixtures.js';

test('membro só move as próprias tarefas e não alcança áreas de gestão', async ({ page, request }) => {
  const stamp = Date.now();
  const own = await createTask(request, { title: `Minha ${stamp}`, assigneeEmail: 'membro@taskforge.dev' });
  const other = await createTask(request, { title: `De outra pessoa ${stamp}`, assigneeEmail: 'tiago@taskforge.dev' });

  await loginAs(page, 'Membro');

  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav.getByRole('link', { name: 'Quadro' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Relatórios' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Equipe' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nova tarefa', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Novo projeto', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Adicionar' })).toHaveCount(0);

  for (const path of ['/app/relatorios', '/app/equipe']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/app$/);
  }

  await expect(card(page, other.title)).toHaveAttribute('data-draggable', 'false');
  await card(page, other.title).click();
  const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' });
  await expect(panel.getByLabel('Status')).toBeDisabled();
  await expect(panel.getByRole('textbox', { name: 'Título' })).toBeDisabled();
  await expect(panel.getByRole('button', { name: 'Excluir tarefa' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Fechar' }).click();
  await expect(panel).toBeHidden();

  await drag(page, card(column(page, 'A fazer'), own.title), column(page, 'Em andamento'));
  await expect(page.getByText('Movida para Em andamento')).toBeVisible();
  await expect(card(column(page, 'Em andamento'), own.title)).toBeVisible();

  await test.step('a API recusa o que a tela esconde', async () => {
    const { headers } = await apiSession(request, 'membro@taskforge.dev');
    const move = await request.patch(`${API_URL}/api/tasks/${other.id}/status`, { headers, data: { status: 'DONE' } });
    expect(move.status()).toBe(403);
    const create = await request.post(`${API_URL}/api/tasks`, { headers, data: { title: 'x', projectId: own.projectId, priority: 'LOW' } });
    expect(create.status()).toBe(403);
    expect((await request.get(`${API_URL}/api/reports/overview`, { headers })).status()).toBe(403);
  });
});
