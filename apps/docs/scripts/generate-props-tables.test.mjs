// Fixture-based tests for generate-props-tables.mjs's `resolveTypeString`
// fix (see the script's own header comment on `resolveTypeString`).
//
// Mirrors generate-demo-source.test.mjs's approach: generate-props-tables.mjs
// is a plain Node ESM script with hardcoded `resolve(__dirname, ...)` paths
// (repoRoot = three levels up from scripts/, reactPkgDir =
// repoRoot/packages/react, srcDir = reactPkgDir/src) and runs its parse as a
// top-level side effect, so it can't be `import`ed and driven with mocked
// fs. Each test spawns a *copy* of the real script inside a throwaway
// directory tree (<tmp>/apps/docs/scripts/generate-props-tables.mjs,
// <tmp>/packages/react/tsconfig.json, <tmp>/packages/react/src/<Name>/) so
// `__dirname`-relative resolution lands inside the fixture, never the real
// repo. The fixture root is created *inside* the real apps/docs directory
// (like generate-demo-source.test.mjs, unlike generate-docs-meta.test.mjs)
// because `react-docgen-typescript`/`typescript` need to resolve `react`/
// `@types/react` — Node's and TypeScript's module resolvers both walk up
// through ancestor node_modules directories, and nesting the fixture inside
// apps/docs/ lets that walk land on the real apps/docs/node_modules.
//
// This exists specifically to verify the union-type ("enum") rendering fix:
// before this fix, `prop.type.name` was rendered verbatim, which
// react-docgen-typescript collapses to the literal string "enum" for any
// union type — this test asserts the *expanded* union renders in the
// generated table, not the previous behavior. `apps/docs`'s `test` script
// still runs the real script against the real repo separately; that's the
// "does the repo currently pass" check. This file is the "does the fix
// actually do the right structural transform" check.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';

const realScriptPath = resolve(import.meta.dirname, 'generate-props-tables.mjs');
const realScriptSource = readFileSync(realScriptPath, 'utf8');
// apps/docs's own directory — see the header comment above for why the
// fixture root must live inside it rather than the OS temp dir.
const docsRoot = resolve(import.meta.dirname, '..');

const tmpRoots = [];

const tsconfigFixture = JSON.stringify(
  {
    compilerOptions: {
      target: 'ES2022',
      lib: ['ES2022', 'DOM', 'DOM.Iterable'],
      module: 'ESNext',
      moduleResolution: 'Bundler',
      jsx: 'react-jsx',
      strict: true,
      esModuleInterop: true,
      skipLibCheck: true,
      resolveJsonModule: true,
      noEmit: true,
    },
    include: ['src'],
  },
  null,
  2,
);

/**
 * Builds a fresh fixture tree:
 *   <tmp>/apps/docs/scripts/generate-props-tables.mjs   (copy of the real script)
 *   <tmp>/packages/react/tsconfig.json
 *   <tmp>/packages/react/src/<Name>/<Name>.tsx           (one per entry in `components`)
 *
 * `components` is `{ [Name]: fileContent }` — callers provide full,
 * ready-to-parse TSX component source per fixture component.
 */
