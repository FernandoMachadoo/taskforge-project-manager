import { expect, test as base } from '@playwright/test';

export const API_URL = 'http://localhost:8081';
export const PASSWORD = 'demo1234';

export const test = base.extend({
  // Qualquer exceção ou erro no console reprova o teste, mesmo com a tela aparentemente certa
  pageErrors: [
    async ({ page }, use) => {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      await use(errors);
      expect(errors, 'erros no navegador').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function loginAs(page, profile) {
  await page.goto('/login');
  await page.getByRole('button', { name: profile, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Quadro' })).toBeVisible();
  await expect(column(page, 'A fazer').getByRole('button').first()).toBeVisible();
}

export const column = (page, name) => page.getByRole('region', { name, exact: true });
export const card = (scope, title) => scope.getByRole('button', { name: title, exact: true });

/** Sessão direta na API, para preparar dados e conferir regras do servidor. */
export async function apiSession(request, email) {
  const response = await request.post(`${API_URL}/api/auth/login`, { data: { email, password: PASSWORD } });
  expect(response.ok()).toBeTruthy();
  const { token, user } = await response.json();
  return { user, headers: { Authorization: `Bearer ${token}` } };
}

export async function createTask(request, { title, assigneeEmail }) {
  const manager = await apiSession(request, 'gerente@taskforge.dev');
  const get = async (path) => (await request.get(`${API_URL}${path}`, { headers: manager.headers })).json();
  const [project] = await get('/api/projects');
  const assignee = assigneeEmail ? (await apiSession(request, assigneeEmail)).user : null;
  const response = await request.post(`${API_URL}/api/tasks`, {
    headers: manager.headers,
    data: { title, projectId: project.id, priority: 'MEDIUM', assigneeId: assignee?.id ?? null },
  });
  expect(response.ok()).toBeTruthy();
  return response.json();
}

/** Arrasto com o mouse; com release: false o cartão fica no ar sobre a coluna. */
export async function drag(page, source, target, { release = true } = {}) {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + Math.min(to.height / 2, 220), { steps: 20 });
  await expect(target).toHaveClass(/is-over/);
  if (release) await page.mouse.up();
}

/** Espera as animações de entrada terminarem: capturas e contraste medidos no meio delas saem errados. */
export async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => {
    const running = document
      .getAnimations()
      .some((animation) => animation.playState === 'running' && animation.effect?.getComputedTiming().endTime !== Infinity);
    const fading = [...document.querySelectorAll('[style*="opacity"]')].some((node) => {
      const opacity = Number(node.style.opacity || 1);
      return opacity > 0 && opacity < 1;
    });
    return !running && !fading && !document.querySelector('.skeleton');
  });
}
