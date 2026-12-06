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
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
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
    assert.equal(
      result.status,
      0,
      `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`,
    );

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
    assert.equal(
      result.status,
      0,
      `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`,
    );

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
    assert.equal(
      result.status,
      0,
      `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`,
    );

    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.deepEqual(Object.keys(table).sort(), ['PartCaption', 'PartContent', 'PartRoot']);
    assert.equal(table.Part, undefined, 'the namespace object must not get a table');
    assert.ok(table.PartRoot.props.variant, 'PartRoot keeps its own variant prop');
    assert.equal(
      table.PartContent.props.variant,
      undefined,
      'a part table holds only its own props',
    );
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
    assert.equal(
      result.status,
      0,
      `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`,
    );

    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.deepEqual(Object.keys(table).sort(), ['Part', 'PartCaption', 'PartContent', 'PartRoot']);
    assert.deepEqual(table.Part.props, {});
  });

  it('exits non-zero when two components produce the same displayName, naming both files', () => {
    const twin = (name) => widgetSource.replace(/Widget/g, 'Twin') + `\n// ${name}\n`;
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

// R6 F5: default-value rule. The JSDoc `@default` tag wins (shown as written);
// with no tag the destructuring initializer is used and a string is quoted; a
// tag that disagrees with the initializer fails the run.
const defaultsSource = (tagForSize) =>
  [
    `import { forwardRef, type ComponentPropsWithoutRef } from 'react';`,
    ``,
    `export type DefaultsProps = ComponentPropsWithoutRef<'div'> & {`,
    `  /** Tag only. @default 'sm' */`,
    `  tone?: 'sm' | 'lg';`,
    `  /** Tag and initializer. ${tagForSize} */`,
    `  size?: 'sm' | 'md';`,
    `  /** Initializer only. */`,
    `  as?: 'div' | 'span';`,
    `  /** Numeric initializer only. */`,
    `  count?: number;`,
    `  /** Boolean initializer only. */`,
    `  open?: boolean;`,
    `  /** No default at all. */`,
    `  label?: string;`,
    `};`,
    ``,
    `export const Defaults = forwardRef<HTMLDivElement, DefaultsProps>(function Defaults({ tone, size = 'md', as = 'div', count = 3, open = false, label, ...props }, ref) {`,
    `  return <div ref={ref} {...props} />;`,
    `});`,
    ``,
  ].join('\n');

describe('generate-props-tables.mjs — default values (tag first, initializer fallback)', () => {
  it('shows a quoted string default for every source: the JSDoc tag as written, the initializer quoted', () => {
    const { scriptPath, outputPath } = makeFixture({ Defaults: defaultsSource("@default 'md'") });
    const result = run(scriptPath);
    assert.equal(
      result.status,
      0,
      `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`,
    );

    const props = JSON.parse(readFileSync(outputPath, 'utf8')).Defaults.props;
    assert.equal(props.tone.defaultValue, `'sm'`, 'tag-only string default');
    assert.equal(
      props.size.defaultValue,
      `'md'`,
      'tag and initializer agree: the tag text is shown',
    );
    assert.equal(props.as.defaultValue, `'div'`, 'initializer-only string default is quoted');
  });

  it('leaves numeric and boolean initializer defaults unquoted and reports null when there is no default', () => {
    const { scriptPath, outputPath } = makeFixture({ Defaults: defaultsSource("@default 'md'") });
    run(scriptPath);
    const props = JSON.parse(readFileSync(outputPath, 'utf8')).Defaults.props;
    assert.equal(props.count.defaultValue, '3');
    assert.equal(props.open.defaultValue, 'false');
    assert.equal(props.label.defaultValue, null);
  });

  it('prefers the tag over the initializer when they agree apart from quotes', () => {
    const { scriptPath, outputPath } = makeFixture({ Defaults: defaultsSource('@default "md"') });
    const result = run(scriptPath);
    assert.equal(
      result.status,
      0,
      `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`,
    );
    const props = JSON.parse(readFileSync(outputPath, 'utf8')).Defaults.props;
    assert.equal(props.size.defaultValue, '"md"');
  });

  it('exits non-zero, naming the prop, when the JSDoc @default disagrees with the initializer, and writes no file', () => {
    const { scriptPath, outputPath } = makeFixture({ Defaults: defaultsSource("@default 'lg'") });
    const result = run(scriptPath);
    assert.notEqual(result.status, 0, 'a drifted @default must fail the generator');
    assert.match(result.stderr, /Defaults\.size: @default 'lg' but the initializer is md/);
    assert.throws(() => readFileSync(outputPath, 'utf8'));
  });
});

// R6 review: the quoting rule for an initializer-only default is shape-based
// (react-docgen-typescript strips the quotes off a string initializer), so these
// pin what each initializer shape renders as. A prop whose string default needs
// to read exactly right should carry a JSDoc @default tag, which always wins.
const shapeSource = [
  `import { forwardRef, type ComponentPropsWithoutRef } from 'react';`,
  `const DEFAULT_SIZE = 'md';`,
  `export type ShapeProps = ComponentPropsWithoutRef<'div'> & {`,
  `  ident?: string; spaced?: string; empty?: string; neg?: number; arr?: string[];`,
  `  fn?: () => void; und?: string; nul?: string | null; hy?: string;`,
  `  /** Tagged. @default 'Close dialog' */`,
  `  tagged?: string;`,
  `};`,
  `export const Shape = forwardRef<HTMLDivElement, ShapeProps>(function Shape({ ident = DEFAULT_SIZE, spaced = 'Close dialog', empty = '', neg = -1, arr = [], fn = () => {}, und = undefined, nul = null, hy = 'a-b', tagged = 'Close dialog', ...props }, ref) {`,
  `  return <div ref={ref} {...props} />;`,
  `});`,
  ``,
].join('\n');

describe('generate-props-tables.mjs — initializer shapes (quoting heuristic)', () => {
  const props = () => {
    const { scriptPath, outputPath } = makeFixture({ Shape: shapeSource });
    const result = run(scriptPath);
    assert.equal(
      result.status,
      0,
      `expected exit 0, got ${result.status}\nstderr: ${result.stderr}`,
    );
    return JSON.parse(readFileSync(outputPath, 'utf8')).Shape.props;
  };

  it('quotes a string reached through a constant identifier and a hyphenated string, keeps an empty string as two quotes', () => {
    const p = props();
    assert.equal(p.ident.defaultValue, `'md'`);
    assert.equal(p.hy.defaultValue, `'a-b'`);
    assert.equal(p.empty.defaultValue, `''`);
  });

  it('leaves negative numbers, null, undefined, arrays and arrow functions unquoted', () => {
    const p = props();
    assert.equal(p.neg.defaultValue, '-1');
    assert.equal(p.nul.defaultValue, 'null');
    assert.equal(p.und.defaultValue, 'undefined');
    assert.equal(p.arr.defaultValue, '[]');
    assert.equal(p.fn.defaultValue, '() => {}');
  });

  // Known limitation, pinned so a fix is a conscious change: a string initializer
  // containing whitespace is indistinguishable from an expression once docgen has
  // stripped its quotes, so it renders unquoted. The @default tag is the escape hatch.
  it('renders a whitespace-containing string initializer unquoted (known limitation) while the same value via @default keeps its quotes', () => {
    const p = props();
    assert.equal(p.spaced.defaultValue, 'Close dialog');
    assert.equal(p.tagged.defaultValue, `'Close dialog'`);
  });
});

describe('generate-props-tables.mjs — extendsDomProps is derived per component', () => {
  const noDomSource = [
    `/** A component that declares only its own props and spreads nothing. */`,
    `export interface BareProps {`,
    `  /** The label. */`,
    `  label?: string;`,
    `}`,
    `export function Bare({ label }: BareProps) {`,
    `  return <script data-label={label} />;`,
    `}`,
    ``,
  ].join('\n');

  it('is true for a component that inherits DOM props and false for one that does not', () => {
    const { scriptPath, outputPath } = makeFixture({ Widget: widgetSource, Bare: noDomSource });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.equal(table.Widget.extendsDomProps, true);
    assert.equal(table.Bare.extendsDomProps, false);
  });
});

describe('generate-props-tables.mjs — component-level spec tags', () => {
  const taggedSource = [
    `import { forwardRef, type ComponentPropsWithoutRef } from 'react';`,
    ``,
    `export type TaggedProps = ComponentPropsWithoutRef<'div'> & {`,
    `  /** A prop. */`,
    `  size?: 'sm' | 'md';`,
    `};`,
    ``,
    `/**`,
    ` * A tagged component, described in prose.`,
    ` *`,
    ` * @dataAttribute data-a Present when a.`,
    ` * @dataAttribute data-b x|y The b state.`,
    ` * @keyboard Enter => Activates.`,
    ` * @see somewhere`,
    ` */`,
    `export const Tagged = forwardRef<HTMLDivElement, TaggedProps>(function Tagged({ size, ...props }, ref) {`,
    `  return <div ref={ref} data-a="" {...props} />;`,
    `});`,
    ``,
  ].join('\n');

  it('carries @dataAttribute and @keyboard through verbatim, one per line, and keeps them out of the description', () => {
    const { scriptPath, outputPath } = makeFixture({ Tagged: taggedSource, Widget: widgetSource });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.deepEqual(table.Tagged.tags, {
      dataAttribute: 'data-a Present when a.\ndata-b x|y The b state.',
      keyboard: 'Enter => Activates.',
    });
    assert.equal(table.Tagged.description, 'A tagged component, described in prose.');
    assert.deepEqual(table.Widget.tags, {});
    assert.ok(!('see' in table.Tagged.tags), 'other tags are not carried');
  });

  const composingSource = [
    `import { forwardRef, type ComponentPropsWithoutRef } from 'react';`,
    ``,
    `export type ComposerProps = ComponentPropsWithoutRef<'button'> & {`,
    `  /** A prop. */`,
    `  size?: 'sm' | 'md';`,
    `};`,
    ``,
    `/**`,
    ` * A component that renders another one, described in prose.`,
    ` *`,
    ` * @composes button`,
    ` * @composes icon-button`,
    ` * @keyboard Enter => Activates.`,
    ` */`,
    `export const Composer = forwardRef<HTMLButtonElement, ComposerProps>(function Composer({ size, ...props }, ref) {`,
    `  return <button ref={ref} {...props} />;`,
    `});`,
    ``,
  ].join('\n');

  it('carries @composes through one slug per line and keeps it out of the description', () => {
    const { scriptPath, outputPath } = makeFixture({ Composer: composingSource });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.deepEqual(table.Composer.tags, {
      keyboard: 'Enter => Activates.',
      composes: 'button\nicon-button',
    });
    assert.equal(
      table.Composer.description,
      'A component that renders another one, described in prose.',
    );
    assert.doesNotMatch(table.Composer.description, /@composes/);
  });
});

describe('generate-props-tables.mjs — spec tags on awkward input (M1c test review)', () => {
  const body = [
    `import { forwardRef, type ComponentPropsWithoutRef } from 'react';`,
    `export type EdgeProps = ComponentPropsWithoutRef<'div'> & {`,
    `  /** A prop. */`,
    `  size?: 'sm' | 'md';`,
    `};`,
    `/**`,
    ` * An edge component.`,
    ` *`,
    ` * @dataAttribute data-a Present when a.   `,
    ` * @dataAttribute data-b x|y Zeigt “Text” an, über été.`,
    ` * @keyboard Enter => Activates.`,
    ` */`,
    `export const Edge = forwardRef<HTMLDivElement, EdgeProps>(function Edge({ size, ...props }, ref) {`,
    `  return <div ref={ref} data-a="" data-b="x" {...props} />;`,
    `});`,
    ``,
  ];

  for (const [name, eol] of [
    ['LF', '\n'],
    ['CRLF', '\r\n'],
  ]) {
    it(`reads tags from a ${name} source with trailing spaces and Unicode, one clean line per tag`, () => {
      const { scriptPath, outputPath } = makeFixture({ Edge: body.join(eol) });
      const result = run(scriptPath);
      assert.equal(result.status, 0, `stderr: ${result.stderr}`);
      const table = JSON.parse(readFileSync(outputPath, 'utf8'));
      // Whatever whitespace the generator carries through, the spec's own
      // splitter must turn it into exactly these trimmed lines.
      const lines = table.Edge.tags.dataAttribute.split('\n').map((line) => line.trim());
      assert.deepEqual(lines, ['data-a Present when a.', 'data-b x|y Zeigt “Text” an, über été.']);
      assert.equal(table.Edge.tags.keyboard.trim(), 'Enter => Activates.');
      assert.equal(table.Edge.description.trim(), 'An edge component.');
    });
  }

  it('keeps a wrapped tag detectable: the continuation line is a separate line the grammar rejects', () => {
    const wrapped = body
      .join('\n')
      .replace(
        ' * @dataAttribute data-a Present when a.   ',
        ' * @dataAttribute data-a Present when a and the\n * continuation of that sentence.',
      );
    const { scriptPath, outputPath } = makeFixture({ Edge: wrapped });
    const result = run(scriptPath);
    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const lines = JSON.parse(readFileSync(outputPath, 'utf8')).Edge.tags.dataAttribute.split('\n');
    assert.ok(
      lines.some((line) => line.trim().startsWith('continuation of that sentence')),
      `expected the continuation as its own line, got ${JSON.stringify(lines)}`,
    );
  });
});

describe('generate-props-tables.mjs — the non-component Validation dir (SV-1)', () => {
  const validationSource = [
    `export { schemaValidator } from './impl';`,
    `export type { SchemaValidatorOptions } from './impl';`,
    ``,
  ].join('\n');

  it('produces no props table for src/Validation (re-exported functions and types, not a component)', () => {
    const { scriptPath, outputPath, root } = makeFixture({ Widget: widgetSource });
    const dir = join(root, 'packages', 'react', 'src', 'Validation');
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'impl.ts'),
      `export function schemaValidator(schema: unknown): string { return String(schema); }\nexport interface SchemaValidatorOptions { /** A message. */ message?: string }\n`,
    );
    writeFileSync(join(dir, 'Validation.tsx'), validationSource);
    const result = run(scriptPath);
    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.deepEqual(Object.keys(table), ['Widget']);
  });
});

