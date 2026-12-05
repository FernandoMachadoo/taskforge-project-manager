import { card, column, drag, expect, test } from './fixtures.js';

test('demonstração, quadro, criar, mover, comentar e relatórios', async ({ page }) => {
  const title = `Jornada E2E ${Date.now()}`;

  await test.step('abre a demonstração pela página inicial', async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Abrir a demonstração' }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(column(page, 'A fazer').getByRole('button').first()).toBeVisible();
  });

  const counter = page.getByRole('status').filter({ hasText: /^\d+ tarefas$/ });
  const before = parseInt(await counter.innerText(), 10);

  await test.step('cria uma tarefa', async () => {
    await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Nova tarefa' });
    await dialog.getByLabel('Título').fill(title);
    await dialog.getByLabel('Responsável').selectOption({ label: 'Camila Rocha' });
    await dialog.getByRole('button', { name: 'Criar tarefa' }).click();
    await expect(dialog).toBeHidden();
    await expect(card(column(page, 'A fazer'), title)).toBeVisible();
    await expect(counter).toHaveText(`${before + 1} tarefas`);
  });

  await test.step('arrasta para Em andamento e a mudança persiste', async () => {
    const saved = page.waitForResponse((response) => response.request().method() === 'PATCH' && response.url().endsWith('/status'));
    const source = card(column(page, 'A fazer'), title);
    await drag(page, source, column(page, 'Em andamento'), { release: false });
    // O original fica esmaecido enquanto a cópia acompanha o ponteiro
    await expect(source).toHaveCSS('opacity', '0.32');
    await page.mouse.up();
    expect((await saved).ok()).toBeTruthy();
    await expect(page.getByText('Movida para Em andamento')).toBeVisible();
    await page.reload();
    await expect(card(column(page, 'Em andamento'), title)).toBeVisible();
  });

  await test.step('move pelo teclado para Em revisão', async () => {
    const item = card(page, title);
    await item.focus();
    await page.keyboard.press('Space');
    await expect(page.getByText(`Cartão ${title} sobre a coluna Em andamento.`)).toBeAttached();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText(`Cartão ${title} sobre a coluna Em revisão.`)).toBeAttached();
    await page.keyboard.press('Space');
    await expect(card(column(page, 'Em revisão'), title)).toBeFocused();
  });

  await test.step('comenta e confere o histórico', async () => {
    await card(page, title).click();
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' });
    const comment = 'Revisado de ponta a ponta.';
    await panel.getByRole('textbox', { name: 'Escreva um comentário' }).fill(comment);
    await panel.getByRole('button', { name: 'Enviar comentário' }).click();
    await expect(panel.getByRole('listitem').filter({ hasText: comment })).toContainText('Rafael Mendes');
    await panel.getByRole('tab', { name: 'Atividade' }).click();
    await expect(panel.getByRole('listitem').filter({ hasText: 'Rafael Mendes' }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(card(page, title)).toBeFocused();
  });

  await test.step('os relatórios refletem a tarefa e exportam CSV', async () => {
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Relatórios' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Relatórios' })).toBeVisible();
    await expect(page.locator('.stat').filter({ hasText: 'Total de tarefas' }).locator('strong')).toHaveText(String(before + 1));
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    expect((await download).suggestedFilename()).toBe('tarefas.csv');
  });
});
