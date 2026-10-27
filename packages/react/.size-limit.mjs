// Bundle-size gate for @panux-ui/react (R6). Computed config: one check per
// built file directly in dist/ ending in .js, .cjs or .css, with limits read from size-budgets.json (the only
// file to edit when a budget changes). Mechanics and rules:
// .claude/context/testing-strategy.md §size-limit mechanics.
//
// JS: brotli of an esbuild bundle of the file with react, react-dom and
// react/jsx-runtime ignored, so @panux-ui/core, @panux-ui/tokens and
// @vanilla-extract/recipes (external in dist, bundled here) count. CSS: brotli
// of the file itself (the esbuild plugin is disabled for that check).
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import {
  assertBudgetsComplete,
  budgetKey,
  listMeasuredFiles,
} from './scripts/size-limit-checks.mjs';

const distDir = fileURLToPath(new URL('./dist/', import.meta.url));
const budgets = JSON.parse(readFileSync(new URL('./size-budgets.json', import.meta.url), 'utf8'));
const fileNames = listMeasuredFiles(distDir);

// Throws (failing `pnpm size`) on any dist file without a budget and on any
// budget without a dist file, before a single byte is measured.
assertBudgetsComplete(fileNames, budgets);

export default fileNames.map((fileName) => {
  const key = budgetKey(fileName);
  const base = { name: key, path: key, limit: `${budgets[key]} B` };
  return fileName.endsWith('.css')
    ? { ...base, disablePlugins: ['@size-limit/esbuild'] }
    : { ...base, ignore: ['react', 'react-dom', 'react/jsx-runtime'] };
});
