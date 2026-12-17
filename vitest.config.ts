import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 10_000,
    hookTimeout: 10_000,
    maxWorkers: 2,
    projects: [
      'packages/shared/vitest.config.ts',
      'packages/nlp/vitest.config.ts',
      'apps/api/vitest.config.ts',
      'apps/web/vitest.config.ts',
    ],
  },
});
