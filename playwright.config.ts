import { defineConfig, devices } from '@playwright/test';

const portApiUji = 3101;
const portWebUji = 4173;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${portWebUji}`,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium-mobile',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 375, height: 812 },
      },
    },
  ],
  webServer: [
    {
      command: 'npm --workspace=@notula/api run start:test',
      url: `http://127.0.0.1:${portApiUji}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        NODE_ENV: 'test',
        PORT: String(portApiUji),
        DATABASE_PATH: './data/notula-e2e.db',
        SESSION_SECRET: 'rahasia-uji-e2e-notula-yang-panjang-minimal-32-karakter',
        ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        CORS_ORIGIN: `http://127.0.0.1:${portWebUji}`,
        TRUST_PROXY: 'false',
        WORKER_ENABLED: 'false',
        API_DOCS_ENABLED: 'true',
        LOG_LEVEL: 'silent',
      },
    },
    {
      // --bypass-lock: server uji memakai port sendiri, jadi boleh berjalan berdampingan dengan `npm run dev`.
      command: `npm --workspace=@notula/web exec -- vite --host 127.0.0.1 --port ${portWebUji} --strictPort --bypass-lock`,
      url: `http://127.0.0.1:${portWebUji}/`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        VITE_API_TARGET: `http://127.0.0.1:${portApiUji}`,
      },
    },
  ],
});