describe('generate-props-tables.mjs — the non-component styles dir (F2-3)', () => {
  it('produces no props table for src/styles, whose exported const objects are not components', () => {
    const { scriptPath, outputPath, root } = makeFixture({ Widget: widgetSource });
    const dir = join(root, 'packages', 'react', 'src', 'styles');
    mkdirSync(dir, { recursive: true });
    // The real file that broke the gate: docgen read its exported glyph const and its keys as components.
    writeFileSync(
      join(dir, 'toggleGlyphs.tsx'),
      readFileSync(
        resolve(
          import.meta.dirname,
          '..',
          '..',
          '..',
          'packages',
          'react',
          'src',
          'styles',
          'toggleGlyphs.tsx',
        ),
        'utf8',
      ),
    );
    const result = run(scriptPath);
    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const table = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.deepEqual(Object.keys(table), ['Widget']);
  });
});

describe('generate-props-tables.mjs — the NON_COMPONENT_DIRS allowlist has no stale entry', () => {
  it('every listed directory exists in the real packages/react/src (a mistyped or removed name is caught)', () => {
    const match = /const NON_COMPONENT_DIRS = new Set\(\[([^\]]*)\]\)/.exec(realScriptSource);
    assert.ok(match, 'the NON_COMPONENT_DIRS set literal was not found in the script');
    const names = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.ok(names.length > 0, 'the allowlist parsed to nothing');
    const realSrc = resolve(import.meta.dirname, '..', '..', '..', 'packages', 'react', 'src');
    for (const name of names) {
      assert.ok(
        existsSync(join(realSrc, name)),
        `NON_COMPONENT_DIRS lists "${name}" but packages/react/src/${name} does not exist`,
      );
    }
  });
});
