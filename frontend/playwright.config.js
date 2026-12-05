import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const API_URL = 'http://localhost:8081';
const WEB_URL = 'http://localhost:5174';
const backendDir = fileURLToPath(new URL('../backend', import.meta.url));
const frontendDir = fileURLToPath(new URL('.', import.meta.url));
// No Linux o wrapper vai pelo sh: o checkout pode vir sem permissão de execução
const maven = process.platform === 'win32' ? '.\\mvnw.cmd' :'sh ./mvnw';
// Sempre sobe servidores próprios: o banco começa do zero e nada de outro projeto na porta é testado por engano
const reuseExistingServer = false;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.js',
  outputDir: './test-results',
  // As jornadas gravam no mesmo banco em memória: uma de cada vez mantém as contagens previsíveis
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: './playwright-report' }]],
  expect: { timeout: 10_000 },
  use: {
    baseURL: WEB_URL,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', testIgnore: '**/mobile.spec.js', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', testMatch: ['**/mobile.spec.js', '**/a11y.spec.js'], use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: `${maven} -B -q spring-boot:run`,
      cwd: backendDir,
      url: `${API_URL}/health`,
      timeout: 300_000,
      reuseExistingServer,
      // Tudo explícito: variáveis do ambiente de quem roda não podem apontar os testes para um banco real
      env: {
        PORT: '8081',
        SPRING_PROFILES_ACTIVE: 'default',
        DATABASE_URL: 'jdbc:h2:mem:taskforge;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1',
        DATABASE_USERNAME: 'sa',
        DATABASE_PASSWORD: '',
        SPRING_DATASOURCE_URL: 'jdbc:h2:mem:taskforge;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1',
        CORS_ORIGINS: WEB_URL,
        SEED_DEMO: 'true',
        DEMO_MODE: 'false',
        DEMO_RESET_ENABLED: 'false',
      },
    },
    {
      command: 'npm run build && npm run preview',
      cwd: frontendDir,
      url: WEB_URL,
      timeout: 180_000,
      reuseExistingServer,
      env: { VITE_API_URL: API_URL },
    },
  ],
});
