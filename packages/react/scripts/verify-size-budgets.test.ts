// @vitest-environment node
//
// Build-free guard for the bundle-size budgets (R6): reads the REAL tsup entry
// map and the real size-budgets.json, never `dist/`, so it runs in `pnpm test`
// without a build. The real-build counterpart (every emitted .js/.css has a
// budget) lives inside verify-css-scoping.test.ts's existing private build.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Options } from 'tsup';
import tsupConfig from '../tsup.config';
import {
  assertBudgetsComplete,
  budgetKey,
  budgetWithHeadroom,
  isMeasuredFile,
  listMeasuredFiles,
} from './size-limit-checks.mjs';

const packageRoot = join(__dirname, '..');
const budgets = JSON.parse(readFileSync(join(packageRoot, 'size-budgets.json'), 'utf-8')) as Record<
  string,
  number
>;
const entryNames = Object.keys((tsupConfig as Options).entry as Record<string, string>);

describe('size-budgets.json against the real tsup.config.ts entries', () => {
  it('has a .js and a .cjs budget for every tsup entry', () => {
    expect(entryNames.length).toBeGreaterThan(0);
    const missing = entryNames.flatMap((name) =>
      ['js', 'cjs'].map((ext) => budgetKey(`${name}.${ext}`)).filter((key) => !(key in budgets)),
    );
    expect(missing).toEqual([]);
  });

  it('has no stale budget: every key is dist/<tsup entry>.{js,cjs,css}', () => {
    const allowed = new Set(
      entryNames.flatMap((name) => ['js', 'cjs', 'css'].map((ext) => budgetKey(`${name}.${ext}`))),
    );
    const stale = Object.keys(budgets).filter((key) => !allowed.has(key));
    expect(stale).toEqual([]);
  });

  it('has a positive integer byte limit for every budget', () => {
    const invalid = Object.entries(budgets).filter(
      ([, limit]) => !Number.isInteger(limit) || limit <= 0,
    );
    expect(invalid).toEqual([]);
  });
});

describe('assertBudgetsComplete (fixtures)', () => {
  const budgetsFixture = { 'dist/a.js': 100, 'dist/a.cjs': 100, 'dist/a.css': 100 };

  it('passes when files and budgets match exactly', () => {
    expect(() => assertBudgetsComplete(['a.js', 'a.cjs', 'a.css'], budgetsFixture)).not.toThrow();
  });

  it('throws on a dist file with no budget', () => {
    expect(() =>
      assertBudgetsComplete(['a.js', 'a.cjs', 'a.css', 'stray.js'], budgetsFixture),
    ).toThrow(/no entry in size-budgets\.json: dist\/stray\.js/);
  });

  it('throws on a budget with no dist file (stale)', () => {
    expect(() => assertBudgetsComplete(['a.js', 'a.cjs'], budgetsFixture)).toThrow(
      /\(stale\): dist\/a\.css/,
    );
  });

  it('limits the stale check to the given extensions', () => {
    expect(() =>
      assertBudgetsComplete(['a.js', 'a.css'], budgetsFixture, { extensions: ['.js', '.css'] }),
    ).not.toThrow();
  });

  it('never treats declarations or source maps as measured files', () => {
    for (const name of ['a.d.ts', 'a.d.cts', 'a.js.map', 'a.cjs.map', 'a.css.map']) {
      expect(isMeasuredFile(name)).toBe(false);
    }
    for (const name of ['a.js', 'a.cjs', 'a.css']) expect(isMeasuredFile(name)).toBe(true);
  });
});

describe('listMeasuredFiles', () => {
  it('throws a clear "run pnpm build first" error when dist/ is missing', () => {
    expect(() => listMeasuredFiles(join(packageRoot, 'definitely-not-a-dist-dir'))).toThrow(
      /dist\/ is missing.*pnpm build/,
    );
  });

  it('throws the same "run pnpm build first" error when dist/ exists but has no measurable files', () => {
    const empty = mkdtempSync(join(tmpdir(), 'panux-empty-dist-'));
    try {
      expect(() => listMeasuredFiles(empty)).toThrow(/no measurable files.*pnpm build/);
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});

describe('budgetWithHeadroom', () => {
  it('adds max(10%, 100 B) and rounds up to the next 10 B', () => {
    expect(budgetWithHeadroom(445)).toBe(550); // floor of 100 B: 545 -> 550
    expect(budgetWithHeadroom(1000)).toBe(1100); // 10% = 100, exact multiple stays
    expect(budgetWithHeadroom(8707)).toBe(9580); // 10% = 871 -> 9578 -> 9580
    expect(budgetWithHeadroom(1)).toBe(110);
  });
});
