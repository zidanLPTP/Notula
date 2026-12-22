import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 10_000,
    hookTimeout: 10_000,
    maxWorkers: 2,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json-summary'],
      reportsDirectory: './coverage',
      reportOnFailure: true,
      include: [
        'apps/web/src/**/*.{ts,tsx}',
        'apps/api/src/**/*.ts',
        'packages/nlp/src/**/*.ts',
        'packages/shared/src/**/*.ts',
      ],
      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.spec.ts',
        '**/*.spec.tsx',
        '**/*.helper.ts',
        '**/*.d.ts',
        '**/node_modules/**',
        '**/dist/**',
        'packages/nlp/model/**',
        'apps/api/src/db/migrations/**',
        'apps/web/public/**',
        'e2e/**',
        'reports/**',
      ],
    },
    projects: [
      'packages/shared/vitest.config.ts',
      'packages/nlp/vitest.config.ts',
      'apps/api/vitest.config.ts',
      'apps/web/vitest.config.ts',
    ],
  },
});
