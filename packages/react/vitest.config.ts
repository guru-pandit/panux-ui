import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import { defineConfig } from 'vitest/config';
import { panuxUiIdentifiers } from './vanilla-extract-identifiers';

export default defineConfig({
  plugins: [vanillaExtractPlugin({ identifiers: panuxUiIdentifiers })],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    // jsdom + axe runs for several seconds on a loaded full gate (`turbo ... --force`); the 5 s default timed out
    // on axe matrices in three separate gate runs. A real hang still fails, only later.
    testTimeout: 30_000,
  },
});
