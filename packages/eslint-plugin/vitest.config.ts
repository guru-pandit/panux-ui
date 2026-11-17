import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // The real-file guards run ESLint over real repo files and the interop test builds the
    // package: both are slow under parallel turbo load, so the 5 s default is too tight.
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
