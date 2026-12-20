import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/build/**',
      '**/node_modules/**',
      '**/coverage/**',
      'playwright-report/**',
      'test-results/**',
      'docs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['apps/web/**/*.ts', 'apps/web/**/*.tsx'],
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
    },
  },
  {
    files: ['apps/web/public/**/*.js'],
    languageOptions: {
      globals: {
        document: 'readonly',
        localStorage: 'readonly',
      },
    },
  },
  {
    // Jaga kemurnian dan determinisme paket NLP: tanpa jam sistem di seluruh paket.
    files: ['packages/nlp/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message:
            'Dilarang memanggil Date.now() di packages/nlp. Teruskan acuan waktu lewat parameter anchor.',
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message:
            'Dilarang memanggil new Date() tanpa argumen di packages/nlp. Teruskan acuan waktu lewat parameter anchor.',
        },
      ],
    },
  },
  {
    // Larang Express, DB, jaringan, dan fs pada kode produksi packages/nlp (file uji dan skrip CLI boleh membaca data).
    files: ['packages/nlp/**/*.ts'],
    ignores: ['packages/nlp/**/*.test.ts', 'packages/nlp/scripts/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'express', message: 'packages/nlp tidak boleh mengimpor Express.' },
            { name: 'drizzle-orm', message: 'packages/nlp tidak boleh mengimpor Drizzle.' },
            { name: 'better-sqlite3', message: 'packages/nlp tidak boleh mengimpor basis data.' },
            { name: 'node:fs', message: 'packages/nlp tidak boleh membaca berkas secara langsung.' },
            { name: 'node:http', message: 'packages/nlp tidak boleh mengakses jaringan.' },
            { name: 'node:https', message: 'packages/nlp tidak boleh mengakses jaringan.' },
          ],
        },
      ],
    },
  },
);
