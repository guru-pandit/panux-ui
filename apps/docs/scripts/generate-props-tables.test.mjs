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
