// Pure logic behind the bundle-size gate (R6). No size-limit import, no
// build: used by ../.size-limit.mjs (at `pnpm size` time) and unit-tested by
// verify-size-budgets.test.ts. See .claude/context/testing-strategy.md
// §size-limit mechanics for the measurement and headroom rules.
import { existsSync, readdirSync } from 'node:fs';

/**
 * The artifact kinds under budget. Per-component CSS is budgeted although only
 * index.css is published. `.d.ts`, `.d.cts` and `.map` files end in other
 * extensions and are therefore never matched.
 */
export const MEASURED_EXTENSIONS = ['.js', '.cjs', '.css'];

/** `index.js` -> `dist/index.js`; the key format used by size-budgets.json. */
export function budgetKey(fileName) {
  return `dist/${fileName}`;
}

/** Whether a `dist` file name is subject to a budget. */
export function isMeasuredFile(fileName) {
  return MEASURED_EXTENSIONS.some((extension) => fileName.endsWith(extension));
}

/** Sorted names of the budgeted files directly inside `distDir`. */
export function listMeasuredFiles(distDir) {
  if (!existsSync(distDir)) {
    throw new Error(`dist/ is missing (${distDir}); run "pnpm build" first.`);
  }
  const files = readdirSync(distDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && isMeasuredFile(entry.name))
    .map((entry) => entry.name)
    .sort();
  if (files.length === 0) {
    throw new Error(`dist/ has no measurable files (${distDir}); run "pnpm build" first.`);
  }
  return files;
}

/**
 * Budget for a measured size: measured + max(10%, 100 B), rounded up to the
 * next 10 B (an exact multiple of 10 stays as it is).
 */
export function budgetWithHeadroom(measuredBytes) {
  const headroom = Math.max(Math.ceil(measuredBytes * 0.1), 100);
  return Math.ceil((measuredBytes + headroom) / 10) * 10;
}

/**
 * Throws when a measured dist file has no budget, or when a budget names a file
 * that does not exist. `extensions` restricts which budgets count as "expected
 * to exist" (the completeness test inside the ESM-only private build has no
 * `.cjs` output, so it passes `['.js', '.css']`).
 *
 * @param {string[]} fileNames base names of the measured files that exist
 * @param {Record<string, number>} budgets contents of size-budgets.json
 * @param {{ extensions?: string[] }} [options]
 */
export function assertBudgetsComplete(fileNames, budgets, options = {}) {
  const extensions = options.extensions ?? MEASURED_EXTENSIONS;
  const existing = new Set(fileNames.map(budgetKey));
  const unbudgeted = [...existing].filter((key) => !(key in budgets)).sort();
  const stale = Object.keys(budgets)
    .filter((key) => extensions.some((extension) => key.endsWith(extension)) && !existing.has(key))
    .sort();
  const problems = [];
  if (unbudgeted.length > 0) {
    problems.push(
      `dist files with no entry in size-budgets.json: ${unbudgeted.join(', ')}. Add a budget (measured + headroom, see testing-strategy.md).`,
    );
  }
  if (stale.length > 0) {
    problems.push(
      `size-budgets.json entries with no dist file (stale): ${stale.join(', ')}. Remove them.`,
    );
  }
  if (problems.length > 0) throw new Error(problems.join('\n'));
}
