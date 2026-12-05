import { card, column, createTask, expect, loginAs, test } from './fixtures.js';

async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'a página não deve rolar para o lado').toBeLessThanOrEqual(0);
}

test('no celular a navegação fica embaixo e as páginas cabem na tela', async ({ page }) => {
  await page.goto('/');
  await expectNoSidewaysScroll(page);
  await loginAs(page, 'Administração');

  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav).toHaveCount(1);
  const box = await nav.boundingBox();
  expect(box.y + box.height).toBeCloseTo(page.viewportSize().height, -1);
  await expectNoSidewaysScroll(page);

  for (const name of ['Minha semana', 'Relatórios', 'Equipe']) {
    await nav.getByRole('link', { name }).tap();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }

  await page.getByRole('button', { name: 'Sua conta' }).tap();
  await page.getByRole('button', { name: 'Sair', exact: true }).tap();
  await expect(page.getByRole('heading', { name: 'Entrar no TaskForge' })).toBeVisible();
});

test('no celular cria uma tarefa e muda o status pelo painel', async ({ page, request }) => {
  const { title } = await createTask(request, { title: `Celular ${Date.now()}`, assigneeEmail: 'membro@taskforge.dev' });
  await loginAs(page, 'Membro');

  await card(column(page, 'A fazer'), title).tap();
  const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' });
  await panel.getByLabel('Status').selectOption({ label: 'Concluído' });
  await panel.getByRole('button', { name: 'Fechar' }).tap();
  await expect(panel).toBeHidden();
  await expect(card(column(page, 'Concluído'), title)).toBeAttached();
});
