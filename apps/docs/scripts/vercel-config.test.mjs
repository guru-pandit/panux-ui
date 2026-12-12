// Pins apps/docs/vercel.json (Vercel Root Directory = apps/docs).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

describe('vercel.json', () => {
  it('builds Next.js and installs from the monorepo root with the frozen lockfile', () => {
    assert.equal(config.framework, 'nextjs');
    assert.equal(config.installCommand, 'cd ../.. && pnpm install --frozen-lockfile');
  });

  it('builds the workspace dependencies first (turbo --filter=docs...)', () => {
    assert.match(config.buildCommand, /^cd \.\.\/\.\. && pnpm turbo run build --filter=docs\.\.\.$/);
  });

  it('pins Node 22.x for Vercel and sets no headers here (they live in next.config.ts, tested)', () => {
    assert.equal(pkg.engines.node, '22.x');
    assert.equal(config.headers, undefined);
  });
});
