import { expect, loginAs, test } from './fixtures.js';

const openers = {
  'pelo atalho': (page) => page.keyboard.press('Control+k'),
  'pelo botão da barra lateral': (page) => page.getByRole('button', { name: /^Buscar/ }).filter({ visible: true }).click(),
};

for (const [how, open] of Object.entries(openers)) {
  test(`depois de navegar pela paleta aberta ${how}, o foco vai ao conteúdo`, async ({ page }) => {
    await loginAs(page, 'Gestão');
    await open(page);
    const palette = page.getByRole('dialog', { name: 'Paleta de comandos' });
    await palette.getByRole('combobox').fill('Minha semana');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/app\/semana$/);
    // Só depois que a paleta sai: é no fechamento que o foco poderia voltar para quem a abriu
    await expect(palette).toHaveCount(0);
    await expect(page.locator('#conteudo')).toBeFocused();
  });
}

test('fechar a paleta com Esc devolve o foco a quem abriu', async ({ page }) => {
  await loginAs(page, 'Gestão');
  const search = page.getByRole('button', { name: /^Buscar/ }).filter({ visible: true });
  await search.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(search).toBeFocused();
});

test('abre uma tarefa pela busca da paleta', async ({ page }) => {
  await loginAs(page, 'Gestão');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Buscar comando' }).fill('gateway');
  await page.getByRole('option', { name: /Integrar gateway de pagamento/ }).click();
  const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' });
  await expect(panel.getByRole('textbox', { name: 'Título' })).toHaveValue('Integrar gateway de pagamento');
});
