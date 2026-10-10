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
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // packages/react must import @panux-ui/core per-primitive subpaths
    // (`@panux-ui/core/slot`, `/warn`, ...), never the bare barrel. This is a
    // discipline rule, not a workaround for a build failure: with the thin
    // barrel and per-entry directives a bare import still builds and renders
    // (checked by flipping Stack to it and running the docs next build), but it
    // would make each component entry's server graph depend on the bundler
    // cutting client references out of the barrel instead of listing exactly
    // the primitives it uses. See api-conventions.md §Package Export Conventions
    // and packages/react/scripts/verify-rsc-import-graph.test.ts (the dist-level
    // twin of this rule). Subpaths (`@panux-ui/core/...`) stay allowed.
    files: ['packages/react/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@panux-ui/core',
              message:
                'Import the per-primitive subpath instead (for example @panux-ui/core/slot or @panux-ui/core/warn). A bare import still builds, but it makes the server graph of the entry depend on the bundler cutting client references out of the barrel instead of naming exactly the primitives it uses.',
            },
          ],
        },
      ],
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
