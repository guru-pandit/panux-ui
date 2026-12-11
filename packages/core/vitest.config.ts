import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    // jsdom + axe runs for several seconds on a loaded full gate (`turbo ... --force`); the 5 s default timed out
    // on axe matrices in three separate gate runs. A real hang still fails, only later.
    testTimeout: 30_000,
  },
});