function makeFixture(components) {
  const root = mkdtempSync(join(docsRoot, '.tmp-props-tables-'));
  tmpRoots.push(root);

  const scriptsDir = join(root, 'apps', 'docs', 'scripts');
  const reactPkgDir = join(root, 'packages', 'react');
  const srcDir = join(reactPkgDir, 'src');

  mkdirSync(scriptsDir, { recursive: true });
  mkdirSync(srcDir, { recursive: true });

  writeFileSync(join(scriptsDir, 'generate-props-tables.mjs'), realScriptSource);
  writeFileSync(join(reactPkgDir, 'tsconfig.json'), tsconfigFixture);

  for (const [name, content] of Object.entries(components)) {
    const componentDir = join(srcDir, name);
    mkdirSync(componentDir, { recursive: true });
    writeFileSync(join(componentDir, `${name}.tsx`), content);
  }

  return {
    root,
    scriptPath: join(scriptsDir, 'generate-props-tables.mjs'),
    outputPath: join(scriptsDir, '..', '.generated', 'props-tables.json'),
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

const widgetSource = [
  `import { forwardRef, type ComponentPropsWithoutRef } from 'react';`,
  ``,
  `export type WidgetProps = ComponentPropsWithoutRef<'div'> & {`,
  `  /** Size of the widget. */`,
  `  size?: 'sm' | 'md' | 'lg';`,
  `  /** Whether the widget is disabled. */`,
  `  disabled?: boolean;`,
  `};`,
  ``,
  `export const Widget = forwardRef<HTMLDivElement, WidgetProps>(function Widget({ size, disabled, ...props }, ref) {`,
  `  return <div ref={ref} {...props} />;`,
  `});`,
  ``,
].join('\n');

describe('generate-props-tables.mjs — union ("enum") type rendering', () => {
  it('expands a union-type prop to its literal values instead of the bare word "enum"', () => {
    const { scriptPath, outputPath } = makeFixture({ Widget: widgetSource });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`);

    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.ok(table.Widget, 'expected a "Widget" entry in the generated table');
    const sizeType = table.Widget.props.size.type;

    assert.notEqual(sizeType, 'enum', 'the type cell must never render the literal word "enum"');
    assert.match(sizeType, /sm/);
    assert.match(sizeType, /md/);
    assert.match(sizeType, /lg/);
    assert.match(sizeType, / \| /, 'expected the expanded union to be pipe-separated');
  });

  it('leaves a non-union prop type untouched', () => {
    const { scriptPath, outputPath } = makeFixture({ Widget: widgetSource });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`);

    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.equal(table.Widget.props.disabled.type, 'boolean');
  });
});

// Compound components (first case: Blockquote) export each part as its own
// named forwardRef component plus a namespace object. The table is keyed by
// displayName, so the generator must produce exactly one key per part and none
// for the namespace object, and must refuse two components with the same name.
const compoundSource = [
  `import { forwardRef, type ComponentPropsWithoutRef } from 'react';`,
  ``,
  `export type PartRootProps = ComponentPropsWithoutRef<'figure'> & {`,
  `  /** Visual style. */`,
  `  variant?: 'a' | 'b';`,
  `};`,
  `export type PartContentProps = ComponentPropsWithoutRef<'blockquote'> & {`,
  `  /** Render onto the child. */`,
  `  asChild?: boolean;`,
  `};`,
  `export type PartCaptionProps = ComponentPropsWithoutRef<'figcaption'> & {`,
  `  /** Render onto the child. */`,
  `  asChild?: boolean;`,
  `};`,
  ``,
  `export const PartRoot = forwardRef<HTMLElement, PartRootProps>(function PartRoot({ variant, ...props }, ref) {`,
  `  return <figure ref={ref} {...props} />;`,
  `});`,
  `export const PartContent = forwardRef<HTMLQuoteElement, PartContentProps>(function PartContent({ asChild, ...props }, ref) {`,
  `  return <blockquote ref={ref} {...props} />;`,
  `});`,
  `export const PartCaption = forwardRef<HTMLElement, PartCaptionProps>(function PartCaption({ asChild, ...props }, ref) {`,
  `  return <figcaption ref={ref} {...props} />;`,
  `});`,
  ``,
  `export const Part = { Root: PartRoot, Content: PartContent, Caption: PartCaption };`,
  ``,
].join('\n');

describe('generate-props-tables.mjs — compound components and duplicate names', () => {
  it('yields exactly one key per named part and none for the namespace object', () => {
    const { scriptPath, outputPath } = makeFixture({ Part: compoundSource });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`);

    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.deepEqual(Object.keys(table).sort(), ['PartCaption', 'PartContent', 'PartRoot']);
    assert.equal(table.Part, undefined, 'the namespace object must not get a table');
    assert.ok(table.PartRoot.props.variant, 'PartRoot keeps its own variant prop');
    assert.equal(table.PartContent.props.variant, undefined, 'a part table holds only its own props');
  });

  // Why Blockquote.tsx documents its namespace object with a line comment, not
  // a JSDoc block: docgen emits an (empty) entry for a JSDoc'd namespace object,
  // which would put a bogus "Blockquote" table next to the three part tables.
  it('emits a stray empty entry for a namespace object that carries a JSDoc block (so the namespace object must use a line comment)', () => {
    const documented = compoundSource.replace(
      'export const Part =',
      '/** The namespace. */\nexport const Part =',
    );
    const { scriptPath, outputPath } = makeFixture({ Part: documented });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`);

    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.deepEqual(Object.keys(table).sort(), ['Part', 'PartCaption', 'PartContent', 'PartRoot']);
    assert.deepEqual(table.Part.props, {});
  });

  it('exits non-zero when two components produce the same displayName, naming both files', () => {
    const twin = (name) =>
      widgetSource.replace(/Widget/g, 'Twin') + `\n// ${name}\n`;
    const { scriptPath } = makeFixture({ TwinA: twin('a'), TwinB: twin('b') });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'a duplicate displayName must fail the generator');
    assert.match(result.stderr, /"Twin"/);
    assert.match(result.stderr, /TwinA/);
    assert.match(result.stderr, /TwinB/);
  });

  it('does not write props-tables.json when it fails on a duplicate', () => {
    const twin = widgetSource.replace(/Widget/g, 'Twin');
    const { scriptPath, outputPath } = makeFixture({ TwinA: twin, TwinB: twin });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0);
    assert.throws(() => readFileSync(outputPath, 'utf8'));
  });
});
