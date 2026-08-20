// Fixture-based failure-mode tests for generate-demo-source.mjs.
//
// Mirrors generate-docs-meta.test.mjs's approach: generate-demo-source.mjs
// is a plain Node ESM script with hardcoded `resolve(__dirname, ...)` paths
// (docsRoot = one level up from scripts/, componentsDir = docsRoot/app/
// components, outDir = docsRoot/.generated) and calls `process.exit(1)` on
// any drift as a top-level side effect, so it can't be `import`ed and driven
// with mocked fs. Each test spawns a *copy* of the real script inside a
// throwaway directory tree (<tmp>/scripts/generate-demo-source.mjs,
// <tmp>/app/components/<Name>Demos.tsx) so `__dirname`-relative resolution
// lands inside the fixture, never the real repo. Unlike
// generate-docs-meta.mjs, this script only reaches one level above its own
// scripts/ directory (never up to the monorepo root), so the fixture tree
// is flatter than that test's.
//
// This exists specifically to verify the extractor's fail-closed guards
// (see the script's own header comment) actually fire, and that verbatim
// extraction produces the exact expected source for both the single-child
// and multi-child (fragment-wrapped) cases — not just that it exits 0
// against the current, already-correct ComponentDemos.tsx. `apps/docs`'s
// `test` script still runs the real script against the real repo
// separately; that's the "does the repo currently pass" check. This file is
// the "does the extractor actually do the right structural transform, and
// actually catch drift" check.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';

// Resolve the real script relative to *this* test file (not __dirname
// tricks) so `node --test` can be invoked from any cwd.
const realScriptPath = resolve(import.meta.dirname, 'generate-demo-source.mjs');
const realScriptSource = readFileSync(realScriptPath, 'utf8');
// apps/docs's own directory — the fixture root is created *inside* it
// (rather than the OS temp dir, unlike generate-docs-meta.test.mjs's
// fixtures) because this script, unlike that one, imports an external
// package (`typescript`). Node's ESM resolver walks up from the importing
// file's own location through ancestor node_modules directories — it
// doesn't consult the OS temp dir's (nonexistent) node_modules, but it does
// find apps/docs/node_modules/typescript once the fixture lives under
// apps/docs/. Always cleaned up in `after()` below; also covered by a
// `.tmp-*` .gitignore entry as a backstop against a hard crash mid-test.
const docsRoot = resolve(import.meta.dirname, '..');

const tmpRoots = [];

/**
 * Builds a fresh fixture tree:
 *   <tmp>/scripts/generate-demo-source.mjs   (copy of the real script)
 *   <tmp>/app/components/<fileName>          (one per entry in `files`)
 *
 * `files` is `{ [fileName]: fileContent }` — callers provide full,
 * ready-to-parse TSX source per demo file.
 */
function makeFixture(files) {
  const root = mkdtempSync(join(docsRoot, '.tmp-demo-source-'));
  tmpRoots.push(root);

  const scriptsDir = join(root, 'scripts');
  const componentsDir = join(root, 'app', 'components');
  mkdirSync(scriptsDir, { recursive: true });
  mkdirSync(componentsDir, { recursive: true });

  writeFileSync(join(scriptsDir, 'generate-demo-source.mjs'), realScriptSource);
  for (const [fileName, content] of Object.entries(files)) {
    writeFileSync(join(componentsDir, fileName), content);
  }

  return {
    root,
    scriptPath: join(scriptsDir, 'generate-demo-source.mjs'),
    generatedDir: join(root, '.generated'),
  };
}

function run(scriptPath) {
  return spawnSync(process.execPath, [scriptPath], { encoding: 'utf8' });
}

