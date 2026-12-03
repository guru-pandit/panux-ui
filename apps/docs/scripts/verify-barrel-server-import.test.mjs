// Tests for verify-barrel-server-import.mjs (R5, Q4 post-build assertion).
//
// The script derives its root from its own location, so each case copies it into
// a throw-away `<tmp>/scripts/` directory next to a fake `app/page.tsx` and a
// fake `.next/server/app/page_client-reference-manifest.js` in the exact format
// Next 16 writes (a `globalThis.__RSC_MANIFEST["/page"] = {...}` assignment whose
// `clientModules` keys are `[project]/<path> [ <module evaluation>]`). This pins
// the failure mode that matters: the barrel becoming a client reference again.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const scriptSource = join(here, 'verify-barrel-server-import.mjs');
const roots = [];

const SERVER_PAGE =
  "import { Container, Heading } from '@panux-ui/react';\nexport default function Page() { return null; }\n";

function manifestFor(moduleIds) {
  const clientModules = {};
  for (const id of moduleIds) {
    for (const key of [`${id} <module evaluation>`, id]) {
      clientModules[key] = { id: 1, name: '*', chunks: [], async: false };
    }
  }
  return (
    'globalThis.__RSC_MANIFEST = globalThis.__RSC_MANIFEST || {};\n' +
    `globalThis.__RSC_MANIFEST["/page"] = ${JSON.stringify({ moduleLoading: { prefix: '' }, clientModules })}\n`
  );
}

const NEXT_INTERNAL =
  '[project]/node_modules/.pnpm/next@16/node_modules/next/dist/esm/client/components/layout-router.js';
const THEME = '[project]/packages/react/dist/theme-provider.js';
const ANNOUNCE = '[project]/packages/react/dist/announce.js';
const FORM = '[project]/packages/react/dist/form.js';
const BARREL = '[project]/packages/react/dist/index.js';

/** Runs the script against a fixture; returns { status, output }. */
function run({ page = SERVER_PAGE, manifest, omitManifest = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'panux-verify-barrel-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'), { recursive: true });
  mkdirSync(join(root, 'app'), { recursive: true });
  mkdirSync(join(root, '.next', 'server', 'app'), { recursive: true });
  copyFileSync(scriptSource, join(root, 'scripts', 'verify-barrel-server-import.mjs'));
  writeFileSync(join(root, 'app', 'page.tsx'), page);
  if (!omitManifest) {
    writeFileSync(
      join(root, '.next', 'server', 'app', 'page_client-reference-manifest.js'),
      manifest,
    );
  }
  const result = spawnSync(
    process.execPath,
    [join(root, 'scripts', 'verify-barrel-server-import.mjs')],
    { encoding: 'utf8' },
  );
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe('verify-barrel-server-import.mjs', () => {
  it('passes when theme-provider and announce are the only @panux-ui/react client references', () => {
    const { status, output } = run({
      manifest: manifestFor([NEXT_INTERNAL, ANNOUNCE, THEME]),
    });
    assert.equal(status, 0, output);
    assert.match(output, /OK; .*dist\/announce\.js, dist\/theme-provider\.js/);
  });

  it('passes when form is also a client reference (the third client entry)', () => {
    const { status, output } = run({
      manifest: manifestFor([NEXT_INTERNAL, ANNOUNCE, FORM, THEME]),
    });
    assert.equal(status, 0, output);
    assert.match(output, /OK; .*dist\/announce\.js, dist\/form\.js, dist\/theme-provider\.js/);
  });

  it('passes when theme-provider is the only client reference', () => {
    const { status, output } = run({ manifest: manifestFor([NEXT_INTERNAL, THEME]) });
    assert.equal(status, 0, output);
    assert.match(output, /OK; .*dist\/theme-provider\.js/);
  });

  it('fails when the barrel is a client reference again (the R5 regression)', () => {
    const { status, output } = run({ manifest: manifestFor([NEXT_INTERNAL, BARREL, THEME]) });
    assert.equal(status, 1, output);
    assert.match(output, /the barrel dist\/index\.js is a client reference/);
  });

  it('fails when the barrel is the only client reference', () => {
    const { status, output } = run({ manifest: manifestFor([BARREL]) });
    assert.equal(status, 1, output);
    assert.match(output, /the barrel dist\/index\.js is a client reference/);
  });

  it('fails when no @panux-ui/react client reference is present (vacuous pass guard)', () => {
    const { status, output } = run({ manifest: manifestFor([NEXT_INTERNAL]) });
    assert.equal(status, 1, output);
    assert.match(output, /expected dist\/theme-provider\.js as a client reference/);
  });

  it('fails when any other @panux-ui/react entry becomes a client reference', () => {
    const { status, output } = run({
      manifest: manifestFor([THEME, '[project]/packages/react/dist/container.js']),
    });
    assert.equal(status, 1, output);
    assert.match(output, /unexpected @panux-ui\/react client references: dist\/container\.js/);
  });

  it('fails when the page fixture gains a directive or stops importing the barrel', () => {
    const manifest = manifestFor([THEME]);
    const withDirective = run({ page: `'use client';\n${SERVER_PAGE}`, manifest });
    assert.equal(withDirective.status, 1, withDirective.output);
    assert.match(withDirective.output, /directive-free Server Component/);
    const subpathOnly = run({
      page: "import { Text } from '@panux-ui/react/text';\nexport default function Page() { return null; }\n",
      manifest,
    });
    assert.equal(subpathOnly.status, 1, subpathOnly.output);
    assert.match(subpathOnly.output, /must import from the @panux-ui\/react barrel/);
  });

  it('fails when the manifest is missing or its format is unrecognised', () => {
    const missing = run({ omitManifest: true });
    assert.equal(missing.status, 1, missing.output);
    assert.match(missing.output, /does not exist; run `next build` first/);
    const garbled = run({ manifest: 'globalThis.something = 1;\n' });
    assert.equal(garbled.status, 1, garbled.output);
    assert.match(garbled.output, /could not find the "\/page" manifest object/);
    const noClientModules = run({
      manifest: 'globalThis.__RSC_MANIFEST["/page"] = {"moduleLoading":{}}\n',
    });
    assert.equal(noClientModules.status, 1, noClientModules.output);
    assert.match(noClientModules.output, /manifest has no clientModules object/);
  });
});
