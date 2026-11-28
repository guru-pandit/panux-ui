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
    include: ['app/**/*.test.{ts,tsx}', 'app/**/*.a11y.test.{ts,tsx}', 'lib/**/*.test.{ts,tsx}'],
    // Vitest's 5s default is too tight for how this suite runs in the gate.
    // The two heaviest tests render the whole components index (about 20 live
    // component thumbnails) in jsdom, and the a11y one runs axe over it: they
    // take roughly 1.4s and 2.2s alone, but `pnpm test` runs this package in
    // parallel with the 1000+ react tests under turbo, and CPU contention has
    // pushed both past 5s in two separate forced runs (they passed alone each
    // time). 30s keeps a real hang visible without turning load into failures.
    testTimeout: 30_000,
  },
});
