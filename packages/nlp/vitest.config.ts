import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'nlp',
    include: ['src/**/*.test.ts'],
    testTimeout: 10_000,
    hookTimeout: 10_000,
  },
});
