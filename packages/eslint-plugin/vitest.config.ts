import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // The real-file guards run ESLint over real repo files and the interop test builds the
    // package: both are slow under parallel turbo load and on a small CI runner (Node 20 timed
    // out at 30 s on 2026-12-15), so the 5 s default is far too tight.
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
