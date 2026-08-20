// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/.turbo/**',
      '**/storybook-static/**',
      '**/node_modules/**',
      '**/coverage/**',
      '**/next-env.d.ts',
      '**/.source/**',
      // Build-time-generated output (apps/docs/.generated/props-tables.json,
      // demo-source.json, demo-components.tsx — see
      // scripts/generate-props-tables.mjs and scripts/generate-demo-source.mjs).
      // Gitignored and regenerated on every predev/prebuild/pretypecheck; unlike
      // Prettier (which already skips dotfiles/dotdirs by default), ESLint's
      // flat config doesn't auto-ignore dotdirs beyond node_modules/.git, so
      // this needs an explicit entry or a fresh checkout's first `pnpm lint`
      // would lint generated .tsx output.
      '**/.generated/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    // Node-run build scripts (not browser/library code) — need Node globals.
    files: ['**/scripts/**/*.{js,mjs,cjs}'],
    languageOptions: {
      globals: { console: 'readonly', process: 'readonly', __dirname: 'readonly' },
    },
  },
);
