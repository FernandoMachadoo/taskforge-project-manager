import AxeBuilder from '@axe-core/playwright';
import { card, expect, loginAs, settle, test } from './fixtures.js';

// Sem movimento as telas estabilizam logo e o contraste é medido no estado final
test.use({ contextOptions: { reducedMotion: 'reduce' } });

async function audit(page, screen) {
  await settle(page);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Regra experimental: conta como rótulo as iniciais dos avatares e todo o conteúdo do cartão, cujo nome é o título
    .disableRules(['label-content-name-mismatch'])
    .analyze();
  const summary = violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.slice(0, 5).map((node) => node.target.join(' ')) }));
  expect.soft(summary, screen).toEqual([]);
}

async function revealAll(page) {
  // As seções da página inicial só aparecem quando entram na tela
  for (const section of await page.locator('section').all()) await section.scrollIntoViewIfNeeded();
}

for (const theme of ['dark', 'light']) {
  test(`axe nas páginas públicas, tema ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('taskforge.theme', value), theme);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await revealAll(page);
    await audit(page, 'página inicial');
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Entrar no TaskForge' })).toBeVisible();
    await audit(page, 'login');
  });

  test(`axe nas áreas autenticadas, tema ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('taskforge.theme', value), theme);
    await loginAs(page, 'Administração');
    await audit(page, 'quadro');

    await card(page, 'Integrar gateway de pagamento').click();
    await expect(page.getByRole('dialog', { name: 'Detalhes da tarefa' }).getByRole('listitem').first()).toBeVisible();
    await audit(page, 'painel da tarefa');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click();
    await audit(page, 'nova tarefa');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.keyboard.press('Control+k');
    await expect(page.getByRole('listbox', { name: 'Resultados' }).getByRole('option').first()).toBeVisible();
    await audit(page, 'paleta');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const nav = page.getByRole('navigation', { name: 'Principal' });
    for (const name of ['Minha semana', 'Relatórios', 'Equipe']) {
      await nav.getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      await expect(page.getByRole('status', { name: /^Carregando/ })).toHaveCount(0);
      await audit(page, name);
    }
  });
}
