import { fileURLToPath } from 'node:url';
import { card, column, drag, expect, loginAs, settle, test } from '../fixtures.js';

const file = (name) => fileURLToPath(new URL(`../../../docs/${name}.png`, import.meta.url));

/** O framer-motion anima posições e números por script, fora do alcance de getAnimations. */
async function expectStill(locator) {
  let previous = '';
  await expect
    .poll(
      async () => {
        const current = await locator.evaluateAll((nodes) => JSON.stringify(nodes.map((node) => [node.textContent, node.getBoundingClientRect()])));
        const still = current === previous;
        previous = current;
        return still;
      },
      { intervals: [500] },
    )
    .toBe(true);
}

async function shot(page, name, options) {
  await settle(page);
  await page.screenshot({ path: file(name), ...options });
}

// A ordem importa: nada aqui grava no banco, então todas as imagens mostram os dados originais
test('inicio', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Pausar animações' })).toBeVisible();
  // Congela a cena depois do segundo movimento, quando há cartões nas três colunas
  const columns = page.locator('.demo-board__column');
  await expect(columns.nth(1).locator('.demo-card')).toHaveCount(0);
  await expect(columns.nth(1).locator('.demo-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Pausar animações' }).click();
  await expect(page.getByRole('button', { name: 'Retomar animações' })).toBeVisible();
  await page.evaluate(() => {
    document.activeElement.blur();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.mouse.move(0, 0);
  await expectStill(page.locator('.demo-card'));
  // O botão de pausa fica cortado pela borda da imagem
  await shot(page, 'inicio', { style: '.hero__pause { visibility: hidden }' });
});

test('quadro, arrastando e quadro-claro', async ({ page }) => {
  await loginAs(page, 'Gestão');
  await page.mouse.move(0, 0);
  await shot(page, 'quadro');

  const source = card(column(page, 'A fazer'), 'Regras de SLA por categoria');
  await drag(page, source, column(page, 'Em andamento'), { release: false });
  await expect(page.locator('.task--overlay')).toBeVisible();
  await shot(page, 'arrastando');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.task--overlay')).toHaveCount(0);

  await page.getByRole('button', { name: 'Usar tema claro' }).click();
  await page.evaluate(() => document.activeElement.blur());
  await page.mouse.move(0, 0);
  await shot(page, 'quadro-claro');
});

test('relatorios', async ({ page }) => {
  await loginAs(page, 'Gestão');
  await page.getByRole('link', { name: 'Relatórios' }).click();
  await expect(page.getByRole('heading', { name: 'Progresso dos projetos' })).toBeVisible();
  await page.mouse.move(0, 0);
  await expectStill(page.locator('.stat strong'));
  // A janela cresce até o fim da página: com fullPage a barra lateral pararia na altura original
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: 1440, height });
  await expectStill(page.locator('.sidebar, .meter i'));
  await shot(page, 'relatorios');
});

test('equipe', async ({ page }) => {
  await loginAs(page, 'Administração');
  await page.getByRole('link', { name: 'Equipe' }).click();
  await expect(page.getByRole('article', { name: 'Beatriz Lopes' })).toContainText('em aberto');
  await page.mouse.move(0, 0);
  await shot(page, 'equipe');
});
