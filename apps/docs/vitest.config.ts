import { defineConfig } from 'vitest/config';

/**
 * Unit/interaction/a11y tests for the docs site's own client-side surfaces
 * (e.g. app/components/ComponentsIndex.tsx) — separate from the plain-Node
 * scripts/generate-docs-meta.test.mjs (run via `node --test`, not Vitest,
 * since that one drives a child-process script rather than React
 * components). Mirrors packages/react/vitest.config.ts's jsdom + setup-file
 * shape; see .claude/context/testing-strategy.md.
 */
export default defineConfig({
  // apps/docs's own tsconfig.json sets `jsx: "preserve"` for Next's SWC
  // transform. Vite 8 transforms .tsx via oxc by default and otherwise
  // inherits "preserve" from tsconfig.json, leaving raw JSX in the output
  // for Vite's import-analysis pass to choke on.
  oxc: {
    jsx: { runtime: 'automatic' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['app/**/*.test.{ts,tsx}', 'app/**/*.a11y.test.{ts,tsx}'],
  },
});