after(() => {
  for (const root of tmpRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('generate-demo-source.mjs — baseline extraction', () => {
  it('extracts a single-child <Example> body verbatim, substituting the child directly', () => {
    const { scriptPath, generatedDir } = makeFixture({
      'WidgetDemos.tsx': [
        `'use client';`,
        `import { Example } from '../Example';`,
        ``,
        `export function WidgetUsageExample() {`,
        `  return (`,
        `    <Example>`,
        `      <div>Single child</div>`,
        `    </Example>`,
        `  );`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.equal(result.status, 0, `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`);

    const demoSource = JSON.parse(readFileSync(join(generatedDir, 'demo-source.json'), 'utf8'));
    assert.equal(
      demoSource.WidgetUsageExample,
      'export function WidgetUsageExample() {\n  return (\n    <div>Single child</div>\n  );\n}',
    );

    const demoComponents = readFileSync(join(generatedDir, 'demo-components.tsx'), 'utf8');
    assert.match(demoComponents, /^\/\/ AUTO-GENERATED/);
    assert.doesNotMatch(demoComponents, /^['"]use client['"]/m);
    assert.match(demoComponents, /import demoSource from '\.\/demo-source\.json';/);
    assert.match(demoComponents, /WidgetUsageExample as WidgetUsageExampleDemo/);
    assert.match(demoComponents, /source=\{demoSource\.WidgetUsageExample\}/);
    assert.match(demoComponents, /export const demoComponents = \{\n {2}WidgetUsageExample,\n\};/);
  });

  it('wraps more than one meaningful child in a <>…</> fragment, preserving relative indentation', () => {
    const { scriptPath, generatedDir } = makeFixture({
      'WidgetDemos.tsx': [
        `'use client';`,
        `import { Example } from '../Example';`,
        ``,
        `export function WidgetMultiExample() {`,
        `  return (`,
        `    <Example>`,
        `      <div>First</div>`,
        `      <div>Second</div>`,
        `    </Example>`,
        `  );`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.equal(result.status, 0, `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`);

    const demoSource = JSON.parse(readFileSync(join(generatedDir, 'demo-source.json'), 'utf8'));
    assert.equal(
      demoSource.WidgetMultiExample,
      'export function WidgetMultiExample() {\n  return (\n    <>\n      <div>First</div>\n      <div>Second</div>\n    </>\n  );\n}',
    );
  });

  it('extracts every demo export in a file, not just the first', () => {
    const { scriptPath, generatedDir } = makeFixture({
      'WidgetDemos.tsx': [
        `import { Example } from '../Example';`,
        `export function OneExample() {`,
        `  return <Example><div>1</div></Example>;`,
        `}`,
        `export function TwoExample() {`,
        `  return <Example><div>2</div></Example>;`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.equal(result.status, 0, `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`);
    const demoSource = JSON.parse(readFileSync(join(generatedDir, 'demo-source.json'), 'utf8'));
    assert.deepEqual(Object.keys(demoSource).sort(), ['OneExample', 'TwoExample']);
  });
});

describe('generate-demo-source.mjs — failure mode: zero <Example> elements', () => {
  it('exits non-zero and reports the offending export, writing nothing', () => {
    const { scriptPath, generatedDir } = makeFixture({
      'WidgetDemos.tsx': [
        `export function WidgetUsageExample() {`,
        `  return <div>no Example here</div>;`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /WidgetUsageExample\(\) contains zero <Example> elements/);
    assert.throws(() => readFileSync(join(generatedDir, 'demo-source.json')), 'must not write on failure');
  });
});

describe('generate-demo-source.mjs — failure mode: more than one <Example> element', () => {
  it('exits non-zero and reports the count', () => {
    const { scriptPath } = makeFixture({
      'WidgetDemos.tsx': [
        `import { Example } from '../Example';`,
        `export function WidgetUsageExample() {`,
        `  return (`,
        `    <div>`,
        `      <Example><div>a</div></Example>`,
        `      <Example><div>b</div></Example>`,
        `    </div>`,
        `  );`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /WidgetUsageExample\(\) contains 2 <Example> elements/);
  });
});

describe('generate-demo-source.mjs — failure mode: <Example> still has a "code" attribute', () => {
  it('exits non-zero and reports it, even though the element is otherwise well-formed', () => {
    const { scriptPath } = makeFixture({
      'WidgetDemos.tsx': [
        `import { Example } from '../Example';`,
        `export function WidgetUsageExample() {`,
        `  return (`,
        `    <Example code="hand-typed">`,
        `      <div>a</div>`,
        `    </Example>`,
        `  );`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /still has a "code" attribute/);
  });
});

describe('generate-demo-source.mjs — failure mode: <Example> outside an exported *Example function', () => {
  it('exits non-zero when <Example> is used inside a non-"*Example"-named function', () => {
    const { scriptPath } = makeFixture({
      'WidgetDemos.tsx': [
        `import { Example } from '../Example';`,
        `function Helper() {`,
        `  return <Example><div>a</div></Example>;`,
        `}`,
        `export function WidgetUsageExample() {`,
        `  return <Helper />;`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /<Example> element used outside any exported function/);
  });

  it('exits non-zero for a module-scope <Example> with no enclosing function at all', () => {
    const { scriptPath } = makeFixture({
      'WidgetDemos.tsx': [
        `import { Example } from '../Example';`,
        `export const stray = <Example><div>a</div></Example>;`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /<Example> element used outside any exported function/);
  });
});

describe('generate-demo-source.mjs — failure mode: duplicate demo export name', () => {
  it('exits non-zero and reports both files, without a spurious secondary "outside" error', () => {
    const { scriptPath } = makeFixture({
      'WidgetDemos.tsx': [
        `import { Example } from '../Example';`,
        `export function SharedNameExample() {`,
        `  return <Example><div>a</div></Example>;`,
        `}`,
        ``,
      ].join('\n'),
      'GadgetDemos.tsx': [
        `import { Example } from '../Example';`,
        `export function SharedNameExample() {`,
        `  return <Example><div>b</div></Example>;`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /duplicate demo export "SharedNameExample"/);
    assert.doesNotMatch(result.stderr, /outside any exported function/);
  });
});

describe('generate-demo-source.mjs — multiple simultaneous errors', () => {
  it('reports every error, not just the first one found', () => {
    const { scriptPath } = makeFixture({
      'WidgetDemos.tsx': [
        `import { Example } from '../Example';`,
        `export function NoExampleExample() {`,
        `  return <div>none</div>;`,
        `}`,
        `export function CodePropExample() {`,
        `  return <Example code="x"><div>a</div></Example>;`,
        `}`,
        ``,
      ].join('\n'),
    });

    const result = run(scriptPath);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /NoExampleExample\(\) contains zero <Example> elements/);
    assert.match(result.stderr, /still has a "code" attribute/);
  });
});

describe('generate-demo-source.mjs — no demo files found', () => {
  it('exits non-zero rather than silently emitting empty artifacts', () => {
    const { scriptPath } = makeFixture({});
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'expected a non-zero exit code');
    assert.match(result.stderr, /no \*Demos\.tsx files found/);
  });
});
