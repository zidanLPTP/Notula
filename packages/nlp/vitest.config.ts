import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'nlp',
    include: ['src/**/*.test.ts'],
  },
});
