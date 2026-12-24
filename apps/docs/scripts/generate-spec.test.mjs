// Tests for generate-spec.mjs / spec-schema.mjs (FD0 M1.10).
//
// Two kinds of case. Fixture cases build a throw-away repo tree (props-tables.json,
// registry, MDX, package.json, built CSS, component sources, eslint plugin rules)
// and call `buildSpec` directly: the generator is a module with a main-guard, so
// no child process is needed except for the one CLI exit-code case. Real-repo
// cases run `buildSpec` against the actual tree (`pnpm test` runs
// generate-props-tables.mjs and generate-spec.mjs first, and the build runs
// before the docs tests under turbo) and so double as the drift guards: the
// data-attribute two-way guard against the real component sources, the lint rule
// guard, and the MDX Data Attributes tables against the JSDoc tags.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { z } from 'zod';
import {
  EXTRA_COMPONENTS,
  SUBLINE,
  TAGLINE,
  VALIDATION_ADAPTER_CONVENTION,
  buildLlmsTxt,
  buildSpec,
  cssVariableOwner,
  escapeLinkText,
  loadPluginRules,
  mapLintRules,
  parseCssVariables,
  cssVariableDefaults,
  readOnlyCssVariables,
  writableReadHookNames,
  documentedCssVariable,
  resolveComposes,
  resolveElement,
  scanSourceFile,
  writeSpecFiles,
} from './generate-spec.mjs';
import {
  buildCoreEmission,
  coreAttributesRendered,
  loadCoreEmission,
  renderedCoreExports,
} from './lib/core-emission.mjs';
import { parseFrontmatter } from './lib/frontmatter.mjs';
import { SITE_URL } from './lib/site.mjs';
import { axisDefaultsOf, expectedDefault } from './verify-spec.mjs';
import { DOCS_PAGE_PATTERN, SLUG_PATTERN, isSlug, kebabCase } from './lib/slug.mjs';
import {
  SCHEMA_URL,
  buildJsonSchema,
  composesCycles,
  parseComposesLine,
  parseDataAttributeLine,
  parseKeyboardLine,
  servedSpecSchema,
  specSchema,
  splitTagLines,
  validateSpec,
} from './spec-schema.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(here, '..');
const repoRoot = resolve(docsRoot, '..', '..');
const roots = [];
after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// Fixture builder
// ---------------------------------------------------------------------------

const PANEL_SOURCE = `export const Panel = forwardRef(function Panel({ asChild, as: As = 'section', ...props }, ref) {
  const Comp = asChild ? Slot : As;
  return <Comp ref={ref} data-open="" {...props} />;
});
`;

const defaultTable = (tags = {}) => ({
  props: {
    size: { type: '"sm" | "md"', required: false, defaultValue: "'md'", description: 'The size.' },
    open: { type: 'boolean', required: true, defaultValue: null, description: null },
  },
  description: 'A panel.',
  tags,
  extendsDomProps: true,
});

/**
 * options: components (registry entries), tables (props-tables.json), sources
 * ({ 'Panel/Panel.tsx': text }), css ({ panel: text }), exportsMap, dist (false
 * to omit), rules ({ 'panel-parts': ['panel'] }: rule name -> meta.docs.components,
 * written into a built plugin at packages/eslint-plugin/dist/index.cjs), pluginBuilt
 * (false leaves the plugin unbuilt), coreSources ({ 'Field/Field.tsx': text }, written
 * under packages/core/src; absent means no core directory at all).
 */
function makeFixture(options = {}) {
  const root = mkdtempSync(join(tmpdir(), 'panux-spec-'));
  roots.push(root);
  const docs = join(root, 'apps', 'docs');
  const react = join(root, 'packages', 'react');
  const plugin = join(root, 'packages', 'eslint-plugin', 'dist');
  const components = options.components ?? [
    { slug: 'panel', name: 'Panel', category: 'Layout', description: 'A panel.' },
  ];
  mkdirSync(join(docs, '.generated'), { recursive: true });
  mkdirSync(join(docs, 'lib'), { recursive: true });
  mkdirSync(join(docs, 'content', 'docs', 'components'), { recursive: true });
  writeFileSync(
    join(docs, '.generated', 'props-tables.json'),
    JSON.stringify(
      options.tables ?? {
        Panel: defaultTable({ dataAttribute: 'data-open Present when the panel is open.' }),
      },
    ),
  );
  writeFileSync(join(docs, 'lib', 'component-registry.json'), JSON.stringify(components));
  for (const c of components) {
    writeFileSync(
      join(docs, 'content', 'docs', 'components', `${c.slug}.mdx`),
      `---\ntitle: ${c.name}\ndescription: ${c.description}\n${c.status ? `status: ${c.status}\n` : ''}---\n`,
    );
  }
  mkdirSync(join(react, 'src'), { recursive: true });
  const exportsMap =
    options.exportsMap ?? Object.fromEntries(components.map((c) => [`./${c.slug}`, {}]));
  writeFileSync(
    join(react, 'package.json'),
    JSON.stringify({ name: '@panux-ui/react', version: '1.2.3', exports: exportsMap }),
  );
  for (const [file, text] of Object.entries(
    options.sources ?? { 'Panel/Panel.tsx': PANEL_SOURCE },
  )) {
    mkdirSync(dirname(join(react, 'src', file)), { recursive: true });
    writeFileSync(join(react, 'src', file), text);
  }
  for (const [file, text] of Object.entries(options.coreSources ?? {})) {
    mkdirSync(dirname(join(root, 'packages', 'core', 'src', file)), { recursive: true });
    writeFileSync(join(root, 'packages', 'core', 'src', file), text);
  }
  if (options.dist !== false) {
    mkdirSync(join(react, 'dist'), { recursive: true });
    writeFileSync(join(react, 'dist', 'index.css'), '');
    for (const [slug, text] of Object.entries(options.css ?? {}))
      writeFileSync(join(react, 'dist', `${slug}.css`), text);
  }
  if (options.pluginBuilt !== false) {
    mkdirSync(plugin, { recursive: true });
    const rules = Object.fromEntries(
      Object.entries(options.rules ?? {}).map(([name, components]) => [
        name,
        { meta: { docs: { components } } },
      ]),
    );
    // Same shape as the real tsup CJS output: a default export plus a named `rules`.
    writeFileSync(
      join(plugin, 'index.cjs'),
      `const rules = ${JSON.stringify(rules)};\nmodule.exports = { default: { rules }, rules };\n`,
    );
  }
  return { root, docsRoot: docs, repoRoot: root };
}

const build = (fixture, extras = []) =>
  buildSpec({ docsRoot: fixture.docsRoot, repoRoot: fixture.repoRoot, extras });

// ---------------------------------------------------------------------------
// Tag grammar
// ---------------------------------------------------------------------------

describe('JSDoc tag grammar', () => {
  it('parses a presence attribute with a description', () => {
    assert.deepEqual(parseDataAttributeLine('X', 'data-truncate Present when truncated.'), {
      name: 'data-truncate',
      description: 'Present when truncated.',
    });
  });

  it('parses a value list followed by a description', () => {
    assert.deepEqual(
      parseDataAttributeLine('X', 'data-density compact|comfortable|spacious The density.'),
      {
        name: 'data-density',
        values: ['compact', 'comfortable', 'spacious'],
        description: 'The density.',
      },
    );
  });

  it('keeps a description that merely contains a pipe later in the text', () => {
    assert.deepEqual(parseDataAttributeLine('X', 'data-a Either a | b.'), {
      name: 'data-a',
      description: 'Either a | b.',
    });
  });

  for (const [title, line] of [
    ['no description', 'data-a'],
    ['not a data attribute', 'aria-a Something.'],
    ['an uppercase name', 'data-Foo Something.'],
    ['the reserved internal namespace', 'data-panux-x Something.'],
    ['a single-value list is not a list', 'data-a|b'],
    ['a value list with no description', 'data-a x|y'],
    ['an invalid value in the list', 'data-a x|Y Desc.'],
    ['a duplicate value', 'data-a x|x Desc.'],
    ['an empty value in the list', 'data-a x| Desc.'],
  ]) {
    it(`rejects @dataAttribute with ${title}`, () => {
      assert.throws(() => parseDataAttributeLine('X', line), /malformed JSDoc tag/);
    });
  }

  it('parses a keyboard tag and splits on the first arrow', () => {
    assert.deepEqual(parseKeyboardLine('X', 'Shift+Tab => Moves focus back.'), {
      keys: 'Shift+Tab',
      action: 'Moves focus back.',
    });
    assert.deepEqual(parseKeyboardLine('X', 'Enter => Opens => then closes'), {
      keys: 'Enter',
      action: 'Opens => then closes',
    });
  });

  for (const line of ['Enter', 'Enter =>', ' => Opens', 'Enter=>Opens']) {
    it(`rejects @keyboard "${line}"`, () => {
      assert.throws(() => parseKeyboardLine('X', line), /malformed JSDoc tag/);
    });
  }

  for (const keys of [
    'Escape',
    'Enter',
    'Space',
    'ArrowDown',
    'Shift+Tab',
    'Control+K',
    'Control+Alt+Shift+Meta+Home',
    'Alt+ArrowDown',
    'F1',
    '1',
    'Control+Plus',
  ]) {
    it(`accepts the normalised key string "${keys}"`, () => {
      assert.equal(parseKeyboardLine('X', `${keys} => Does it.`).keys, keys);
    });
  }

  for (const [keys, hint] of [
    ['Shift + Tab', /spaces/],
    ['Shift +Tab', /spaces/],
    ['shift+tab', /not a canonical key name/],
    ['esc', /not a canonical key name/],
    ['Esc', /write "Escape"/],
    ['Return', /write "Enter"/],
    ['Spacebar', /write "Space"/],
    ['Ctrl+K', /write "Control"/],
    ['Cmd+K', /write "Meta"/],
    ['Option+Tab', /write "Alt"/],
    ['Tab+Shift', /ends in a modifier/],
    ['Shift+Control+K', /in the order Control\+Alt\+Shift\+Meta/],
    ['Shift+Shift+K', /in the order Control\+Alt\+Shift\+Meta/],
    ['Tab+Enter', /not a modifier/],
    ['Shift++', /not a canonical key name/],
    ['Enter or Space', /spaces/],
    ['⌘+K', /not a canonical key name/],
  ]) {
    it(`rejects the key string "${keys}" with the canonical spelling in the message`, () => {
      assert.throws(
        () => parseKeyboardLine('X', `${keys} => Does it.`),
        (error) => {
          assert.match(error.message, /malformed JSDoc tag/);
          assert.match(error.message, hint);
          return true;
        },
      );
    });
  }

  it('the schema rejects a key string outside the grammar too (a spec edited by hand)', () => {
    const tables = {
      Panel: defaultTable({ dataAttribute: 'data-open Open.', keyboard: 'Escape => Closes.' }),
    };
    const { spec } = build(makeFixture({ tables }));
    const copy = JSON.parse(JSON.stringify(spec));
    copy.components[0].keyboard[0].keys = 'Shift + Tab';
    assert.throws(() => validateSpec(copy), /keyboard\.0\.keys/);
  });

  it('rejects a blank line inside a tag block and returns [] for no tag', () => {
    assert.throws(() => splitTagLines('X', 'keyboard', 'Enter => A\n'), /malformed JSDoc tag/);
    assert.deepEqual(splitTagLines('X', 'keyboard', undefined), []);
  });
});

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

describe('parseCssVariables', () => {
  it('returns declarations only, first value per name, ignoring var() reads and comments', () => {
    const css = `/* --panux-fake: nope */
.a { --panux-x-size: var(--panux-font-size-md); color: var(--panux-x-color); --panux-x-color:  red ; }
.b { --panux-x-size: 4px; --panux-x-gap:0 }
@media (min-width:1px){ .c{--panux-x-extra:1px} }`;
    assert.deepEqual(
      [...parseCssVariables(css)],
      [
        ['--panux-x-size', 'var(--panux-font-size-md)'],
        ['--panux-x-color', 'red'],
        ['--panux-x-gap', '0'],
        ['--panux-x-extra', '1px'],
      ],
    );
  });

  it('keeps a value whole when a semicolon is inside url(...) or a quoted string', () => {
    const css = `.a{--panux-x-img:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'/>");--panux-x-next:1px}
.b{--panux-x-raw:url(data:image/png;base64,AAAA) no-repeat;--panux-x-str:"a;b}c";--panux-x-last:2px}`;
    assert.deepEqual(
      [...parseCssVariables(css)],
      [
        [
          '--panux-x-img',
          `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'/>")`,
        ],
        ['--panux-x-next', '1px'],
        ['--panux-x-raw', 'url(data:image/png;base64,AAAA) no-repeat'],
        ['--panux-x-str', '"a;b}c"'],
        ['--panux-x-last', '2px'],
      ],
    );
  });

  it('does not collapse whitespace inside a quoted string', () => {
    assert.deepEqual(
      [...parseCssVariables('.a{--panux-x-s:  "a   b"  }')],
      [['--panux-x-s', '"a   b"']],
    );
  });
});

describe('resolveElement', () => {
  it('reads the as default, the asChild fallback tag and the first JSX tag, in that order', () => {
    assert.equal(resolveElement(`({ as: As = 'span' }) => <Comp />`), 'span');
    assert.equal(resolveElement(`const Comp = asChild ? Slot : 'figure';`), 'figure');
    assert.equal(resolveElement(`return <script nonce={n} />;`), 'script');
    assert.equal(resolveElement(`const Comp = asChild ? Slot : Tag;`), null);
  });

  it('ignores a tag named only in a comment', () => {
    assert.equal(resolveElement(`// as: As = 'div'\nconst Comp = asChild ? Slot : Tag;`), null);
  });

  it('does not read a TypeScript generic argument as the JSX tag (it is read from the AST)', () => {
    assert.equal(
      resolveElement(
        'export function X(){ const [a] = useState<string>(""); const b: Array<number> = []; return <section/>; }',
      ),
      'section',
    );
    assert.equal(
      resolveElement('export function X(){ const [a] = useState<boolean>(false); return null; }'),
      null,
    );
  });

  it('takes the element of an exported declaration from the same parse as the scan', () => {
    const { exports } = scanSourceFile(
      'x.tsx',
      `export const A = forwardRef(function A(p, r) { const [o] = useState<boolean>(false); return <aside ref={r} /> });
export function B({ asChild }) { const Comp = asChild ? Slot : 'nav'; return <Comp /> }
export function C({ level }) { const Tag = 'h' + level; return <Tag /> }`,
    );
    assert.deepEqual(
      [...exports].map(([name, d]) => [name, d.element]),
      [
        ['A', 'aside'],
        ['B', 'nav'],
        ['C', null],
      ],
    );
  });
});

describe('scanSourceFile', () => {
  it('finds JSX data attributes and setAttribute calls, skips data-panux-*', () => {
    const { emitted, exports } = scanSourceFile(
      'x.tsx',
      `export function A(){ el.setAttribute('data-mode','x'); return <div data-a="" data-panux-internal="" aria-label="x" /> }
       export const B = 1; const hidden = 2;`,
    );
    assert.deepEqual([...emitted].sort(), ['data-a', 'data-mode']);
    assert.deepEqual([...exports.keys()].sort(), ['A', 'B']);
  });
});

describe('mapLintRules: a rule belongs to the components it declares, not to a name prefix', () => {
  it('maps a rule to each declared component whatever its name is', () => {
    const problems = [];
    const map = mapLintRules(
      [
        { name: 'caption-misuse', components: ['blockquote'] },
        { name: 'shared-rule', components: ['blockquote', 'text'] },
      ],
      ['blockquote', 'text'],
      problems,
    );
    assert.deepEqual(problems, []);
    assert.deepEqual(map.get('blockquote'), ['panux/caption-misuse', 'panux/shared-rule']);
    assert.deepEqual(map.get('text'), ['panux/shared-rule']);
  });

  it('reports a rule that declares no components (missing, empty or not an array)', () => {
    for (const components of [undefined, [], 'blockquote']) {
      const problems = [];
      mapLintRules([{ name: 'orphan', components }], ['blockquote'], problems);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /panux\/orphan declares no meta\.docs\.components/);
    }
  });

  it('reports a rule that names an unknown component, and still maps the known ones', () => {
    const problems = [];
    const map = mapLintRules(
      [{ name: 'half', components: ['blockquote', 'ghost'] }],
      ['blockquote'],
      problems,
    );
    assert.deepEqual(problems, [
      'lint rule panux/half covers unknown component "ghost" in meta.docs.components',
    ]);
    assert.deepEqual(map.get('blockquote'), ['panux/half']);
  });
});

describe('cssVariableOwner: the longest registry slug that prefixes the name owns it', () => {
  it('gives --panux-text-area-x to text-area, not text, in any slug order', () => {
    assert.equal(cssVariableOwner('--panux-text-area-gap', ['text', 'text-area']), 'text-area');
    assert.equal(cssVariableOwner('--panux-text-area-gap', ['text-area', 'text']), 'text-area');
    assert.equal(cssVariableOwner('--panux-text-gap', ['text', 'text-area']), 'text');
  });

  it('needs the hyphen boundary and returns null for a name in no namespace', () => {
    assert.equal(cssVariableOwner('--panux-textual-x', ['text']), null);
    assert.equal(cssVariableOwner('--panux-text', ['text']), null);
    assert.equal(cssVariableOwner('--panux-space-4', ['text']), null);
  });
});

// ---------------------------------------------------------------------------
// Fixture generation
// ---------------------------------------------------------------------------

describe('buildSpec on a fixture', () => {
  it('produces a schema-valid spec with the part, element, props, tag and version', () => {
    const { spec } = build(makeFixture());
    validateSpec(spec);
    assert.equal(spec.version, '1.2.3');
    assert.equal(spec.specVersion, 1);
    const [panel] = spec.components;
    assert.equal(panel.status, null, 'a page with no frontmatter status gives null');
    assert.equal(panel.docsUrl, `${SITE_URL}/docs/components/panel`);
    assert.equal(panel.docsPath, '/docs/components/panel');
    assert.deepEqual(
      panel.parts.map((p) => [p.name, p.exportName, p.element]),
      [['Root', 'Panel', 'section']],
    );
    assert.deepEqual(panel.parts[0].props.size, {
      type: '"sm" | "md"',
      default: "'md'",
      required: false,
      description: 'The size.',
    });
    assert.equal(panel.parts[0].extendsDomProps, true);
    assert.deepEqual(panel.dataAttributes, [
      { name: 'data-open', part: 'Root', description: 'Present when the panel is open.' },
    ]);
    assert.deepEqual(panel.keyboard, []);
    assert.deepEqual(panel.lintRules, []);
  });

  it('carries the frontmatter status', () => {
    const fixture = makeFixture({
      components: [
        {
          slug: 'panel',
          name: 'Panel',
          category: 'Layout',
          description: 'A panel.',
          status: 'beta',
        },
      ],
    });
    assert.equal(build(fixture).spec.components[0].status, 'beta');
  });

  it('lists every props-table key of the component, with the same fields', () => {
    const { spec } = build(makeFixture());
    assert.deepEqual(Object.keys(spec.components[0].parts[0].props), ['size', 'open']);
  });

  it('lists CSS variables exactly as the built stylesheet declares them', () => {
    const css = `.p{--panux-panel-gap:var(--panux-space-2);--panux-panel-pad:0;}\n.v{--panux-panel-gap:1px;--panux-panel-edge:red}`;
    const { spec } = build(makeFixture({ css: { panel: css } }));
    assert.deepEqual(
      spec.components[0].cssVariables.map((v) => [v.name, v.default]),
      [
        ['--panux-panel-gap', 'var(--panux-space-2)'],
        ['--panux-panel-pad', '0'],
        ['--panux-panel-edge', 'red'],
      ],
    );
  });

  it('groups compound parts under one component and names them without the prefix', () => {
    const tables = {
      CardRoot: defaultTable(),
      CardBody: defaultTable(),
    };
    const sources = {
      'Card/Card.tsx': `export const CardRoot = forwardRef(function CardRoot(p, r) { const Comp = asChild ? Slot : 'article'; return <Comp data-x="" /> });
export const CardBody = forwardRef(function CardBody(p, r) { const Comp = asChild ? Slot : 'div'; return <Comp /> });`,
    };
    tables.CardRoot.tags = { dataAttribute: 'data-x Marker.' };
    const fixture = makeFixture({
      components: [{ slug: 'card', name: 'Card', category: 'Layout', description: 'A card.' }],
      tables,
      sources,
    });
    const { spec } = build(fixture);
    assert.deepEqual(
      spec.components[0].parts.map((p) => [p.name, p.exportName, p.element]),
      [
        ['Root', 'CardRoot', 'article'],
        ['Body', 'CardBody', 'div'],
      ],
    );
    assert.equal(spec.components[0].dataAttributes[0].part, 'Root');
  });

  it('attaches keyboard entries from @keyboard tags', () => {
    const tables = {
      Panel: defaultTable({
        dataAttribute: 'data-open Open.',
        keyboard: 'Escape => Closes the panel.',
      }),
    };
    const { spec } = build(makeFixture({ tables }));
    assert.deepEqual(spec.components[0].keyboard, [
      { keys: 'Escape', part: 'Root', action: 'Closes the panel.' },
    ]);
  });

  it("derives lintRules from the built plugin, by each rule's declared components (not its name)", () => {
    const rules = { 'caption-misuse': ['panel'] };
    assert.deepEqual(build(makeFixture({ rules })).spec.components[0].lintRules, [
      'panux/caption-misuse',
    ]);
  });
});

describe('buildSpec fails loudly', () => {
  it('names the generator to run when props-tables.json is missing (no raw ENOENT, no absolute path)', () => {
    const fixture = makeFixture();
    rmSync(join(fixture.docsRoot, '.generated', 'props-tables.json'));
    assert.throws(
      () => build(fixture),
      (error) => {
        assert.match(
          error.message,
          /\.generated\/props-tables\.json is missing; run generate-props-tables\.mjs first/,
        );
        assert.doesNotMatch(error.message, /ENOENT/);
        assert.ok(!error.message.includes(fixture.root), 'no absolute path in the message');
        return true;
      },
    );
  });

  it('names the build step when dist is missing', () => {
    assert.throws(
      () => build(makeFixture({ dist: false })),
      /build @panux-ui\/react first \(pnpm build\)/,
    );
  });

  it('exits non-zero from the CLI with that message when dist is missing', () => {
    // Runs a copy of the scripts inside apps/docs so `zod` and `typescript` resolve.
    const root = mkdtempSync(join(docsRoot, '.tmp-spec-cli-'));
    roots.push(root);
    const fixture = makeFixture({ dist: false });
    const scripts = join(root, 'apps', 'docs', 'scripts');
    mkdirSync(scripts, { recursive: true });
    for (const file of ['generate-spec.mjs', 'spec-schema.mjs'])
      copyFileSync(join(here, file), join(scripts, file));
    copyDir(join(here, 'lib'), join(scripts, 'lib'));
    // The fixture's data lives beside the copy: point the copy's roots at it.
    mkdirSync(join(root, 'apps', 'docs'), { recursive: true });
    for (const dir of ['.generated', 'lib', 'content']) {
      copyDir(join(fixture.docsRoot, dir), join(root, 'apps', 'docs', dir));
    }
    copyDir(join(fixture.repoRoot, 'packages'), join(root, 'packages'));
    const result = spawnSync(process.execPath, [join(scripts, 'generate-spec.mjs')], {
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /build @panux-ui\/react first \(pnpm build\)/);
  });

  it('rejects a malformed JSDoc tag, naming the component and the line', () => {
    const tables = { Panel: defaultTable({ dataAttribute: 'data-open' }) };
    assert.throws(() => build(makeFixture({ tables })), /Panel: malformed JSDoc tag "data-open"/);
  });

  it('rejects an emitted data attribute with no tag', () => {
    const tables = { Panel: defaultTable({}) };
    assert.throws(
      () => build(makeFixture({ tables })),
      /emits data-open but no @dataAttribute tag documents it/,
    );
  });

  it('rejects a tag for an attribute the source never emits', () => {
    const tables = {
      Panel: defaultTable({ dataAttribute: 'data-open Open.\ndata-ghost Never emitted.' }),
    };
    assert.throws(() => build(makeFixture({ tables })), /tag for data-ghost but never emits it/);
  });

  it('rejects a props table that belongs to no component', () => {
    const tables = {
      Panel: defaultTable({ dataAttribute: 'data-open Open.' }),
      Orphan: defaultTable(),
    };
    const sources = {
      'Panel/Panel.tsx': PANEL_SOURCE,
      'Orphan/Orphan.tsx': 'export const Orphan = 1;',
    };
    assert.throws(
      () => build(makeFixture({ tables, sources })),
      /Orphan belongs to no registry component/,
    );
  });

  it('rejects a registry component with no props table', () => {
    const components = [
      { slug: 'panel', name: 'Panel', category: 'Layout', description: 'A panel.' },
      { slug: 'ghost', name: 'Ghost', category: 'Layout', description: 'Ghost.' },
    ];
    assert.throws(
      () => build(makeFixture({ components })),
      /ghost: no props table matches component Ghost/,
    );
  });

  it('rejects a registry slug with no package subpath export', () => {
    assert.throws(() => build(makeFixture({ exportsMap: {} })), /no "\.\/panel" export/);
  });

  it('names the build step when the eslint plugin is not built, with a repo-relative path', () => {
    assert.throws(
      () => build(makeFixture({ pluginBuilt: false })),
      (error) => {
        assert.match(error.message, /packages\/eslint-plugin\/dist\/index\.cjs is missing/);
        assert.match(error.message, /build @panux-ui\/eslint-plugin first/);
        return true;
      },
    );
  });

  it('rejects a rule that declares no component, however its name starts', () => {
    // `panel-mystery` would have matched the slug prefix `panel`; a declared list is required.
    assert.throws(
      () => build(makeFixture({ rules: { 'panel-mystery': undefined } })),
      /panux\/panel-mystery declares no meta\.docs\.components/,
    );
    assert.throws(
      () => build(makeFixture({ rules: { 'panel-mystery': [] } })),
      /panux\/panel-mystery declares no meta\.docs\.components/,
    );
  });

  it('rejects a rule that covers an unknown component', () => {
    assert.throws(
      () => build(makeFixture({ rules: { 'panel-parts': ['panel', 'ghost'] } })),
      /panux\/panel-parts covers unknown component "ghost"/,
    );
  });

  it('reads the rules from the built plugin, not from its source (a src-only rule is invisible)', () => {
    const fixture = makeFixture({ rules: { 'panel-parts': ['panel'] } });
    const src = join(fixture.repoRoot, 'packages', 'eslint-plugin', 'src', 'rules');
    mkdirSync(src, { recursive: true });
    writeFileSync(join(src, 'unbuilt-rule.ts'), '');
    writeFileSync(
      join(fixture.repoRoot, 'packages', 'eslint-plugin', 'src', 'index.ts'),
      "export const rules = { 'unbuilt-rule': x, 'panel-parts': y };\n",
    );
    assert.deepEqual(build(fixture).spec.components[0].lintRules, ['panux/panel-parts']);
    assert.deepEqual(
      loadPluginRules(fixture.repoRoot).map((r) => r.name),
      ['panel-parts'],
    );
  });
});

function copyDir(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const source = join(from, entry.name);
    if (entry.isDirectory()) copyDir(source, join(to, entry.name));
    else copyFileSync(source, join(to, entry.name));
  }
}

// ---------------------------------------------------------------------------
// llms.txt structure
// ---------------------------------------------------------------------------

describe('llms.txt', () => {
  const registry = JSON.parse(
    readFileSync(join(docsRoot, 'lib', 'component-registry.json'), 'utf8'),
  );
  // Built in a hook, not in the describe body: a generator failure must fail a test (and the run).
  let text = '';
  let lines = [];
  before(() => {
    text = buildLlmsTxt(buildSpec({ docsRoot, repoRoot }).spec);
    lines = text.split('\n');
  });

  it('has the llmstxt.org shape: H1, then the blockquote, then H2 sections in order', () => {
    assert.equal(lines[0], '# Panux UI');
    assert.equal(lines[2], `> ${TAGLINE} ${SUBLINE}`);
    assert.deepEqual(
      lines.filter((l) => l.startsWith('## ')),
      ['## Components', '## Machine-readable', '## Conventions'],
    );
  });

  it('links every registry component exactly once, with its import path', () => {
    for (const entry of registry) {
      const matches = lines.filter((l) =>
        l.startsWith(`- [${entry.name}](${SITE_URL}/docs/components/${entry.slug}):`),
      );
      assert.equal(matches.length, 1, `${entry.slug} must be linked exactly once`);
      assert.ok(matches[0].endsWith(`(import: @panux-ui/react/${entry.slug})`), matches[0]);
    }
  });

  it('links the spec and its schema by absolute url', () => {
    assert.ok(text.includes(`](${SITE_URL}/panux.spec.json)`));
    assert.ok(text.includes(`](${SITE_URL}/panux.spec.schema.json)`));
  });

  it('has no site-relative link: every Markdown link target is absolute on the one SITE_URL', () => {
    const targets = [...text.matchAll(/\]\(([^)]*)\)/g)].map((m) => m[1]);
    assert.ok(targets.length > 20);
    for (const target of targets) assert.ok(target.startsWith(`${SITE_URL}/`), target);
    assert.match(text, new RegExp(`Links are absolute URLs on ${SITE_URL.replace(/\./g, '\\.')}`));
  });

  it('says the plugin is an alpha release on npm', () => {
    assert.doesNotMatch(text, /ships/);
    assert.match(
      text,
      /\(alpha release on npm\) provides `panux\/blockquote-parts` for Blockquote/,
    );
  });

  it("SITE_URL is the one origin: the eslint plugin's rule docs urls start with it", () => {
    assert.equal(SITE_URL, 'https://panux-ui.vercel.app');
    assert.equal(SCHEMA_URL, `${SITE_URL}/panux.spec.schema.json`);
    const built = createRequire(import.meta.url)(
      join(repoRoot, 'packages', 'eslint-plugin', 'dist', 'index.cjs'),
    );
    const rules = Object.values((built.default ?? built).rules);
    assert.ok(rules.length >= 1);
    for (const rule of rules) assert.ok(rule.meta.docs.url.startsWith(`${SITE_URL}/docs/rules/`));
  });

  it('groups components under category headings in registry order', () => {
    const headings = lines.filter((l) => l.startsWith('### '));
    assert.deepEqual(headings, [
      '### Layout',
      '### Typography',
      '### Buttons',
      '### Forms',
      '### Data Display',
      '### Feedback',
      '### Utilities',
      '### Foundations',
    ]);
  });

  it('names no component outside the spec (nothing unbuilt is described)', () => {
    assert.doesNotMatch(text, /Dialog|IconButton|CloseButton|Tooltip/);
  });
});

// ---------------------------------------------------------------------------
// Real repo: drift guards
// ---------------------------------------------------------------------------

// Hooks a CONSUMER puts on their own markup and a component's CSS reads. No
// component emits them, so they have no @dataAttribute tag and are not in the
// spec (a known gap, see the FD0 M1.10 notes); the MDX page may still document them.
const CONSUMER_APPLIED = new Set(['data-prose-ignore']);

describe('the real repository', () => {
  let spec;
  let jsonSchema;
  before(() => {
    ({ spec, jsonSchema } = buildSpec({ docsRoot, repoRoot }));
  });
  const propsTables = JSON.parse(
    readFileSync(join(docsRoot, '.generated', 'props-tables.json'), 'utf8'),
  );
  const registry = JSON.parse(
    readFileSync(join(docsRoot, 'lib', 'component-registry.json'), 'utf8'),
  );

  it('generates a schema-valid spec that includes every registry component and every props table', () => {
    validateSpec(spec);
    const slugs = spec.components.map((c) => c.slug);
    for (const entry of registry) assert.ok(slugs.includes(entry.slug), `${entry.slug} is missing`);
    const exportNames = spec.components.flatMap((c) => c.parts.map((p) => p.exportName));
    assert.deepEqual([...exportNames].sort(), Object.keys(propsTables).sort());
    for (const c of spec.components) {
      for (const part of c.parts) {
        assert.deepEqual(Object.keys(part.props), Object.keys(propsTables[part.exportName].props));
      }
    }
  });

  it('emits the JSON Schema of the same zod definition, permissive and with its $id', () => {
    assert.deepEqual(jsonSchema, buildJsonSchema());
    assert.notEqual(jsonSchema.additionalProperties, false);
    assert.equal(jsonSchema.$id, SCHEMA_URL);
  });

  it('data-attribute guard: every data-* attribute a component source emits has a tag, and every tag is emitted', () => {
    // buildSpec enforces this and throws otherwise; assert the observable result
    // from the sources directly so a weakened guard in the generator is caught here.
    const srcDir = join(repoRoot, 'packages', 'react', 'src');
    const emitted = new Map();
    // A file also emits what the core primitives it renders emit (Input renders the core field control).
    const coreEmission = loadCoreEmission(join(repoRoot, 'packages', 'core', 'src'));
    const walk = (dir) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.tsx$/.test(entry.name) && !/\.(test|stories)\.tsx$/.test(entry.name)) {
          const text = readFileSync(full, 'utf8');
          const names = scanSourceFile(full, text).emitted;
          for (const name of coreAttributesRendered(text, coreEmission, full)) names.add(name);
          for (const name of names) emitted.set(name, (emitted.get(name) ?? 0) + 1);
        }
      }
    };
    walk(srcDir);
    const tagged = new Set();
    for (const [, table] of Object.entries(propsTables)) {
      for (const line of splitTagLines('x', 'dataAttribute', table.tags?.dataAttribute)) {
        tagged.add(parseDataAttributeLine('x', line).name);
      }
    }
    assert.deepEqual([...tagged].sort(), [...emitted.keys()].sort());
    assert.ok(
      emitted.size >= 7,
      'expected the known attributes (truncate, line-clamp, external, theme, density, storage-key, default-theme)',
    );
  });

  it('lint guard: the built plugin rules and the spec agree, each rule through its declared components', () => {
    const built = createRequire(import.meta.url)(
      join(repoRoot, 'packages', 'eslint-plugin', 'dist', 'index.cjs'),
    );
    const rules = (built.default ?? built).rules;
    // A rule that covers several components appears once per component.
    const inSpec = [...new Set(spec.components.flatMap((c) => c.lintRules))].sort();
    assert.deepEqual(
      inSpec,
      Object.keys(rules)
        .map((r) => `panux/${r}`)
        .sort(),
    );
    for (const [name, rule] of Object.entries(rules)) {
      for (const slug of rule.meta.docs.components) {
        assert.ok(
          spec.components.find((c) => c.slug === slug).lintRules.includes(`panux/${name}`),
          `${name} -> ${slug}`,
        );
      }
    }
    assert.ok(inSpec.includes('panux/blockquote-parts'));
    assert.deepEqual(spec.components.find((c) => c.slug === 'blockquote').lintRules, [
      'panux/blockquote-parts',
    ]);
    // icon-button-label covers the three buttons through its declared components.
    for (const slug of ['icon-button', 'close-button', 'button']) {
      assert.deepEqual(
        spec.components.find((c) => c.slug === slug).lintRules,
        ['panux/icon-button-label'],
        slug,
      );
    }
    // The Forms rules (F1, F1b): each is mapped to its components through meta.docs.components.
    for (const [slug, rule] of [
      // F1b-6: Form.Submit is covered by icon-button-label, so the rule is listed on Form.
      ['form', 'panux/icon-button-label'],
      ['input', 'panux/control-name'],
      ['textarea', 'panux/control-name'],
      ['field', 'panux/field-parts'],
      ['fieldset', 'panux/field-parts'],
    ]) {
      assert.deepEqual(spec.components.find((c) => c.slug === slug).lintRules, [rule], slug);
    }
  });

  it('component CSS variables equal the declarations in the built stylesheets', () => {
    for (const c of spec.components) {
      let css = '';
      try {
        css = readFileSync(join(repoRoot, 'packages', 'react', 'dist', `${c.subpath}.css`), 'utf8');
      } catch {
        assert.deepEqual(c.cssVariables, [], `${c.slug} has CSS variables but no stylesheet`);
        continue;
      }
      // An oracle independent of parseCssVariables: every `--panux-x:` token in the
      // comment-stripped file, first value per name, in file order, keeping the names
      // whose longest owning slug is this component (the rest are composed CSS:
      // Highlight's stylesheet bundles Mark's `--panux-mark-*`).
      const slugs = spec.components.map((x) => x.slug);
      const ownerOf = (name) =>
        slugs
          .filter((s) => name.startsWith(`--panux-${s}-`))
          .sort((a, b) => b.length - a.length)[0];
      const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
      const expected = new Map();
      for (const m of plain.matchAll(/(--panux-[a-z0-9-]+)\s*:\s*([^;}]+)/g)) {
        assert.ok(ownerOf(m[1]), `${c.slug}: ${m[1]} is in no component namespace`);
        if (ownerOf(m[1]) === c.slug) {
          if (!expected.has(m[1])) expected.set(m[1], new Set());
          expected.get(m[1]).add(m[2].trim());
        }
      }
      // The names and their order are the first-appearance order of the stylesheet; each documented default
      // is the one verify-spec's independent oracle (base rule, else default-variant class) picks from the CSS
      // text, never null.
      assert.deepEqual(
        c.cssVariables.map((v) => v.name).filter((name) => expected.has(name)),
        [...expected.keys()],
        c.slug,
      );
      // The only other entries are tagged variables the CSS reads but never declares (written inline or by a
      // positioning layer): each is listed AFTER the declared ones, with the fallback of its first read.
      const readOnly = c.cssVariables.filter((v) => !expected.has(v.name));
      assert.deepEqual(
        c.cssVariables.slice(c.cssVariables.length - readOnly.length),
        readOnly,
        `${c.slug}: read-only variables come after the declared ones`,
      );
      for (const v of readOnly) {
        const at = plain.indexOf(`var(${v.name},`);
        assert.ok(at !== -1, `${c.slug}: ${v.name} is neither declared nor read with a fallback`);
        assert.ok(
          plain
            .slice(at)
            .replace(/\s+/g, '')
            .includes(`${v.name},${v.default.replace(/\s+/g, '')})`),
          `${c.slug}: ${v.name} default is the read fallback`,
        );
      }
      for (const v of c.cssVariables.filter((x) => expected.has(x.name)))
        assert.equal(
          v.default,
          expectedDefault(css, v.name, axisDefaultsOf(c)),
          `${c.slug}: ${v.name} default is the base rule's, else the default variant's`,
        );
    }
    assert.ok(spec.components.find((c) => c.slug === 'blockquote').cssVariables.length >= 10);
  });

  it('MDX Data Attributes tables list exactly the attributes the JSDoc tags declare', () => {
    for (const c of spec.components) {
      const file =
        c.docsPath === '/docs/theming'
          ? join('theming', 'index.mdx')
          : join('components', `${c.slug}.mdx`);
      const mdx = readFileSync(join(docsRoot, 'content', 'docs', file), 'utf8').replace(
        /\r\n/g,
        '\n',
      );
      const section = /^## Data Attributes\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(mdx)?.[1];
      const documented = (
        section ? [...section.matchAll(/^\|\s*`(data-[a-z-]+)`/gm)].map((m) => m[1]) : []
      )
        .filter((name) => !CONSUMER_APPLIED.has(name))
        .sort();
      const tagged = c.dataAttributes.map((d) => d.name).sort();
      // A component with `composes` also lists the attributes it inherits: its page must
      // document every one of its own (written on the component itself) and may add any
      // inherited one (a page can say so in prose instead of repeating the table).
      const inherited = new Set(
        (c.composes ?? []).flatMap((slug) =>
          spec.components.find((x) => x.slug === slug).dataAttributes.map((d) => d.name),
        ),
      );
      if (c.docsPath === '/docs/theming') {
        // The Theming page has no Data Attributes table; its prose must still name each one.
        for (const name of tagged)
          assert.ok(mdx.includes(name), `theming page never mentions ${name}`);
        continue;
      }
      if (c.composes) {
        assert.ok(
          tagged.filter((name) => !inherited.has(name)).every((name) => documented.includes(name)),
          `${c.slug}: its own tagged attributes are missing from the Data Attributes table`,
        );
        assert.ok(
          documented.every((name) => tagged.includes(name)),
          `${c.slug}: the Data Attributes table lists an attribute the spec does not`,
        );
        continue;
      }
      assert.deepEqual(
        documented,
        tagged,
        `${c.slug}: MDX Data Attributes table and @dataAttribute tags differ`,
      );
    }
  });

  it('Form tags data-state, data-invalid and data-validating on its Root, and the Button attributes it inherits describe Submit (the part that renders Button), not Root', () => {
    const form = spec.components.find((c) => c.slug === 'form');
    assert.deepEqual(
      form.dataAttributes.map((d) => [d.name, d.part]),
      [
        ['data-state', 'Root'],
        ['data-invalid', 'Root'],
        ['data-validating', 'Root'],
        ['data-state', 'Submit'],
        ['data-disabled', 'Submit'],
      ],
    );
    assert.deepEqual(
      form.dataAttributes.find((d) => d.name === 'data-state' && d.part === 'Submit').values,
      spec.components.find((c) => c.slug === 'button').dataAttributes[0].values,
      'Submit carries Button data-state exactly as Button documents it',
    );
    assert.ok(
      !JSON.stringify(spec).includes('composesParts'),
      'the internal composesParts map never reaches the output',
    );
    assert.deepEqual(form.dataAttributes[0].values, ['idle', 'pending', 'success', 'error']);
    assert.deepEqual(form.composes, ['button']);
    assert.deepEqual(form.cssVariables, [], 'Form has no stylesheet of its own and no --panux-form-* variable');
    assert.deepEqual(form.parts.map((p) => p.name), ['Root', 'Submit']);
  });

  it('the Forms components tag exactly their attributes: Field six, Input and Textarea five, Fieldset two', () => {
    const by = (slug) => spec.components.find((c) => c.slug === slug);
    const names = (slug) => by(slug).dataAttributes.map((d) => d.name).sort();
    const core = ['data-disabled', 'data-invalid', 'data-readonly', 'data-required', 'data-validating'];
    assert.deepEqual(names('field'), [...core, 'data-label-placement'].sort(), 'field');
    assert.deepEqual(names('input'), core, 'input');
    assert.deepEqual(names('textarea'), core, 'textarea');
    assert.deepEqual(names('fieldset'), ['data-disabled', 'data-invalid'], 'fieldset');
    // The reserved internal hook is never documented.
    for (const slug of ['field', 'fieldset', 'input', 'textarea']) {
      assert.ok(!names(slug).some((n) => n.startsWith('data-panux')), `${slug} documents an internal hook`);
      for (const d of by(slug).dataAttributes) assert.ok(d.description?.length > 10, `${slug} ${d.name} has no description`);
    }
  });

  it('known components carry the expected data attributes and elements', () => {
    const by = (slug) => spec.components.find((c) => c.slug === slug);
    assert.deepEqual(
      by('text').dataAttributes.map((d) => d.name),
      ['data-truncate', 'data-line-clamp'],
    );
    assert.deepEqual(
      by('heading').dataAttributes.map((d) => d.name),
      ['data-truncate', 'data-line-clamp'],
    );
    assert.deepEqual(
      by('link').dataAttributes.map((d) => d.name),
      ['data-external'],
    );
    const theme = by('theme-provider');
    assert.deepEqual(
      theme.dataAttributes.map((d) => d.name),
      ['data-theme', 'data-density'],
    );
    assert.deepEqual(
      by('theme-script').dataAttributes.map((d) => d.name),
      ['data-storage-key', 'data-default-theme'],
    );
    assert.deepEqual(theme.dataAttributes.find((d) => d.name === 'data-density').values, [
      'compact',
      'comfortable',
      'spacious',
    ]);
    assert.deepEqual(theme.dataAttributes.find((d) => d.name === 'data-theme').values, [
      'light',
      'dark',
      'contrast',
    ]);
    assert.deepEqual(
      by('blockquote').parts.map((p) => [p.name, p.element]),
      [
        ['Root', 'figure'],
        ['Content', 'blockquote'],
        ['Caption', 'figcaption'],
      ],
    );
    assert.deepEqual(
      by('announce').parts.map((p) => p.element),
      ['span'],
    );
    assert.deepEqual(
      by('button').parts.map((p) => p.element),
      ['button'],
    );
    assert.deepEqual(
      by('button').dataAttributes.map((d) => d.name),
      ['data-state', 'data-disabled'],
    );
    assert.equal(
      by('heading').parts[0].element,
      null,
      'Heading renders h1 to h6 by level, not one fixed tag',
    );
    // Every other component is native with no keyboard map of its own; one that
    // composes another (IconButton, CloseButton) carries only the composed entries.
    // Form is the one composing component with keyboard tags of its own (F1b-6): see the assertion below.
    for (const c of spec.components.filter(
      (c) =>
        c.slug !== 'alert' &&
        c.slug !== 'button' &&
        c.slug !== 'input' &&
        c.slug !== 'textarea' &&
        c.slug !== 'form' &&
        c.slug !== 'checkbox' &&
        c.slug !== 'radio' &&
        c.slug !== 'switch' &&
        c.slug !== 'native-select' &&
        c.slug !== 'number-input' &&
        c.slug !== 'slider' &&
        c.slug !== 'segmented-control' &&
        c.slug !== 'select' &&
        c.slug !== 'table' &&
        c.slug !== 'tag',
    )) {
      if (c.composes) {
        assert.deepEqual(
          c.keyboard.map((k) => [k.keys, k.part]),
          by('button').keyboard.map((k) => [k.keys, 'Root']),
          `${c.slug}: inherits exactly the keyboard entries of the components it composes`,
        );
      } else {
        assert.deepEqual(
          c.keyboard,
          [],
          `${c.slug}: all other built components are native, no keyboard map`,
        );
      }
    }
    assert.deepEqual(
      by('input').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Tab', 'Root'],
        ['Shift+Tab', 'Root'],
        ['Enter', 'Root'],
      ],
      'Input documents the three keys of a native text box with @keyboard tags',
    );
    assert.deepEqual(
      by('textarea').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Enter', 'Root'],
        ['Tab', 'Root'],
        ['Shift+Tab', 'Root'],
      ],
      'Textarea documents Enter (a line break, never a submit) and the two Tab keys with @keyboard tags',
    );
    assert.deepEqual(
      by('alert').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Tab', 'CloseButton'],
        ['Shift+Tab', 'CloseButton'],
        ['Enter', 'CloseButton'],
        ['Space', 'CloseButton'],
      ],
      'Alert documents the four keys of its close button with @keyboard tags',
    );
    assert.deepEqual(
      by('alert')
        .dataAttributes.map((d) => d.name)
        .sort(),
      ['data-disabled', 'data-status'],
      'Alert documents its two public data attributes and none of the reserved data-panux-* hooks',
    );
    assert.deepEqual(
      by('skeleton').dataAttributes.map((d) => [d.name, d.part]),
      [['data-loading', 'Root']],
      'Skeleton documents data-loading with a @dataAttribute tag (the attribute is a JSX attribute, not a string key)',
    );
    assert.deepEqual(
      by('table').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Tab', 'ScrollArea'],
        ['ArrowUp', 'ScrollArea'],
        ['ArrowDown', 'ScrollArea'],
        ['ArrowLeft', 'ScrollArea'],
        ['ArrowRight', 'ScrollArea'],
        ['Tab', 'SortButton'],
        ['Shift+Tab', 'SortButton'],
        ['Enter', 'SortButton'],
        ['Space', 'SortButton'],
      ],
      'Table documents the scroll area keys and the four keys of its sort button with @keyboard tags',
    );
    assert.deepEqual(
      by('table').dataAttributes.map((d) => d.name).sort(),
      ['data-sort', 'data-status', 'data-sticky-header', 'data-striped'],
      'Table documents its four public data attributes and none of the reserved data-panux-* hooks',
    );
    assert.deepEqual(
      by('tag').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Tab', 'RemoveButton'],
        ['Shift+Tab', 'RemoveButton'],
        ['Enter', 'RemoveButton'],
        ['Space', 'RemoveButton'],
      ],
      'Tag documents the four keys of its remove button with @keyboard tags',
    );
    // The Tag colour-scheme variables are assigned by the five scheme classes; the documented default is the
    // default scheme (neutral), not the first class in the file (accent).
    const tagVar = (name) => by('tag').cssVariables.find((v) => v.name === name)?.default;
    assert.equal(tagVar('--panux-tag-scheme-solid'), 'var(--panux-neutral-solid)');
    assert.equal(tagVar('--panux-tag-scheme-bg'), 'var(--panux-neutral-bg)');
    assert.equal(tagVar('--panux-tag-scheme-text'), 'var(--panux-neutral-text)');
    assert.equal(tagVar('--panux-tag-scheme-on-solid'), 'var(--panux-fg-onneutral)');
    assert.equal(
      by('link').cssVariables.find((v) => v.name === '--panux-link-color')?.default,
      'var(--panux-accent-text)',
    );
    assert.equal(
      by('mark').cssVariables.find((v) => v.name === '--panux-mark-background')?.default,
      'var(--panux-warning-bg)',
    );
    assert.deepEqual(by('fieldset').keyboard, [], 'Fieldset adds no keys of its own');
    // The three toggles document the keys of a native checkbox, a native radio group and a native switch.
    assert.deepEqual(
      by('checkbox').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Tab', 'Root'],
        ['Space', 'Root'],
        ['Shift+Tab', 'Root'],
      ],
      'Checkbox documents Tab, Space and Shift+Tab with @keyboard tags',
    );
    assert.deepEqual(
      by('radio').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Tab', 'Group'],
        ['ArrowDown', 'Group'],
        ['ArrowUp', 'Group'],
        ['ArrowRight', 'Group'],
        ['ArrowLeft', 'Group'],
        ['Space', 'Group'],
        ['Shift+Tab', 'Group'],
      ],
      'Radio documents the native radio keys on the Group with @keyboard tags',
    );
    assert.deepEqual(
      by('switch').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Tab', 'Root'],
        ['Space', 'Root'],
        ['Shift+Tab', 'Root'],
      ],
      'Switch documents Tab, Space and Shift+Tab with @keyboard tags',
    );
    // The three F3 controls document their keys with @keyboard tags: a native select (one part, so Root),
    // the number input on its Input part and the slider on its Thumb part.
    assert.deepEqual(
      by('native-select').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Tab', 'Root'],
        ['Shift+Tab', 'Root'],
        ['Space', 'Root'],
        ['Enter', 'Root'],
        ['Alt+ArrowDown', 'Root'],
        ['ArrowDown', 'Root'],
        ['ArrowUp', 'Root'],
        ['Typeahead', 'Root'],
      ],
      'NativeSelect documents the native select keys with @keyboard tags',
    );
    // F4: the Select keys sit on the Trigger (the 14 rows of its docs table); the Segmented Control keys are
    // the native radio ones, on the Root. Both documented keys lists end the spec blockers found by F4-7.
    assert.deepEqual(
      by('select').keyboard.map((k) => [k.keys, k.part]),
      [
        'Enter', 'Space', 'ArrowDown', 'ArrowUp', 'Alt+ArrowDown', 'Alt+ArrowUp', 'Home', 'End',
        'PageDown', 'PageUp', 'Escape', 'Tab', 'Shift+Tab', 'Typeahead',
      ].map((keys) => [keys, 'Trigger']),
      'Select documents its keys on the Trigger',
    );
    assert.deepEqual(
      by('segmented-control').keyboard.map((k) => k.keys),
      ['Tab', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Space', 'Shift+Tab'],
      'SegmentedControl documents the native radio keys',
    );
    assert.deepEqual(
      by('number-input').keyboard.map((k) => [k.keys, k.part]),
      [
        ['ArrowUp', 'Input'],
        ['ArrowDown', 'Input'],
        ['PageUp', 'Input'],
        ['PageDown', 'Input'],
        ['Home', 'Input'],
        ['End', 'Input'],
        ['Enter', 'Input'],
        ['Tab', 'Input'],
      ],
      'NumberInput documents the stepping, commit and Tab keys on its Input part with @keyboard tags',
    );
    assert.deepEqual(
      by('slider').keyboard.map((k) => [k.keys, k.part]),
      [
        ['ArrowRight', 'Thumb'],
        ['ArrowLeft', 'Thumb'],
        ['ArrowUp', 'Thumb'],
        ['ArrowDown', 'Thumb'],
        ['PageUp', 'Thumb'],
        ['PageDown', 'Thumb'],
        ['Home', 'Thumb'],
        ['End', 'Thumb'],
        ['Tab', 'Thumb'],
      ],
      'Slider documents the arrow, page, Home, End and Tab keys on its Thumb part with @keyboard tags',
    );
    // Form tags Enter on its Root (implicit submission) and Enter and Space on Submit. The inherited Button
    // keys are attributed by resolveComposes to the part whose export carries @composes (Submit), where they
    // are the entries Submit already tags, so nothing is repeated and Root keeps only Enter.
    assert.deepEqual(
      by('form').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Enter', 'Root'],
        ['Enter', 'Submit'],
        ['Space', 'Submit'],
      ],
      'Form documents Enter on the Root and Enter and Space on Submit, and nothing on Root from Button',
    );
    // IconButton and CloseButton have one part, so their inherited entries stay on Root, exactly Button's.
    for (const slug of ['icon-button', 'close-button']) {
      assert.deepEqual(
        by(slug).dataAttributes,
        by('button').dataAttributes.map((d) => ({ ...d, part: 'Root' })),
        `${slug}: inherited data attributes unchanged, on Root`,
      );
      assert.deepEqual(
        by(slug).keyboard,
        by('button').keyboard.map((k) => ({ ...k, part: 'Root' })),
        `${slug}: inherited keyboard unchanged, on Root`,
      );
    }
    assert.deepEqual(
      by('button').keyboard.map((k) => [k.keys, k.part]),
      [
        ['Enter', 'Root'],
        ['Space', 'Root'],
      ],
      'Button documents the two keys of a native button with @keyboard tags',
    );
  });

  it('keeps the tags out of the props-table descriptions', () => {
    for (const [name, table] of Object.entries(propsTables)) {
      assert.doesNotMatch(table.description ?? '', /@dataAttribute|@keyboard|@composes/, name);
    }
  });
});

// ===========================================================================
// FD0 M1c test review (S10): gap tests. Each case below began as a `todo` pinning
// a confirmed production gap; the gaps are fixed (review-fix pass B), so they are
// ordinary tests now.
// ===========================================================================

describe('tag grammar: awkward input', () => {
  it('trims CRLF and trailing spaces and keeps Unicode descriptions', () => {
    const lines = splitTagLines(
      'X',
      'dataAttribute',
      'data-a Present when a.  \r\ndata-b x|y Zeigt \u201cText\u201d an, \u00fcber \u00e9t\u00e9.\r',
    );
    assert.deepEqual(lines, [
      'data-a Present when a.',
      'data-b x|y Zeigt \u201cText\u201d an, \u00fcber \u00e9t\u00e9.',
    ]);
    assert.deepEqual(parseDataAttributeLine('X', lines[1]), {
      name: 'data-b',
      values: ['x', 'y'],
      description: 'Zeigt \u201cText\u201d an, \u00fcber \u00e9t\u00e9.',
    });
    assert.deepEqual(parseKeyboardLine('X', 'Meta+K =>  Opens search \u2318K.  '), {
      keys: 'Meta+K',
      action: 'Opens search \u2318K.',
    });
  });

  it('accepts tabs between fields and digit-led value tokens', () => {
    assert.deepEqual(parseDataAttributeLine('X', 'data-size\t2xl|3xl\tThe size.'), {
      name: 'data-size',
      values: ['2xl', '3xl'],
      description: 'The size.',
    });
  });

  it('rejects Unicode names and Unicode value tokens (the grammar is ASCII lowercase)', () => {
    assert.throws(() => parseDataAttributeLine('X', 'data-\u00e9 Desc.'), /malformed JSDoc tag/);
    assert.throws(
      () => parseDataAttributeLine('X', 'data-a donn\u00e9es|\u00e9 Desc.'),
      /malformed JSDoc tag/,
    );
  });

  it('fails loudly when the first word of a description contains a pipe but is not a value list', () => {
    assert.throws(
      () => parseDataAttributeLine('X', 'data-a Either|Or the two states.'),
      /not a value list/,
    );
  });

  it('rejects a whitespace-only block and an empty keyboard action with trailing arrow', () => {
    assert.throws(() => splitTagLines('X', 'dataAttribute', '   '), /empty tag/);
    assert.throws(() => parseKeyboardLine('X', 'Enter =>   '), /malformed JSDoc tag/);
  });

  it('rejects the same data attribute tagged twice on one component, naming it', () => {
    const tables = {
      Panel: defaultTable({ dataAttribute: 'data-open First.\ndata-open Second.' }),
    };
    assert.throws(
      () => build(makeFixture({ tables })),
      /Panel: duplicate @dataAttribute data-open/,
    );
  });

  it('rejects the same key tagged twice in @keyboard, naming it', () => {
    const tables = {
      Panel: defaultTable({
        dataAttribute: 'data-open Open.',
        keyboard: 'Escape => Closes.\nEscape => Closes again.',
      }),
    };
    assert.throws(() => build(makeFixture({ tables })), /Panel: duplicate @keyboard key Escape/);
  });

  it('accepts the same key on two different parts (a duplicate is per export)', () => {
    const tables = {
      CardRoot: defaultTable({ dataAttribute: 'data-x Marker.', keyboard: 'Escape => Closes.' }),
      CardBody: defaultTable({ keyboard: 'Escape => Closes the body.' }),
    };
    const sources = {
      'Card/Card.tsx': `export const CardRoot = forwardRef(function CardRoot(p, r) { return <div data-x="" /> });
export const CardBody = forwardRef(function CardBody(p, r) { return <div /> });`,
    };
    const fixture = makeFixture({
      components: [{ slug: 'card', name: 'Card', category: 'Layout', description: 'A card.' }],
      tables,
      sources,
    });
    assert.equal(build(fixture).spec.components[0].keyboard.length, 2);
  });
});

describe('scanSourceFile: what the data-attribute guard can and cannot see', () => {
  it('sees a literal setAttribute name, including a no-substitution template', () => {
    const { emitted } = scanSourceFile(
      'x.tsx',
      'export function A(){ el.setAttribute(`data-nosub`, "x"); return null }',
    );
    assert.deepEqual([...emitted], ['data-nosub']);
  });

  it('KNOWN BLIND SPOTS: attributes built through spreads, computed keys, dataset or a substituted template are not seen', () => {
    const { emitted } = scanSourceFile(
      'x.tsx',
      [
        'export function A({ n }){',
        "  const p = { 'data-spread': '' };",
        "  const q = { ['data-computed']: 1 };",
        "  el.dataset.fooBar = 'x';",
        '  el.setAttribute(`data-${n}`, "x");',
        "  return <div {...p} {...q} {...{ 'data-inline': '' }} />;",
        '}',
      ].join('\n'),
    );
    assert.deepEqual([...emitted], [], 'if the guard learns one of these, update this pin');
  });

  it('closes the blind spots on the real sources: every data-* name in a string literal is an allow-listed read, message or consumer hook', () => {
    // The two-way guard only sees JSX attribute names and setAttribute('data-x').
    // This sweep reads every string and template part in the real component
    // sources (including .css.ts) so a data-* name emitted any other way fails
    // here until a person decides it is a read, a message or a real emission.
    const allowed = new Set([
      // Button's own state and disabled hooks: emitted by Button.tsx and read by Button.css.ts selectors
      'Button/Button.css.ts data-disabled',
      'Button/Button.css.ts data-state',
      // the contrast-theme disabled rule: an ancestor selector that READS the theme root's data-theme
      'Button/Button.css.ts data-theme',
      'Button/Button.tsx data-disabled',
      // Field's label: the required marker and the not-allowed cursor read the label's own state attributes (core sets them)
      'Field/Field.css.ts data-disabled',
      // The Textarea label band is inset by the thinner or thicker edge the control paints: the
      // Field reads the control's own `data-invalid` (a consumer hook it never emits itself).
      'Field/Field.css.ts data-invalid',
      'Field/Field.css.ts data-required',
      // Fieldset's disabled legend and description read the group's data-disabled (core sets it)
      'Fieldset/Fieldset.css.ts data-disabled',
      // IconButton's error tint: a selector on Button's own data-state, skipped while data-disabled
      'IconButton/IconButton.css.ts data-disabled',
      'IconButton/IconButton.css.ts data-state',
      // the shared form-control styles (styles/control.ts): selectors that READ the state attributes
      // core's getFieldStateProps puts on a control, plus the contrast-theme ancestor read of data-theme
      'styles/control.ts data-disabled',
      'styles/control.ts data-invalid',
      'styles/control.ts data-readonly',
      'styles/control.ts data-theme',
      'styles/control.ts data-validating',
      // the shared toggle styles (styles/toggle.ts): selectors that READ the state attributes the core
      // toggle parts set (data-checked, data-indeterminate, the Switch data-state pending lifecycle and
      // the Field state hooks), plus the contrast-theme ancestor read of data-theme
      'styles/toggle.ts data-checked',
      'styles/toggle.ts data-disabled',
      'styles/toggle.ts data-indeterminate',
      'styles/toggle.ts data-invalid',
      'styles/toggle.ts data-orientation',
      'styles/toggle.ts data-readonly',
      'styles/toggle.ts data-state',
      'styles/toggle.ts data-theme',
      // the shared container surface (styles/surface.ts, D1): the elevated variant's dark and contrast theme ancestor READS data-theme
      'styles/surface.ts data-theme',
      // the F3 recipes (NativeSelect, NumberInput, Slider) and the toggle recipes (Checkbox, Radio, Switch):
      // rules that READ the state attributes the core parts set on their own parts (the Field state hooks,
      // the Slider data-orientation and data-dragging, the group's layout hook), and the dark and contrast
      // theme ancestor reads of data-theme
      'NativeSelect/NativeSelect.css.ts data-disabled',
      'NativeSelect/NativeSelect.css.ts data-invalid',
      'NativeSelect/NativeSelect.css.ts data-theme',
      'NumberInput/NumberInput.css.ts data-disabled',
      'NumberInput/NumberInput.css.ts data-invalid',
      'Radio/Radio.css.ts data-checked',
      'Radio/Radio.css.ts data-invalid',
      'SegmentedControl/SegmentedControl.css.ts data-checked',
      'SegmentedControl/SegmentedControl.css.ts data-disabled',
      'SegmentedControl/SegmentedControl.css.ts data-invalid',
      'SegmentedControl/SegmentedControl.css.ts data-measured',
      'SegmentedControl/SegmentedControl.css.ts data-orientation',
      'SegmentedControl/SegmentedControl.css.ts data-readonly',
      'SegmentedControl/SegmentedControl.css.ts data-theme',
      'SegmentedControl/SegmentedControl.css.ts data-validating',
      'Select/Select.css.ts data-disabled',
      'Select/Select.css.ts data-highlighted',
      'Select/Select.css.ts data-invalid',
      'Select/Select.css.ts data-placeholder',
      'Select/Select.css.ts data-selected',
      'Select/Select.css.ts data-state',
      'Select/Select.css.ts data-theme',
      'Slider/Slider.css.ts data-disabled',
      'Slider/Slider.css.ts data-dragging',
      'Slider/Slider.css.ts data-invalid',
      'Slider/Slider.css.ts data-orientation',
      'Slider/Slider.css.ts data-readonly',
      'Slider/Slider.css.ts data-theme',
      'Switch/Switch.css.ts data-checked',
      'Switch/Switch.css.ts data-disabled',
      'Switch/Switch.css.ts data-state',
      // selector for a hook the CONSUMER puts on their own markup
      'Prose/Prose.css.ts data-prose-ignore',
      // getAttribute read, and the text of a dev warning
      'ThemeProvider/ThemeProvider.tsx data-theme',
      'ThemeProvider/ThemeProvider.tsx data-density',
      // the inline script sets data-theme on the root; documented on ThemeProvider
      'ThemeProvider/ThemeScript.tsx data-theme',
      // D1 recipes read their own Root hooks (the attribute is emitted by the part, read by the recipe)
      'Card/Card.css.ts data-interactive',
      'DataList/DataList.css.ts data-orientation',
      'DataList/DataList.css.ts data-stack-below',
      // D2 Icon: the recipe reads the public data-mirror hook (the attribute itself is a JSX name and a documented @dataAttribute)
      'Icon/Icon.css.ts data-mirror',
      // D2 Tag: the recipe reads the remove button's data-disabled, and the group's focus move skips a data-disabled neighbour (the attribute itself is a JSX name and a documented @dataAttribute)
      'Tag/Tag.css.ts data-disabled',
      'Tag/Tag.tsx data-disabled',
      // D3 Table: the recipe reads the three public Root and HeaderCell hooks (the attributes themselves are JSX names and documented @dataAttribute tags); Table.tsx destructures data-status from collectionStatusAttrs, so the key appears once as a string literal before it is emitted as a JSX attribute
      'Table/Table.css.ts data-sort',
      'Table/Table.css.ts data-status',
      'Table/Table.css.ts data-sticky-header',
      'Table/Table.css.ts data-striped',
      'Table/Table.tsx data-status',
      // FB1 Alert: the recipe reads the Root's data-status in its four status rules and the close button's disabled style reads the public data-disabled hook (the attributes themselves are JSX names and documented @dataAttribute tags)
      'Alert/Alert.css.ts data-disabled',
      'Alert/Alert.css.ts data-status',
      // FB1 Skeleton: the recipe reads the loading hook (the attribute itself is a JSX name and a documented @dataAttribute tag)
      'Skeleton/Skeleton.css.ts data-loading',
      // FB1 Progress: the recipe reads the Root's two presence hooks (the attributes themselves are JSX names and documented @dataAttribute tags)
      'Progress/Progress.css.ts data-indeterminate',
      // the shared collection-status helper builds the data-status attribute object a Root spreads
      'styles/collectionStatus.ts data-status',
    ]);
    const srcDir = join(repoRoot, 'packages', 'react', 'src');
    const found = new Set();
    const walkSrc = (dir) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walkSrc(full);
        else if (
          /\.tsx?$/.test(entry.name) &&
          !/\.(test|stories|a11y\.test)\.tsx?$|\.d\.ts$/.test(entry.name)
        ) {
          const sf = ts.createSourceFile(
            full,
            readFileSync(full, 'utf8'),
            ts.ScriptTarget.ES2022,
            true,
            entry.name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
          );
          const rel = full.split(srcDir)[1].split('\\').join('/').replace(/^\//, '');
          const visit = (node) => {
            const isText =
              ts.isStringLiteralLike(node) ||
              node.kind === ts.SyntaxKind.TemplateHead ||
              node.kind === ts.SyntaxKind.TemplateMiddle ||
              node.kind === ts.SyntaxKind.TemplateTail;
            if (isText) {
              for (const m of node.text.matchAll(/(?<![\w-])data-(?!panux-)[a-z][a-z0-9-]*/g))
                found.add(`${rel} ${m[0]}`);
            }
            ts.forEachChild(node, visit);
          };
          visit(sf);
        }
      }
    };
    walkSrc(srcDir);
    assert.deepEqual([...found].sort(), [...allowed].sort());
  });
});

describe('cssVariableDefaults: the default is the base rule, else the default-variant class, never the first variant', () => {
  const css = `
.panux-x-1abcde0 { --panux-x-size: 1rem; }
.panux-x-colorscheme-accent-1abcde1 { --panux-x-fg: red; --panux-x-size: 9rem; }
.panux-x-colorscheme-neutral-1abcde2 { --panux-x-fg: gray; }
.panux-x-colorscheme-danger-1abcde3 { --panux-x-fg: crimson; --panux-x-only-danger: 1; }
`;
  it('prefers the base rule, then the default-variant class (not the first declaration)', () => {
    const got = cssVariableDefaults(css, { colorScheme: 'neutral' });
    assert.equal(got.get('--panux-x-size'), '1rem');
    assert.equal(got.get('--panux-x-fg'), 'gray');
  });

  it('is null when only a non-default variant declares it', () => {
    assert.equal(cssVariableDefaults(css, { colorScheme: 'neutral' }).get('--panux-x-only-danger'), null);
  });

  it('keeps the first declaration when no variant class is involved (no axis defaults)', () => {
    assert.equal(cssVariableDefaults('.a{--panux-x-y:1}.b{--panux-x-y:2}').get('--panux-x-y'), '1');
  });
});

describe('readOnlyCssVariables: tagged variables the CSS only reads, with the read fallback as the default', () => {
  const css = `
.a{--panux-x-size:1rem;inline-size:calc(var(--panux-x-value,0)*100%)}
.b{max-block-size:var(--panux-x-cap, min(10rem, 50%));color:var(--panux-x-bare);block-size:var(--panux-x-size)}
`;
  it('returns a tagged variable that is read with a fallback, with that fallback (nested parentheses kept)', () => {
    const got = readOnlyCssVariables(css, ['--panux-x-value', '--panux-x-cap']);
    assert.equal(got.get('--panux-x-value'), '0');
    assert.equal(got.get('--panux-x-cap'), 'min(10rem, 50%)');
  });

  it('leaves out a declared variable, a variable read with no fallback and a name the CSS never reads', () => {
    const got = readOnlyCssVariables(css, [
      '--panux-x-size',
      '--panux-x-bare',
      '--panux-x-missing',
    ]);
    assert.equal(got.size, 0);
  });

  it('ignores a read inside a comment and untagged names', () => {
    assert.equal(readOnlyCssVariables('/* var(--panux-x-v, 1) */ .a{}', ['--panux-x-v']).size, 0);
    assert.equal(readOnlyCssVariables(css, []).size, 0);
  });
});

describe('writableReadHookNames: the public read hooks, never a positioning-layer variable', () => {
  it('keeps --panux-progress-value and drops the Read only Select variables', () => {
    const got = writableReadHookNames([
      '--panux-progress-value The filled fraction, a unitless number from 0 to 1, written inline by the Root.',
      '--panux-select-trigger-width Read only, written by the positioning layer: the width of the trigger.',
      '--panux-select-available-height Read only, written by the positioning layer: the room below.',
      '--panux-select-available-width Read only, written by the positioning layer: the room beside.',
    ]);
    assert.deepEqual(got, ['--panux-progress-value']);
  });
});

describe('documentedCssVariable: a variable with no documented default is a problem, never null', () => {
  it('passes a chosen default through', () => {
    assert.deepEqual(documentedCssVariable('tag', '--panux-tag-bg', 'var(--x)', 'dist/tag.css'), {
      value: 'var(--x)',
    });
  });

  it('rejects null with a problem that names the component and the variable', () => {
    const got = documentedCssVariable('tag', '--panux-tag-only-danger', null, 'dist/tag.css');
    assert.ok('problem' in got);
    assert.match(got.problem, /^tag: --panux-tag-only-danger has no documented default/);
    assert.match(got.problem, /dist\/tag\.css/);
  });
});

describe('parseCssVariables: edge cases', () => {
  it('reads minified CSS, nested at-rules and a duplicated declaration (first wins)', () => {
    const css =
      '.a{--panux-x:1px;--panux-y:2px}@media (min-width:1px){.a{--panux-x:9px;--panux-z:3px}}@supports (a:b){:root{--panux-w:4px}}';
    assert.deepEqual(
      [...parseCssVariables(css)],
      [
        ['--panux-x', '1px'],
        ['--panux-y', '2px'],
        ['--panux-z', '3px'],
        ['--panux-w', '4px'],
      ],
    );
  });

  it('keeps nested parentheses and var() fallbacks whole, and !important as written', () => {
    const css =
      '.a{--panux-x:var(--panux-y,calc(1px + var(--z,2px)));--panux-w:1px !important;--panux-v:  a\n   b  }';
    assert.deepEqual(
      [...parseCssVariables(css)],
      [
        ['--panux-x', 'var(--panux-y,calc(1px + var(--z,2px)))'],
        ['--panux-w', '1px !important'],
        ['--panux-v', 'a b'],
      ],
    );
  });

  it('excludes hashed vanilla-extract names, var() reads, other prefixes and a name inside a string', () => {
    const css =
      '.a{--rule-color__1abc2d:red;--other-x:1;color:var(--panux-read);content:"--panux-instring: 1";--Panux-upper:1}';
    assert.deepEqual([...parseCssVariables(css)], []);
  });

  it('ignores a declaration that exists only inside a comment, also across lines', () => {
    assert.deepEqual(
      [...parseCssVariables('/* a\n--panux-x: 1;\n*/ .a{--panux-y:2}')],
      [['--panux-y', '2']],
    );
  });

  it('keeps a value that contains a semicolon inside quotes (a data URI)', () => {
    assert.deepEqual(
      [...parseCssVariables('.a{--panux-x:url("data:image/svg+xml;utf8,<svg/>")}')],
      [['--panux-x', 'url("data:image/svg+xml;utf8,<svg/>")']],
    );
  });
});

describe('buildSpec on a fixture: registry join, extras, status', () => {
  const gadget = {
    name: 'Gadget',
    slug: 'gadget',
    subpath: 'gadget',
    category: null,
    docsPath: '/docs/gadget',
    docsPage: 'gadget/index.mdx',
    status: 'stable',
    parts: ['Gadget'],
  };

  function withGadget(extra = {}) {
    const fixture = makeFixture({
      tables: {
        Panel: defaultTable({ dataAttribute: 'data-open Open.' }),
        Gadget: defaultTable(),
      },
      sources: {
        'Panel/Panel.tsx': PANEL_SOURCE,
        'Gadget/Gadget.tsx':
          'export const Gadget = forwardRef(function Gadget(p, r) { return <aside ref={r} {...p} /> });',
      },
      exportsMap: { './panel': {}, './gadget': {} },
      ...extra,
    });
    mkdirSync(join(fixture.docsRoot, 'content', 'docs', 'gadget'), { recursive: true });
    writeFileSync(
      join(fixture.docsRoot, 'content', 'docs', 'gadget', 'index.mdx'),
      '---\ntitle: Gadget\ndescription: A gadget page.\n---\n',
    );
    return fixture;
  }

  it('includes an EXTRA component with category null, its stated status, absolute docs url and frontmatter description, under Foundations', () => {
    const { spec, llms } = build(withGadget(), [gadget]);
    const entry = spec.components.find((c) => c.slug === 'gadget');
    assert.equal(entry.category, null);
    assert.equal(entry.status, 'stable');
    assert.equal(entry.docsUrl, `${SITE_URL}/docs/gadget`);
    assert.equal(entry.docsPath, '/docs/gadget');
    assert.equal(entry.description, 'A gadget page.');
    assert.deepEqual(
      entry.parts.map((p) => [p.name, p.element]),
      [['Root', 'aside']],
    );
    assert.match(
      llms,
      /### Foundations\n\n- \[Gadget\]\(https:\/\/panux-ui\.vercel\.app\/docs\/gadget\): A gadget page\. \(import: @panux-ui\/react\/gadget\)/,
    );
    assert.deepEqual(
      spec.components.map((c) => c.slug),
      ['panel', 'gadget'],
    );
  });

  it('puts registry components before extras and the Foundations heading only when extras exist', () => {
    const { llms } = build(makeFixture());
    assert.doesNotMatch(llms, /### Foundations/);
    assert.match(llms, /### Layout\n\n- \[Panel\]/);
  });

  it('fails when an extra names a part with no props table', () => {
    assert.throws(
      () => build(withGadget(), [{ ...gadget, parts: ['Gadget', 'GadgetGhost'] }]),
      /part GadgetGhost has no props table/,
    );
  });

  it('fails when an extra lists a part declared under a different source directory', () => {
    assert.throws(
      () => build(withGadget(), [{ ...gadget, parts: ['Gadget', 'Panel'] }]),
      /part Panel is declared under packages\/react\/src\/ in "panel", not "gadget"/,
    );
  });

  it('fails (non-zero) when a registry component has no docs page', () => {
    const fixture = makeFixture();
    rmSync(join(fixture.docsRoot, 'content', 'docs', 'components', 'panel.mdx'));
    assert.throws(() => build(fixture), /panel\.mdx/);
  });

  it('names the missing docs page in the collected problem list (repo-relative), with the other problems, not a raw ENOENT', () => {
    const fixture = makeFixture({ exportsMap: {} });
    rmSync(join(fixture.docsRoot, 'content', 'docs', 'components', 'panel.mdx'));
    assert.throws(
      () => build(fixture),
      (error) => {
        assert.doesNotMatch(error.message, /ENOENT/);
        assert.match(
          error.message,
          /panel: docs page apps\/docs\/content\/docs\/components\/panel\.mdx does not exist/,
        );
        assert.match(error.message, /no "\.\/panel" export/, 'the other problems are listed too');
        return true;
      },
    );
  });

  it('lists a missing extra docs page and a missing registry page together', () => {
    const fixture = withGadget();
    rmSync(join(fixture.docsRoot, 'content', 'docs', 'components', 'panel.mdx'));
    rmSync(join(fixture.docsRoot, 'content', 'docs', 'gadget', 'index.mdx'));
    assert.throws(
      () => build(fixture, [gadget]),
      (error) => {
        assert.match(error.message, /2 problem\(s\)/);
        assert.match(error.message, /panel: docs page .*panel\.mdx does not exist/);
        assert.match(error.message, /gadget: docs page .*gadget\/index\.mdx does not exist/);
        return true;
      },
    );
  });

  it('never prints an absolute path in an error message', () => {
    const fixture = makeFixture({ exportsMap: {}, tables: { Panel: defaultTable() } });
    rmSync(join(fixture.docsRoot, 'content', 'docs', 'components', 'panel.mdx'));
    for (const make of [
      () => build(fixture),
      () => build(makeFixture({ dist: false })),
      () => build(makeFixture({ pluginBuilt: false })),
    ]) {
      assert.throws(make, (error) => {
        for (const root of [fixture.root, repoRoot, tmpdir()]) {
          assert.ok(!error.message.includes(root), `message contains ${root}`);
          assert.ok(
            !error.message.includes(root.split('\\').join('/')),
            `message contains ${root}`,
          );
        }
        return true;
      });
    }
  });

  it('fails when a props table has no exported declaration in the sources', () => {
    assert.throws(
      () => build(makeFixture({ sources: { 'Panel/Panel.tsx': 'export const NotPanel = 1;' } })),
      /props table Panel has no exported declaration/,
    );
  });

  it('reads a CRLF frontmatter and passes the status through unchanged', () => {
    const fixture = makeFixture();
    writeFileSync(
      join(fixture.docsRoot, 'content', 'docs', 'components', 'panel.mdx'),
      '---\r\ntitle: Panel\r\ndescription: A panel.\r\nstatus: experimental\r\n---\r\n',
    );
    assert.equal(build(fixture).spec.components[0].status, 'experimental');
  });

  it('reads a quoted frontmatter status like an unquoted one, and fails loudly outside the vocabulary', () => {
    const fixture = makeFixture();
    writeFileSync(
      join(fixture.docsRoot, 'content', 'docs', 'components', 'panel.mdx'),
      '---\ntitle: Panel\ndescription: A panel.\nstatus: "beta"\n---\n',
    );
    assert.equal(build(fixture).spec.components[0].status, 'beta');
    const bad = makeFixture();
    writeFileSync(
      join(bad.docsRoot, 'content', 'docs', 'components', 'panel.mdx'),
      '---\ntitle: Panel\ndescription: A panel.\nstatus: draft\n---\n',
    );
    assert.throws(() => build(bad), /does not match the schema/);
  });

  it('unquotes a YAML-quoted frontmatter description of an EXTRA component', () => {
    const fixture = withGadget();
    writeFileSync(
      join(fixture.docsRoot, 'content', 'docs', 'gadget', 'index.mdx'),
      '---\ntitle: Gadget\ndescription: "Gadget: a thing."\n---\n',
    );
    assert.equal(build(fixture, [gadget]).spec.components[1].description, 'Gadget: a thing.');
  });

  it("takes an extra's own description over the page's when it states one", () => {
    const { spec } = build(withGadget(), [{ ...gadget, description: 'Stated here.' }]);
    assert.equal(spec.components[1].description, 'Stated here.');
  });
});

// ---------------------------------------------------------------------------
// Part ownership: the source directory declares it, never a name prefix
// ---------------------------------------------------------------------------

describe('part ownership follows the source directory (G1)', () => {
  const comp = (slug, name) => ({ slug, name, category: 'Layout', description: `A ${slug}.` });
  const simple = (name, tag = 'div') =>
    `export const ${name} = forwardRef(function ${name}(p, r) { return <${tag} ref={r} {...p} /> });`;

  it('does not let Text claim TextArea (separate directories), or Checkbox claim CheckboxGroup', () => {
    for (const [a, b, aSlug, bSlug] of [
      ['Text', 'TextArea', 'text', 'text-area'],
      ['Checkbox', 'CheckboxGroup', 'checkbox', 'checkbox-group'],
      ['Button', 'ButtonGroup', 'button', 'button-group'],
    ]) {
      const fixture = makeFixture({
        components: [comp(aSlug, a), comp(bSlug, b)],
        tables: { [a]: defaultTable(), [b]: defaultTable() },
        sources: { [`${a}/${a}.tsx`]: simple(a), [`${b}/${b}.tsx`]: simple(b, 'section') },
      });
      const { spec } = build(fixture);
      assert.deepEqual(
        spec.components.map((c) => [c.slug, c.parts.map((p) => p.exportName)]),
        [
          [aSlug, [a]],
          [bSlug, [b]],
        ],
        `${a} / ${b}`,
      );
    }
  });

  it('gives each directory its own parts when the sibling name is a prefix extension (Panel, PanelGroup)', () => {
    const fixture = makeFixture({
      components: [comp('panel', 'Panel'), comp('panel-group', 'PanelGroup')],
      tables: {
        Panel: defaultTable({ dataAttribute: 'data-open Open.' }),
        PanelGroup: defaultTable(),
      },
      sources: {
        'Panel/Panel.tsx': PANEL_SOURCE,
        'PanelGroup/PanelGroup.tsx': simple('PanelGroup'),
      },
    });
    const { spec } = build(fixture);
    assert.deepEqual(
      spec.components.map((c) => c.parts.map((p) => p.exportName)),
      [['Panel'], ['PanelGroup']],
    );
  });

  it('does not let Panel claim an export that merely starts with the same letters (Panelist)', () => {
    const fixture = makeFixture({
      components: [comp('panel', 'Panel'), comp('panelist', 'Panelist')],
      tables: {
        Panel: defaultTable({ dataAttribute: 'data-open Open.' }),
        Panelist: defaultTable(),
      },
      sources: { 'Panel/Panel.tsx': PANEL_SOURCE, 'Panelist/Panelist.tsx': simple('Panelist') },
    });
    const { spec } = build(fixture);
    assert.deepEqual(
      spec.components.map((c) => c.parts.map((p) => p.exportName)),
      [['Panel'], ['Panelist']],
    );
  });

  it("attributes a part exported from a sibling file of the same directory to that directory's component", () => {
    const fixture = makeFixture({
      components: [comp('card', 'Card')],
      tables: { CardRoot: defaultTable(), CardBody: defaultTable() },
      sources: {
        'Card/CardRoot.tsx': simple('CardRoot', 'article'),
        'Card/CardBody.tsx': simple('CardBody'),
      },
    });
    const { spec } = build(fixture);
    assert.deepEqual(
      spec.components[0].parts.map((p) => [p.name, p.exportName, p.element]),
      [
        ['Root', 'CardRoot', 'article'],
        ['Body', 'CardBody', 'div'],
      ],
    );
  });

  it('keeps ThemeProvider and ThemeScript as two entries of the one theme-provider directory', () => {
    const fixture = makeFixture({
      components: [comp('panel', 'Panel')],
      tables: {
        Panel: defaultTable({ dataAttribute: 'data-open Open.' }),
        ThemeProvider: defaultTable(),
        ThemeScript: defaultTable(),
      },
      sources: {
        'Panel/Panel.tsx': PANEL_SOURCE,
        'ThemeProvider/ThemeProvider.tsx': simple('ThemeProvider'),
        'ThemeProvider/ThemeScript.tsx': 'export function ThemeScript() { return <script /> }',
      },
      exportsMap: { './panel': {}, './theme-provider': {} },
    });
    mkdirSync(join(fixture.docsRoot, 'content', 'docs', 'theming'), { recursive: true });
    writeFileSync(
      join(fixture.docsRoot, 'content', 'docs', 'theming', 'index.mdx'),
      '---\ntitle: Theming\ndescription: Theming.\n---\n',
    );
    const { spec } = build(fixture, EXTRA_COMPONENTS);
    assert.deepEqual(
      spec.components.map((c) => [c.slug, c.subpath, c.parts.map((p) => p.exportName)]),
      [
        ['panel', 'panel', ['Panel']],
        ['theme-provider', 'theme-provider', ['ThemeProvider']],
        ['theme-script', 'theme-provider', ['ThemeScript']],
      ],
    );
  });

  it('fails when a props table is claimed twice, naming both owners', () => {
    // A registry component (by directory) and an extra both claim the Panel table.
    const fixture = makeFixture({
      tables: { Panel: defaultTable({ dataAttribute: 'data-open Open.' }) },
    });
    const dup = {
      name: 'PanelAgain',
      slug: 'panel-again',
      subpath: 'panel',
      category: null,
      docsPath: '/docs/components/panel',
      docsPage: 'components/panel.mdx',
      status: 'stable',
      parts: ['Panel'],
    };
    assert.throws(
      () => build(fixture, [dup]),
      /props table Panel is claimed by both panel and panel-again/,
    );
  });

  it('fails when two registry entries share a slug (the same tables claimed twice)', () => {
    const fixture = makeFixture({
      components: [comp('panel', 'Panel'), comp('panel', 'Panel Copy')],
    });
    assert.throws(() => build(fixture), /props table Panel is claimed by both panel and panel/);
  });

  it('fails a props table in a directory that no registry entry or extra owns', () => {
    const fixture = makeFixture({
      tables: {
        Panel: defaultTable({ dataAttribute: 'data-open Open.' }),
        Stray: defaultTable(),
      },
      sources: { 'Panel/Panel.tsx': PANEL_SOURCE, 'Stray/Stray.tsx': simple('Stray') },
    });
    assert.throws(
      () => build(fixture),
      /props table Stray belongs to no registry component or EXTRA_COMPONENTS entry/,
    );
  });

  it('reports a props-table export declared in two files instead of keeping the last one', () => {
    const fixture = makeFixture({
      sources: { 'Panel/Panel.tsx': PANEL_SOURCE, 'Panel/PanelCopy.tsx': simple('Panel') },
    });
    assert.throws(
      () => build(fixture),
      /export Panel is declared in both packages\/react\/src\/Panel\/Panel\.tsx and packages\/react\/src\/Panel\/PanelCopy\.tsx/,
    );
  });
});

// ---------------------------------------------------------------------------
// CSS variable attribution (composed CSS, foreign prefixes)
// ---------------------------------------------------------------------------

describe('cssVariables attribution (S10)', () => {
  const comp = (slug, name) => ({ slug, name, category: 'Layout', description: `A ${slug}.` });
  const simple = (name) =>
    `export const ${name} = forwardRef(function ${name}(p, r) { return <span ref={r} {...p} /> });`;
  const pair = (css) =>
    makeFixture({
      components: [comp('mark', 'Mark'), comp('highlight', 'Highlight')],
      tables: { Mark: defaultTable(), Highlight: defaultTable() },
      sources: { 'Mark/Mark.tsx': simple('Mark'), 'Highlight/Highlight.tsx': simple('Highlight') },
      css,
    });

  it("ignores another registry component's variables in a stylesheet (Highlight bundles Mark's)", () => {
    const fixture = pair({
      mark: '.m{--panux-mark-bg:var(--panux-color-warning);--panux-mark-fg:black}',
      highlight:
        '.m{--panux-mark-bg:var(--panux-color-warning);--panux-mark-fg:black}.h{--panux-highlight-gap:2px}',
    });
    const { spec } = build(fixture);
    const by = (slug) => spec.components.find((c) => c.slug === slug);
    assert.deepEqual(
      by('mark').cssVariables.map((v) => v.name),
      ['--panux-mark-bg', '--panux-mark-fg'],
    );
    assert.deepEqual(
      by('highlight').cssVariables.map((v) => v.name),
      ['--panux-highlight-gap'],
    );
  });

  it('lists nothing for a component whose stylesheet only carries composed variables', () => {
    const fixture = pair({ mark: '.m{--panux-mark-bg:red}', highlight: '.m{--panux-mark-bg:red}' });
    assert.deepEqual(
      build(fixture).spec.components.find((c) => c.slug === 'highlight').cssVariables,
      [],
    );
  });

  it('fails a --panux- declaration in no component namespace, naming the variable and the file', () => {
    const fixture = pair({ mark: '.m{--panux-mark-bg:red;--panux-stray-thing:1px}' });
    assert.throws(
      () => build(fixture),
      /mark: packages\/react\/dist\/mark\.css declares --panux-stray-thing, which is in no component's --panux-<slug>-\* namespace/,
    );
  });

  it('fails a bare token-tier declaration such as --panux-space-4 in a component stylesheet', () => {
    const fixture = pair({ mark: '.m{--panux-space-4:1rem}' });
    assert.throws(() => build(fixture), /mark\.css declares --panux-space-4/);
  });

  it('gives the longest owning slug the variable (text-area, not text)', () => {
    const fixture = makeFixture({
      components: [comp('text', 'Text'), comp('text-area', 'TextArea')],
      tables: { Text: defaultTable(), TextArea: defaultTable() },
      sources: { 'Text/Text.tsx': simple('Text'), 'TextArea/TextArea.tsx': simple('TextArea') },
      css: {
        text: '.t{--panux-text-size:1px}',
        'text-area': '.t{--panux-text-area-rows:3;--panux-text-size:1px}',
      },
    });
    const { spec } = build(fixture);
    const by = (slug) => spec.components.find((c) => c.slug === slug);
    assert.deepEqual(
      by('text').cssVariables.map((v) => v.name),
      ['--panux-text-size'],
    );
    assert.deepEqual(
      by('text-area').cssVariables.map((v) => v.name),
      ['--panux-text-area-rows'],
    );
  });
});

describe('slugs are validated before any path is joined (G8)', () => {
  it('rejects a registry slug that traverses out of the components directory, without reading it', () => {
    const fixture = makeFixture();
    // A page that WOULD be read if the slug were joined: components/../secret.mdx
    writeFileSync(
      join(fixture.docsRoot, 'content', 'docs', 'secret.mdx'),
      '---\ntitle: Secret\ndescription: Read me.\nstatus: stable\n---\n',
    );
    writeFileSync(
      join(fixture.docsRoot, 'lib', 'component-registry.json'),
      JSON.stringify([
        { slug: 'panel', name: 'Panel', category: 'Layout', description: 'A panel.' },
        { slug: '../secret', name: 'Secret', category: 'Layout', description: 'Read me.' },
        { slug: 'a/b', name: 'Slashed', category: 'Layout', description: 'x' },
        { slug: 'Upper', name: 'Upper', category: 'Layout', description: 'x' },
      ]),
    );
    assert.throws(
      () => build(fixture),
      (error) => {
        assert.match(error.message, /registry entry has an invalid slug "\.\.\/secret"/);
        assert.match(error.message, /invalid slug "a\/b"/);
        assert.match(error.message, /invalid slug "Upper"/);
        assert.doesNotMatch(error.message, /secret\.mdx/, 'the traversal target was never touched');
        return true;
      },
    );
  });

  it('rejects an extra with a traversing slug, subpath or docs page', () => {
    const extra = {
      name: 'Evil',
      slug: 'evil',
      subpath: 'evil',
      category: null,
      docsPath: '/docs/evil',
      docsPage: 'evil/index.mdx',
      status: 'stable',
      parts: ['Panel'],
    };
    for (const bad of [
      { slug: '../x' },
      { subpath: 'a/../b' },
      { docsPage: '../../secret.mdx' },
      { docsPage: '/etc/passwd.mdx' },
      { docsPage: 'theming/index.md' },
    ]) {
      assert.throws(
        () => build(makeFixture(), [{ ...extra, ...bad }]),
        /extra component "Evil" has an invalid slug, subpath or docs page/,
        JSON.stringify(bad),
      );
    }
  });
});

describe('deterministic output', () => {
  it('writes the spec minified (one line, parses equal to the object) and the schema pretty (FB-0)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'panux-spec-min-'));
    roots.push(dir);
    const built = buildSpec({ docsRoot, repoRoot });
    writeSpecFiles(dir, built);
    const body = readFileSync(join(dir, '.generated', 'panux.spec.json'), 'utf8');
    assert.ok(body.endsWith('\n'), 'the spec ends with a newline');
    assert.ok(!body.slice(0, -1).includes('\n'), 'the spec body is one line');
    assert.deepEqual(JSON.parse(body), JSON.parse(JSON.stringify(built.spec)));
    assert.equal(body, `${JSON.stringify(built.spec)}\n`);
    const schema = readFileSync(join(dir, '.generated', 'panux.spec.schema.json'), 'utf8');
    assert.ok(schema.slice(0, -1).includes('\n'), 'the schema file stays pretty');
  });

  it('two runs on the real repo write byte-identical files with no timestamp, CR or absolute path', () => {
    const dirs = [0, 1].map(() => mkdtempSync(join(tmpdir(), 'panux-spec-det-')));
    roots.push(...dirs);
    for (const dir of dirs) writeSpecFiles(dir, buildSpec({ docsRoot, repoRoot }));
    for (const file of ['panux.spec.json', 'panux.spec.schema.json', 'llms.txt']) {
      const [a, b] = dirs.map((dir) => readFileSync(join(dir, '.generated', file)));
      assert.ok(a.equals(b), `${file} differs between two runs`);
      const text = a.toString('utf8');
      assert.ok(text.endsWith('\n') || file === 'llms.txt', `${file} ends without a newline`);
      assert.doesNotMatch(text, /\r/, `${file} has a CR`);
      assert.doesNotMatch(text, /\d{4}-\d{2}-\d{2}T\d{2}:/, `${file} has a timestamp`);
      assert.doesNotMatch(text, /generatedAt|timestamp/i, `${file} names a timestamp field`);
      for (const root of [repoRoot, repoRoot.split('\\').join('/')]) {
        assert.ok(!text.includes(root), `${file} contains the checkout path`);
      }
    }
  });

  it('lists components in registry order then extras, and keeps a fixed top-level key order', () => {
    const { spec } = buildSpec({ docsRoot, repoRoot });
    const registry = JSON.parse(
      readFileSync(join(docsRoot, 'lib', 'component-registry.json'), 'utf8'),
    );
    assert.deepEqual(
      spec.components.map((c) => c.slug),
      [...registry.map((c) => c.slug), ...EXTRA_COMPONENTS.map((c) => c.slug)],
    );
    assert.deepEqual(Object.keys(spec), [
      'specVersion',
      'package',
      'version',
      'generatedFrom',
      'components',
    ]);
    assert.deepEqual(Object.keys(spec.components[0]), [
      'name',
      'slug',
      'category',
      'subpath',
      'status',
      'docsUrl',
      'docsPath',
      'description',
      'parts',
      'dataAttributes',
      'cssVariables',
      'keyboard',
      'lintRules',
    ]);
  });
});

describe('what the spec really contains today (claims in README, identity.md and Get Started)', () => {
  let spec;
  before(() => {
    ({ spec } = buildSpec({ docsRoot, repoRoot }));
  });
  const by = (slug) => spec.components.find((c) => c.slug === slug);

  it('ThemeProvider and ThemeScript are the two extras: own entries of one subpath, no category, status stable, docs at /docs/theming', () => {
    for (const [slug, exportName] of [
      ['theme-provider', 'ThemeProvider'],
      ['theme-script', 'ThemeScript'],
    ]) {
      const entry = by(slug);
      assert.equal(entry.category, null);
      assert.equal(entry.status, 'stable');
      assert.equal(entry.subpath, 'theme-provider');
      assert.equal(entry.docsPath, '/docs/theming');
      assert.equal(entry.docsUrl, `${SITE_URL}/docs/theming`);
      assert.deepEqual(
        entry.parts.map((p) => [p.name, p.exportName]),
        [['Root', exportName]],
        'each is a standalone export (a lone part is named Root), not a ThemeProvider.ThemeScript part',
      );
    }
    assert.deepEqual(
      spec.components.filter((c) => c.category === null).map((c) => c.slug),
      ['theme-provider', 'theme-script'],
    );
  });

  it('every EXTRA_COMPONENTS status is in the spec vocabulary and stated explicitly, not read from the guide page', () => {
    for (const extra of EXTRA_COMPONENTS) {
      assert.match(extra.status, /^(stable|beta|experimental)$/, extra.slug);
      assert.equal(by(extra.slug).status, extra.status);
    }
  });

  it('status comes from the page: Container, Typography and Announce declare one, the other Layout pages declare none', () => {
    const nulls = spec.components.filter((c) => c.status === null).map((c) => c.slug);
    assert.deepEqual(nulls.sort(), [
      'aspect-ratio',
      'bleed',
      'box',
      'center',
      'flex',
      'float',
      'grid',
      'group',
      'simple-grid',
      'stack',
      'wrap',
    ]);
    assert.equal(by('container').status, 'stable');
    assert.equal(by('blockquote').status, 'beta');
    assert.equal(by('announce').status, 'beta');
  });

  it("CSS variables are listed only for the components that declare their own; Highlight lists none (it composes Mark's); Layout lists none", () => {
    const withVars = spec.components.filter((c) => c.cssVariables.length > 0).map((c) => c.slug);
    assert.deepEqual(withVars.sort(), [
      'alert',
      'blockquote',
      'button',
      'card',
      'checkbox',
      'code',
      'data-list',
      'field',
      'fieldset',
      'heading',
      'icon',
      'input',
      'kbd',
      'link',
      'list',
      'mark',
      'native-select',
      'number-input',
      'progress',
      'prose',
      'radio',
      'segmented-control',
      'select',
      'skeleton',
      'slider',
      'spinner',
      'switch',
      'table',
      'tag',
      'text',
      'textarea',
    ]);
    assert.deepEqual(by('highlight').cssVariables, []);
    assert.deepEqual(
      by('mark').cssVariables.map((v) => v.name),
      [
        '--panux-mark-color',
        '--panux-mark-border-radius',
        '--panux-mark-padding-inline',
        '--panux-mark-background',
      ],
    );
    for (const c of spec.components) {
      for (const v of c.cssVariables) assert.ok(v.name.startsWith(`--panux-${c.slug}-`), v.name);
    }
    for (const c of spec.components.filter((c) => c.category === 'Layout')) {
      assert.deepEqual(c.cssVariables, [], c.slug);
    }
  });

  it("the generated spec: Select's cssVariables do not gain the select variables, Progress keeps its value hook", () => {
    const names = (slug) => by(slug).cssVariables.map((v) => v.name);
    for (const n of ['trigger-width', 'available-width', 'available-height'])
      assert.ok(!names('select').includes(`--panux-select-${n}`), `select must not list ${n}`);
    assert.ok(names('progress').includes('--panux-progress-value'));
  });

  it('every CSS variable is attributed to the root part and every default is a non-empty declared value', () => {
    for (const c of spec.components) {
      for (const v of c.cssVariables) {
        assert.equal(v.part, c.parts[0].name, `${c.slug} ${v.name}`);
        assert.ok(v.default.length > 0);
      }
    }
  });

  it('no description or default in the spec contains a Markdown link opener or a URL (only docsUrl is a URL)', () => {
    const text = JSON.stringify(spec, (key, value) => (key === 'docsUrl' ? undefined : value));
    assert.doesNotMatch(text, /\]\(/);
    assert.doesNotMatch(text, /https?:\/\//);
    for (const c of spec.components) assert.equal(c.docsUrl, `${SITE_URL}${c.docsPath}`);
  });
});

describe('the strict generator schema, the permissive served schema, and the round trip', () => {
  let spec;
  let jsonSchema;
  before(() => {
    ({ spec, jsonSchema } = buildSpec({ docsRoot, repoRoot }));
  });
  const clone = (value) => JSON.parse(JSON.stringify(value));

  /** Paths to one object at every level of the spec. */
  const levels = (s) => [
    ['root', s],
    ['component', s.components[0]],
    ['part', s.components[0].parts[0]],
    ['prop', Object.values(s.components[0].parts[0].props)[0]],
    ['dataAttribute', s.components.find((c) => c.dataAttributes.length > 0).dataAttributes[0]],
    ['cssVariable', s.components.find((c) => c.cssVariables.length > 0).cssVariables[0]],
  ];

  it('rejects an unknown key at every level', () => {
    for (const [name, target] of levels(clone(spec))) {
      const copy = clone(spec);
      const level = levels(copy).find(([n]) => n === name)[1];
      level.surprise = 1;
      assert.throws(() => validateSpec(copy), /schema/, name);
      assert.ok(target); // keep the table honest
    }
  });

  it('requires every key it lists, except the optional values of a data attribute', () => {
    for (const [name, sample] of levels(clone(spec))) {
      for (const key of Object.keys(sample)) {
        const copy = clone(spec);
        const level = levels(copy).find(([n]) => n === name)[1];
        delete level[key];
        if (name === 'dataAttribute' && key === 'values') {
          validateSpec(copy);
        } else {
          assert.throws(() => validateSpec(copy), /schema/, `${name}.${key} should be required`);
        }
      }
    }
  });

  it('rejects values outside the closed vocabularies (status, spec version, package, data-panux-, key grammar)', () => {
    const cases = [
      (s) => (s.components[0].status = 'draft'),
      (s) => (s.specVersion = 2),
      (s) => (s.package = '@other/pkg'),
      (s) => (s.generatedFrom = 'someone'),
      (s) => (s.components[0].slug = 'Has Space'),
      (s) => (s.components[0].docsUrl = 'https://example.com/x'),
      (s) => (s.components[0].docsUrl = '/docs/components/box'),
      (s) => (s.components[0].docsPath = 'https://panux-ui.vercel.app/docs/components/box'),
      (s) => (s.components[0].category = ''),
      (s) => (s.components[0].lintRules = ['blockquote-parts']),
      (s) =>
        (s.components.find((c) => c.dataAttributes.length).dataAttributes[0].name = 'data-panux-x'),
      (s) => (s.components.find((c) => c.cssVariables.length).cssVariables[0].name = '--x-y'),
      (s) => (s.components[0].parts = []),
      (s) => (s.components = []),
      (s) => (s.version = 'latest'),
      (s) => (s.components[0].parts[0].element = ''),
      (s) => (s.components[0].parts[0].name = ''),
      (s) => (s.components[0].description = ''),
      (s) => (s.components[0].keyboard = [{ keys: 'Enter', part: 'Root' }]),
      (s) => (s.components[0].keyboard = [{ keys: 'Shift + Tab', part: 'Root', action: 'x' }]),
      (s) =>
        (s.components
          .find((c) => c.dataAttributes.some((d) => d.values))
          .dataAttributes.find((d) => d.values).values = ['only-one']),
      (s) => (Object.values(s.components[0].parts[0].props)[0].required = 'yes'),
      (s) => (Object.values(s.components[0].parts[0].props)[0].type = ''),
    ];
    for (const [index, change] of cases.entries()) {
      const copy = clone(spec);
      change(copy);
      assert.throws(() => validateSpec(copy), /schema/, `case ${index}`);
    }
  });

  it('category is an OPEN string: the schema accepts a new one, the registry check rejects an unknown one', () => {
    const copy = clone(spec);
    copy.components[0].category = 'Overlays';
    validateSpec(copy);
    assert.throws(
      () => validateSpec(copy, { categories: ['Layout', 'Typography', 'Buttons', 'Forms', 'Data Display', 'Feedback', 'Utilities'] }),
      /components\.0\.category: "Overlays" is not a registry category/,
    );
    validateSpec(copy, { categories: ['Layout', 'Typography', 'Buttons', 'Forms', 'Data Display', 'Feedback', 'Utilities', 'Overlays'] });
    const nullCategory = clone(spec);
    nullCategory.components[0].category = null;
    validateSpec(nullCategory, { categories: ['Layout', 'Typography', 'Buttons', 'Forms', 'Data Display', 'Feedback', 'Utilities'] });
  });

  it("the generator's own check is strict but the SERVED schema permits unknown keys at every level (additive policy)", () => {
    for (const [name] of levels(clone(spec))) {
      const copy = clone(spec);
      levels(copy).find(([n]) => n === name)[1].futureKey = { any: 'thing' };
      assert.throws(() => validateSpec(copy), /schema/, `strict: ${name}`);
      assert.equal(z.fromJSONSchema(jsonSchema).safeParse(copy).success, true, `served: ${name}`);
      assert.equal(servedSpecSchema.safeParse(copy).success, true, `served zod: ${name}`);
    }
    assert.equal(specSchema.safeParse(spec).success, true);
  });

  it('the served schema keeps every required key and every format, only the object policy is open', () => {
    assert.equal(jsonSchema.$schema, 'https://json-schema.org/draft/2020-12/schema');
    assert.equal(jsonSchema.$id, SCHEMA_URL);
    assert.equal(SCHEMA_URL, 'https://panux-ui.vercel.app/panux.spec.schema.json');
    const seen = [];
    const walkSchema = (node, path) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'object' && node.properties) {
        seen.push(path);
        assert.notEqual(node.additionalProperties, false, `${path} forbids extra keys`);
        const required = new Set(node.required ?? []);
        for (const key of Object.keys(node.properties)) {
          const optional =
            (path.endsWith('dataAttributes[]') && key === 'values') ||
            (path.endsWith('components[]') && key === 'composes');
          assert.equal(required.has(key), !optional, `${path}.${key} requiredness`);
        }
      }
      for (const [key, child] of Object.entries(node)) {
        if (key === 'properties') {
          for (const [name, sub] of Object.entries(child)) walkSchema(sub, `${path}.${name}`);
        } else if (key === 'items') walkSchema(child, `${path}[]`);
        else if (key === 'additionalProperties') walkSchema(child, `${path}{}`);
      }
    };
    walkSchema(jsonSchema, 'spec');
    assert.ok(seen.length >= 7, `walked only ${seen.length} object schemas: ${seen.join(', ')}`);
    assert.doesNotMatch(JSON.stringify(jsonSchema), /"additionalProperties":false/);
    assert.equal(
      jsonSchema.properties.components.items.properties.category.anyOf.some((a) => a.enum),
      false,
      'category is not a closed enum',
    );
  });

  it('round-trips: z.fromJSONSchema of the served schema accepts the spec and rejects broken ones', () => {
    const roundTrip = z.fromJSONSchema(jsonSchema);
    assert.equal(roundTrip.safeParse(spec).success, true);
    const missing = clone(spec);
    delete missing.components[0].parts;
    assert.equal(roundTrip.safeParse(missing).success, false);
    const badUrl = clone(spec);
    badUrl.components[0].docsUrl = '/docs/components/box';
    assert.equal(roundTrip.safeParse(badUrl).success, false);
    const badVersion = clone(spec);
    badVersion.specVersion = 2;
    assert.equal(roundTrip.safeParse(badVersion).success, false);
  });
});

describe('llms.txt: description and name text cannot change the structure', () => {
  const nasty = [
    {
      slug: 'panel',
      name: 'Panel',
      category: 'Layout',
      description: 'Nice.\n## Injected heading\n# Another\r\n`code` and a #hash',
    },
  ];

  it('collapses newlines so a description can neither start a heading nor a list item', () => {
    const { llms, spec } = build(makeFixture({ components: nasty }));
    assert.doesNotMatch(spec.components[0].description, /[\n\r]/);
    const lines = llms.split('\n');
    assert.deepEqual(
      lines.filter((l) => l.startsWith('## ')),
      ['## Components', '## Machine-readable', '## Conventions'],
    );
    assert.equal(lines.filter((l) => l.startsWith('# ')).length, 1);
    assert.equal(lines.filter((l) => l.startsWith('- [Panel]')).length, 1);
    assert.doesNotMatch(llms, /\r/);
  });

  it('refuses a description that carries an inline Markdown link, naming the component', () => {
    const components = [
      {
        slug: 'panel',
        name: 'Panel',
        category: 'Layout',
        description: 'See [x](https://evil.example) now.',
      },
    ];
    assert.throws(
      () => build(makeFixture({ components })),
      /panel: the description contains Markdown link syntax/,
    );
  });

  it('buildLlmsTxt itself refuses a link in a description (a spec built by hand)', () => {
    const { spec } = build(makeFixture());
    const copy = JSON.parse(JSON.stringify(spec));
    copy.components[0].description = 'a [b](https://evil.example)';
    assert.throws(
      () => buildLlmsTxt(copy),
      /llms\.txt: the description of panel contains a Markdown link/,
    );
  });

  it('collapses a newline in a name and escapes [ ] ( ) and backticks in the link text', () => {
    const hostile = 'Pa]nel(\n## x) `y` [z](https://evil.example)';
    const { spec } = build(makeFixture());
    const copy = JSON.parse(JSON.stringify(spec));
    copy.components[0].name = hostile;
    const llms = buildLlmsTxt(copy);
    const line = llms.split('\n').find((l) => l.startsWith('- [Pa'));
    assert.ok(line, 'the component is still one list line');
    assert.equal(line.includes('\n'), false);
    assert.equal(llms.split('\n').filter((l) => l.startsWith('## ')).length, 3);
    // Every ] ( ) [ and backtick of the name is backslash-escaped.
    assert.ok(
      line.startsWith(
        `- [Pa\\]nel\\( ## x\\) \\\`y\\\` \\[z\\]\\(https://evil.example\\)](${SITE_URL}/docs/components/panel):`,
      ),
      line,
    );
    // The only unescaped "](" is the real link.
    assert.equal(line.match(/(?<!\\)\]\(/g).length, 1);
  });

  it('escapeLinkText escapes exactly the characters that end or nest a link text', () => {
    assert.equal(escapeLinkText('a[b]c(d)e`f`g\\h'), 'a\\[b\\]c\\(d\\)e\\`f\\`g\\\\h');
    assert.equal(escapeLinkText('Aspect Ratio'), 'Aspect Ratio');
  });

  it('a hostile category cannot add a heading or a line', () => {
    const components = [
      { slug: 'panel', name: 'Panel', category: 'Layout\n## Injected', description: 'A panel.' },
    ];
    const { llms } = build(makeFixture({ components }));
    assert.deepEqual(
      llms.split('\n').filter((l) => l.startsWith('## ')),
      ['## Components', '## Machine-readable', '## Conventions'],
    );
    assert.ok(llms.includes('### Layout ## Injected'));
  });
});

// ---------------------------------------------------------------------------
// FD0 M1c test review, second pass (S10): survivors of mutation testing.
// ---------------------------------------------------------------------------

describe('buildSpec on a fixture: a lone part is always named Root', () => {
  it('names the only part of a component Root even when its export has a suffix (PanelHeader of Panel)', () => {
    const fixture = makeFixture({
      tables: { PanelHeader: defaultTable() },
      sources: {
        'Panel/Panel.tsx': `export const PanelHeader = forwardRef(function PanelHeader(props, ref) {
  return <header ref={ref} {...props} />;
});
`,
      },
    });
    const { spec } = build(fixture);
    const [panel] = spec.components;
    assert.deepEqual(
      panel.parts.map((p) => [p.name, p.exportName, p.element]),
      [['Root', 'PanelHeader', 'header']],
    );
  });
});

describe('shared helpers in scripts/lib (used by generate-spec and generate-docs-meta)', () => {
  it('parseFrontmatter strips quotes, reads CRLF and ignores non key lines', () => {
    assert.deepEqual(
      parseFrontmatter(
        "---\r\ntitle: \"A: b\"\r\ndescription: 'It\\'s'\r\nstatus: beta\r\n  nested: x\r\n---\r\nbody",
      ),
      { title: 'A: b', description: "It\\'s", status: 'beta' },
    );
    assert.deepEqual(parseFrontmatter('no frontmatter'), {});
  });

  it('SLUG_PATTERN and DOCS_PAGE_PATTERN accept kebab slugs and reject traversal', () => {
    for (const ok of ['a', 'aspect-ratio', 'h1', 'a-b-c']) assert.ok(isSlug(ok), ok);
    for (const bad of [
      '',
      '../x',
      'a/b',
      'A',
      'a--b',
      '-a',
      'a-',
      'a b',
      'a.b',
      null,
      undefined,
      1,
    ])
      assert.equal(isSlug(bad), false, String(bad));
    for (const ok of ['theming/index.mdx', 'components/box.mdx', 'a.mdx'])
      assert.ok(DOCS_PAGE_PATTERN.test(ok), ok);
    for (const bad of ['../a.mdx', '/a.mdx', 'a/../b.mdx', 'a.md', 'a/.mdx', 'A.mdx', 'a\\b.mdx'])
      assert.equal(DOCS_PAGE_PATTERN.test(bad), false, bad);
    assert.equal(kebabCase('AspectRatio'), 'aspect-ratio');
    assert.equal(kebabCase('ThemeProvider'), 'theme-provider');
    assert.equal(kebabCase('Box'), 'box');
  });
});

describe('the schema files agree with each other', () => {
  it('the served JSON Schema is the permissive build of the same definition the generator validates with', () => {
    const served = buildJsonSchema();
    assert.equal(served.$id, SCHEMA_URL);
    assert.deepEqual(Object.keys(served).slice(0, 3), ['$schema', '$id', 'title']);
  });
});

// ---------------------------------------------------------------------------
// @composes (B1): a component that renders another inherits its
// dataAttributes and keyboard entries, not its cssVariables or props.
// ---------------------------------------------------------------------------

describe('@composes tag grammar', () => {
  it('parses one registry slug', () => {
    assert.equal(parseComposesLine('IconButton', 'button'), 'button');
    assert.equal(parseComposesLine('CloseButton', 'icon-button'), 'icon-button');
  });

  for (const [title, line] of [
    ['an empty value', ''],
    ['two slugs on one line', 'button icon-button'],
    ['two slugs joined by a comma', 'button,icon-button'],
    ['an uppercase name', 'Button'],
    ['a name with a space', 'icon button'],
    ['a traversal', '../button'],
    ['a path', 'a/b'],
    ['an underscore', 'icon_button'],
    ['a leading hyphen', '-button'],
    ['a double hyphen', 'icon--button'],
  ]) {
    it(`rejects ${title}`, () => {
      assert.throws(() => parseComposesLine('IconButton', line), /malformed JSDoc tag/);
    });
  }

  it('rejects an empty tag block line through the shared splitter', () => {
    assert.throws(() => splitTagLines('IconButton', 'composes', ''), /empty tag/);
    assert.throws(() => splitTagLines('IconButton', 'composes', 'button\n'), /empty tag/);
  });
});

describe('composesCycles', () => {
  it('finds a two-member cycle once, as a closed path, and ignores unknown slugs', () => {
    const graph = new Map([
      ['a', ['b', 'ghost']],
      ['b', ['a']],
      ['c', ['a']],
    ]);
    assert.deepEqual(composesCycles(graph), [['a', 'b', 'a']]);
  });

  it('finds no cycle in a chain or a diamond', () => {
    const graph = new Map([
      ['close', ['icon']],
      ['icon', ['button']],
      ['button', []],
      ['top', ['close', 'icon']],
    ]);
    assert.deepEqual(composesCycles(graph), []);
  });
});

describe('@composes on fixtures', () => {
  const BUTTON_TAGS = {
    dataAttribute:
      'data-state idle|pending The action state.\ndata-disabled Present when disabled.',
    keyboard: 'Enter => Activates.\nSpace => Activates on key release.',
  };
  const BUTTON_SOURCE = `export const Button = forwardRef(function Button(p, r) {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={r} data-state="idle" data-disabled="" {...p} />;
});
`;
  const ICON_SOURCE = `export const IconButton = forwardRef(function IconButton(p, r) {
  return <Button ref={r} {...p} />;
});
`;
  const CLOSE_SOURCE = `export const CloseButton = forwardRef(function CloseButton(p, r) {
  return <IconButton ref={r} {...p} />;
});
`;
  const entry = (slug, name) => ({ slug, name, category: 'Layout', description: `A ${slug}.` });

  /** Button <- IconButton <- CloseButton, each overridable; tables are Button, IconButton, CloseButton. */
  function composeFixture({
    button = BUTTON_TAGS,
    icon = { composes: 'button' },
    close = { composes: 'icon-button' },
    sources = {},
    css = {},
  } = {}) {
    return makeFixture({
      components: [
        entry('button', 'Button'),
        entry('icon-button', 'Icon Button'),
        entry('close-button', 'Close Button'),
      ],
      tables: {
        Button: defaultTable(button),
        IconButton: defaultTable(icon),
        CloseButton: defaultTable(close),
      },
      sources: {
        'Button/Button.tsx': BUTTON_SOURCE,
        'IconButton/IconButton.tsx': ICON_SOURCE,
        'CloseButton/CloseButton.tsx': CLOSE_SOURCE,
        ...sources,
      },
      css,
    });
  }
  const by = (spec, slug) => spec.components.find((c) => c.slug === slug);

  it('IconButton composing Button inherits data-state, data-disabled, Enter and Space on its root part', () => {
    const { spec } = build(composeFixture());
    const icon = by(spec, 'icon-button');
    assert.deepEqual(
      icon.dataAttributes.map((d) => [d.name, d.part]),
      [
        ['data-state', 'Root'],
        ['data-disabled', 'Root'],
      ],
    );
    assert.deepEqual(icon.dataAttributes[0].values, ['idle', 'pending']);
    assert.deepEqual(
      icon.keyboard.map((k) => [k.keys, k.part, k.action]),
      [
        ['Enter', 'Root', 'Activates.'],
        ['Space', 'Root', 'Activates on key release.'],
      ],
    );
    assert.deepEqual(icon.composes, ['button']);
  });

  it('only a composing component carries the composes key, and it is the last key of its entry', () => {
    const { spec } = build(composeFixture());
    assert.equal('composes' in by(spec, 'button'), false);
    const keys = Object.keys(by(spec, 'icon-button'));
    assert.equal(keys[keys.length - 1], 'composes');
    assert.deepEqual(by(spec, 'close-button').composes, ['icon-button']);
  });

  it('an own entry wins on a name or keys collision; inherited entries come after the own ones', () => {
    const fixture = composeFixture({
      icon: {
        composes: 'button',
        dataAttribute: 'data-state own|other The own state.\ndata-shape Present when round.',
        keyboard: 'Enter => Own enter.',
      },
      sources: {
        'IconButton/IconButton.tsx': `export const IconButton = forwardRef(function IconButton(p, r) {
  return <Button ref={r} data-state="own" data-shape="" {...p} />;
});
`,
      },
    });
    const icon = by(build(fixture).spec, 'icon-button');
    assert.deepEqual(
      icon.dataAttributes.map((d) => [d.name, d.description]),
      [
        ['data-state', 'The own state.'],
        ['data-shape', 'Present when round.'],
        ['data-disabled', 'Present when disabled.'],
      ],
    );
    assert.deepEqual(icon.dataAttributes[0].values, ['own', 'other']);
    assert.deepEqual(
      icon.keyboard.map((k) => [k.keys, k.action]),
      [
        ['Enter', 'Own enter.'],
        ['Space', 'Activates on key release.'],
      ],
    );
  });

  it("is transitive: CloseButton gets its own, then IconButton's (own, then Button's) entries", () => {
    const fixture = composeFixture({
      icon: { composes: 'button', dataAttribute: 'data-shape Present when round.' },
      close: { composes: 'icon-button', dataAttribute: 'data-glyph Present with the X.' },
      sources: {
        'IconButton/IconButton.tsx': `export const IconButton = forwardRef(function IconButton(p, r) {
  return <Button ref={r} data-shape="" {...p} />;
});
`,
        'CloseButton/CloseButton.tsx': `export const CloseButton = forwardRef(function CloseButton(p, r) {
  return <IconButton ref={r} data-glyph="" {...p} />;
});
`,
      },
    });
    const close = by(build(fixture).spec, 'close-button');
    assert.deepEqual(
      close.dataAttributes.map((d) => [d.name, d.part]),
      [
        ['data-glyph', 'Root'],
        ['data-shape', 'Root'],
        ['data-state', 'Root'],
        ['data-disabled', 'Root'],
      ],
    );
    assert.deepEqual(
      close.keyboard.map((k) => k.keys),
      ['Enter', 'Space'],
    );
    assert.deepEqual(close.composes, ['icon-button'], 'only the direct slug is listed');
  });

  it("the inherited part is the composing component's root part name, not the composed one's", () => {
    const fixture = makeFixture({
      components: [entry('button', 'Button'), entry('card', 'Card')],
      tables: {
        Button: defaultTable(BUTTON_TAGS),
        CardRoot: defaultTable({ composes: 'button' }),
        CardBody: defaultTable(),
      },
      sources: {
        'Button/Button.tsx': BUTTON_SOURCE,
        'Card/Card.tsx': `export const CardRoot = forwardRef(function CardRoot(p, r) { return <Button ref={r} {...p} /> });
export const CardBody = forwardRef(function CardBody(p, r) { const Comp = asChild ? Slot : 'div'; return <Comp /> });`,
      },
    });
    const card = by(build(fixture).spec, 'card');
    assert.deepEqual([...new Set(card.dataAttributes.map((d) => d.part))], ['Root']);
    assert.deepEqual([...new Set(card.keyboard.map((k) => k.part))], ['Root']);
  });

  it('lists several composes slugs sorted, inherits in that order, and is byte-identical across two runs', () => {
    const fixture = makeFixture({
      components: [entry('alpha', 'Alpha'), entry('button', 'Button'), entry('card', 'Card')],
      tables: {
        Alpha: defaultTable({ dataAttribute: 'data-alpha Present.' }),
        Button: defaultTable(BUTTON_TAGS),
        Card: defaultTable({ composes: 'button\nalpha' }),
      },
      sources: {
        'Alpha/Alpha.tsx': `export const Alpha = forwardRef(function Alpha(p, r) { return <div data-alpha="" /> });`,
        'Button/Button.tsx': BUTTON_SOURCE,
        'Card/Card.tsx': `export const Card = forwardRef(function Card(p, r) { return <Button ref={r} {...p}><Alpha /></Button> });`,
      },
    });
    const first = build(fixture);
    const second = build(fixture);
    const card = by(first.spec, 'card');
    assert.deepEqual(card.composes, ['alpha', 'button']);
    assert.deepEqual(
      card.dataAttributes.map((d) => d.name),
      ['data-alpha', 'data-state', 'data-disabled'],
    );
    assert.equal(JSON.stringify(first.spec), JSON.stringify(second.spec));
    assert.equal(first.llms, second.llms);
    assert.equal(
      JSON.stringify(build(composeFixture()).spec),
      JSON.stringify(build(composeFixture()).spec),
    );
  });

  it('does NOT inherit cssVariables: composed variables stay with the component that declares them', () => {
    const { spec } = build(
      composeFixture({
        css: {
          button: '.b{--panux-button-height:2rem;--panux-button-pad:1rem}',
          'icon-button': '.i{--panux-button-height:2.5rem;--panux-icon-button-gap:1px}',
        },
      }),
    );
    assert.deepEqual(
      by(spec, 'button').cssVariables.map((v) => v.name),
      ['--panux-button-height', '--panux-button-pad'],
    );
    assert.deepEqual(
      by(spec, 'icon-button').cssVariables.map((v) => v.name),
      ['--panux-icon-button-gap'],
    );
    assert.deepEqual(by(spec, 'close-button').cssVariables, []);
  });

  it('does NOT inherit props: parts keep their own props table', () => {
    const fixture = composeFixture({
      icon: { composes: 'button' },
    });
    const tablesPath = join(fixture.docsRoot, '.generated', 'props-tables.json');
    const tables = JSON.parse(readFileSync(tablesPath, 'utf8'));
    tables.Button.props.pending = {
      type: 'boolean',
      required: false,
      defaultValue: null,
      description: 'Only on Button.',
    };
    writeFileSync(tablesPath, JSON.stringify(tables));
    const { spec } = build(fixture);
    assert.ok('pending' in by(spec, 'button').parts[0].props);
    assert.deepEqual(Object.keys(by(spec, 'icon-button').parts[0].props), ['size', 'open']);
  });

  it('rejects an unknown slug, naming both components', () => {
    const fixture = composeFixture({ icon: { composes: 'ghost-button' } });
    assert.throws(
      () => build(fixture),
      /icon-button: @composes ghost-button, which is not a component/,
    );
  });

  it('rejects a stale @composes tag: the composed root export is no longer rendered, naming both components', () => {
    const fixture = composeFixture({
      sources: {
        'IconButton/IconButton.tsx': `export const IconButton = forwardRef(function IconButton(p, r) {
  return <button ref={r} {...p} />;
});
`,
      },
    });
    assert.throws(
      () => build(fixture),
      /icon-button: @composes button, but no <Button> element appears in its source/,
    );
  });

  it('a tag in a comment or a string is not a rendered element, and a member tag of another name does not satisfy the check', () => {
    const fixture = composeFixture({
      sources: {
        'CloseButton/CloseButton.tsx': `// <IconButton> was here
export const CloseButton = forwardRef(function CloseButton(p, r) {
  return <Other.IconButton ref={r} title="<IconButton />" {...p} />;
});
`,
      },
    });
    assert.throws(
      () => build(fixture),
      /close-button: @composes icon-button, but no <IconButton> element appears/,
    );
  });

  it("inherits the root element from the single composed component when its own is null (IconButton and CloseButton report 'button')", () => {
    const { spec } = build(composeFixture());
    assert.deepEqual(
      ['button', 'icon-button', 'close-button'].map((slug) => by(spec, slug).parts[0].element),
      ['button', 'button', 'button'],
    );
  });

  it('an own element wins over the inherited one, and several composed components inherit none', () => {
    const own = build(
      composeFixture({
        sources: {
          'IconButton/IconButton.tsx': `export const IconButton = forwardRef(function IconButton(p, r) {
  return <span><Button ref={r} {...p} /></span>;
});
`,
        },
      }),
    ).spec;
    assert.equal(by(own, 'icon-button').parts[0].element, 'span');
    assert.equal(by(own, 'close-button').parts[0].element, 'span', 'inherited transitively');
    const fixture = makeFixture({
      components: [entry('alpha', 'Alpha'), entry('button', 'Button'), entry('card', 'Card')],
      tables: {
        Alpha: defaultTable({}),
        Button: defaultTable(BUTTON_TAGS),
        Card: defaultTable({ composes: 'button\nalpha' }),
      },
      sources: {
        'Alpha/Alpha.tsx': `export const Alpha = forwardRef(function Alpha(p, r) { return <div /> });`,
        'Button/Button.tsx': BUTTON_SOURCE,
        'Card/Card.tsx': `export const Card = forwardRef(function Card(p, r) { return <Button ref={r} {...p}><Alpha /></Button> });`,
      },
    });
    assert.equal(by(build(fixture).spec, 'card').parts[0].element, null);
  });

  it('the schema reads its slug grammar from the one SLUG_PATTERN, not a copy', () => {
    const schema = buildJsonSchema();
    const patterns = new Set();
    const collect = (node) => {
      if (node && typeof node === 'object') {
        if (typeof node.pattern === 'string') patterns.add(node.pattern);
        Object.values(node).forEach(collect);
      }
    };
    collect(schema);
    assert.ok(patterns.has(SLUG_PATTERN.source));
    assert.equal(isSlug('icon-button'), true);
    assert.equal(
      readFileSync(join(import.meta.dirname, 'spec-schema.mjs'), 'utf8').includes(
        '/^[a-z0-9]+(-[a-z0-9]+)*$/',
      ),
      false,
      'spec-schema.mjs declares no copy of the slug regex',
    );
  });

  it('rejects a cycle, naming it', () => {
    const fixture = composeFixture({
      button: { ...BUTTON_TAGS, composes: 'close-button' },
    });
    assert.throws(
      () => build(fixture),
      /@composes cycle: button -> close-button -> icon-button -> button/,
    );
  });

  it('rejects a two-component cycle once', () => {
    const fixture = makeFixture({
      components: [entry('aaa', 'Aaa'), entry('bbb', 'Bbb')],
      tables: {
        Aaa: defaultTable({ composes: 'bbb' }),
        Bbb: defaultTable({ composes: 'aaa' }),
      },
      sources: {
        'Aaa/Aaa.tsx': `export const Aaa = forwardRef(function Aaa(p, r) { return <Bbb {...p} /> });`,
        'Bbb/Bbb.tsx': `export const Bbb = forwardRef(function Bbb(p, r) { return <Aaa {...p} /> });`,
      },
    });
    assert.throws(
      () => build(fixture),
      (error) => {
        const cycles = error.message.match(/@composes cycle: [a-z> -]+/g) ?? [];
        assert.deepEqual(cycles, ['@composes cycle: aaa -> bbb -> aaa']);
        return true;
      },
    );
  });

  it('rejects a self reference, a duplicate, two slugs on one line, an empty tag and a bad slug', () => {
    assert.throws(
      () => build(composeFixture({ icon: { composes: 'icon-button' } })),
      /icon-button: @composes itself/,
    );
    assert.throws(
      () => build(composeFixture({ icon: { composes: 'button\nbutton' } })),
      /icon-button: duplicate @composes button/,
    );
    assert.throws(
      () => build(composeFixture({ icon: { composes: 'button icon-button' } })),
      /IconButton: malformed JSDoc tag "button icon-button"/,
    );
    assert.throws(
      () => build(composeFixture({ icon: { composes: '' } })),
      /IconButton: malformed JSDoc tag "@composes": empty tag/,
    );
    for (const bad of ['Button', '../button', 'icon button'])
      assert.throws(
        () => build(composeFixture({ icon: { composes: bad } })),
        /IconButton: malformed JSDoc tag/,
        bad,
      );
  });

  it('a slug is validated before use: a traversal never reaches the resolver', () => {
    assert.throws(
      () => build(composeFixture({ icon: { composes: '../../etc/passwd' } })),
      (error) => {
        assert.match(error.message, /not a component slug/);
        assert.doesNotMatch(error.message, /which is not a component in the spec/);
        return true;
      },
    );
  });

  it('inherited entries are exempt from the same-file emission guard', () => {
    // IconButton emits neither data-state nor data-disabled, yet inherits both.
    const icon = by(build(composeFixture()).spec, 'icon-button');
    assert.deepEqual(
      icon.dataAttributes.map((d) => d.name),
      ['data-state', 'data-disabled'],
    );
  });

  it('a tag written directly on a composing component must still be emitted in its own file', () => {
    const fixture = composeFixture({
      icon: { composes: 'button', dataAttribute: 'data-shape Present when round.' },
    });
    assert.throws(
      () => build(fixture),
      /IconButton\/IconButton\.tsx has a @dataAttribute tag for data-shape but never emits it/,
    );
  });

  it('a composing component that emits an attribute nobody tagged still fails the guard', () => {
    const fixture = composeFixture({
      sources: {
        'IconButton/IconButton.tsx': `export const IconButton = forwardRef(function IconButton(p, r) {
  return <Button ref={r} data-shape="" {...p} />;
});
`,
      },
    });
    assert.throws(
      () => build(fixture),
      /IconButton\/IconButton\.tsx emits data-shape but no @dataAttribute tag documents it/,
    );
  });

  it('the inherited attribute names are not enough to excuse an emitted one that is untagged', () => {
    // data-state is inherited, but the file emits it itself without tagging it: still a problem.
    const fixture = composeFixture({
      sources: {
        'IconButton/IconButton.tsx': `export const IconButton = forwardRef(function IconButton(p, r) {
  return <Button ref={r} data-state="x" {...p} />;
});
`,
      },
    });
    assert.throws(
      () => build(fixture),
      /IconButton\/IconButton\.tsx emits data-state but no @dataAttribute tag documents it/,
    );
  });

  it('the strict generator schema accepts composes; the served schema permits unknown keys beside it', () => {
    const { spec, jsonSchema } = build(composeFixture());
    assert.equal(specSchema.safeParse(spec).success, true);
    const withExtra = JSON.parse(JSON.stringify(spec));
    withExtra.components[1].futureKey = 1;
    assert.equal(specSchema.safeParse(withExtra).success, false, 'strict rejects an unknown key');
    assert.equal(servedSpecSchema.safeParse(withExtra).success, true, 'served permits it');
    const componentSchema = jsonSchema.properties.components.items;
    assert.ok('composes' in componentSchema.properties);
    assert.equal(componentSchema.required.includes('composes'), false, 'composes is optional');
    assert.equal(spec.specVersion, 1);
    for (const bad of [['Button'], [], ['a b'], 'button'])
      assert.equal(
        specSchema.safeParse({
          ...spec,
          components: [{ ...spec.components[1], composes: bad }],
        }).success,
        false,
        JSON.stringify(bad),
      );
  });

  it('llms.txt mentions composition only when a component composes another', () => {
    const composed = build(composeFixture()).llms;
    assert.match(composed, /A component that renders another one \(listed under `composes`/);
    assert.match(
      composed,
      /keyboard entries, as they apply to the part that renders it\.$/m,
      'the entries belong to the part that renders the composed component, not to the root',
    );
    assert.doesNotMatch(composed, /as they apply to its root element/);
    assert.doesNotMatch(build(makeFixture()).llms, /`composes`/);
  });
});

describe('llms.txt validation convention', () => {
  const LINE =
    "- Validation state is `data-invalid` / `data-validating` (plus `aria-invalid` on controls), owned by Field for its control; a Fieldset's `data-invalid` is a group flag.";
  const FIELD_SOURCE = PANEL_SOURCE.replaceAll('Panel', 'Field');
  const fieldFixture = () =>
    makeFixture({
      components: [{ slug: 'field', name: 'Field', category: 'Forms', description: 'A field.' }],
      tables: { Field: defaultTable({ dataAttribute: 'data-open Present when the field is open.' }) },
      sources: { 'Field/Field.tsx': FIELD_SOURCE },
    });

  it('states the convention once, in Conventions, when a component with slug field is in the spec', () => {
    const { llms } = build(fieldFixture());
    assert.equal(llms.split('\n').filter((l) => l === LINE).length, 1);
    assert.ok(llms.indexOf(LINE) > llms.indexOf('## Conventions'));
  });

  it('omits the convention when the spec has no field component', () => {
    assert.doesNotMatch(build(makeFixture()).llms, /data-validating|owned by Field/);
  });

  it('stays byte-identical across two runs and far under the llms.txt size ceiling', () => {
    assert.equal(build(fieldFixture()).llms, build(fieldFixture()).llms);
    assert.ok(Buffer.byteLength(build(fieldFixture()).llms) < 20_000);
  });
});

describe('llms.txt schema-adapter convention', () => {
  const LINE = `- ${VALIDATION_ADAPTER_CONVENTION}`;
  const withEntry = () =>
    makeFixture({
      sources: { 'Panel/Panel.tsx': PANEL_SOURCE, 'Validation/Validation.tsx': 'export {};\n' },
    });

  it('states schemaValidator, the tested libraries and a server-safe entry in plain ASCII within 220 chars', () => {
    assert.match(VALIDATION_ADAPTER_CONVENTION, /schemaValidator.*@panux-ui\/react\/validation.*server-safe/);
    assert.match(VALIDATION_ADAPTER_CONVENTION, /should work with any Standard Schema v1 library \(tested with zod, valibot and yup\)/);
    assert.doesNotMatch(VALIDATION_ADAPTER_CONVENTION, /works with (all|any)/i);
    assert.match(VALIDATION_ADAPTER_CONVENTION, /^[ -~]+$/);
    assert.ok(VALIDATION_ADAPTER_CONVENTION.length <= 220);
  });

  it('states it once, in Conventions after the other convention lines, when the Validation entry exists', () => {
    const { llms } = build(withEntry());
    const lines = llms.split('\n');
    assert.equal(lines.filter((l) => l === LINE).length, 1);
    const at = lines.indexOf(LINE);
    assert.ok(at > lines.indexOf('## Conventions'));
    assert.ok(at > lines.findIndex((l) => l.startsWith('- Component state that needs a styling hook')));
    assert.ok(lines[at + 1].startsWith('- Import a component from its subpath'));
  });

  it('is absent when the Validation entry does not exist', () => {
    assert.doesNotMatch(build(makeFixture()).llms, /schemaValidator/);
    assert.doesNotMatch(buildLlmsTxt(build(makeFixture()).spec), /schemaValidator/);
  });

  it('buildLlmsTxt emits it only with the validationEntry flag', () => {
    const { spec } = build(makeFixture());
    assert.ok(buildLlmsTxt(spec, { validationEntry: true }).includes(LINE));
    assert.ok(!buildLlmsTxt(spec, { validationEntry: false }).includes(LINE));
  });

  it('stays byte-identical across runs and under the 20,000 B ceiling (also for the real repo)', () => {
    assert.equal(build(withEntry()).llms, build(withEntry()).llms);
    assert.ok(Buffer.byteLength(build(withEntry()).llms) < 20_000);
    const real = buildSpec({ docsRoot, repoRoot }).llms;
    assert.ok(real.includes(LINE), 'the real repo has the Validation entry');
    assert.ok(Buffer.byteLength(real) < 20_000);
  });
});

describe('resolveComposes (unit)', () => {
  const part = (name) => ({ name });
  const base = (slug, rest = {}) => ({
    slug,
    parts: [part('Root')],
    dataAttributes: [],
    keyboard: [],
    ...rest,
  });

  it('does not mutate its input and renames the part of inherited entries', () => {
    const button = base('button', {
      dataAttributes: [{ name: 'data-state', part: 'Trigger', description: 'S.' }],
      keyboard: [{ keys: 'Enter', part: 'Trigger', action: 'A.' }],
    });
    const icon = base('icon-button', { composes: ['button'] });
    const problems = [];
    const [, resolvedIcon] = resolveComposes([button, icon], problems);
    assert.deepEqual(problems, []);
    assert.deepEqual(resolvedIcon.dataAttributes, [
      { name: 'data-state', part: 'Root', description: 'S.' },
    ]);
    assert.deepEqual(resolvedIcon.keyboard, [{ keys: 'Enter', part: 'Root', action: 'A.' }]);
    assert.deepEqual(icon.dataAttributes, [], 'the input entry is untouched');
    assert.equal(button.dataAttributes[0].part, 'Trigger');
  });

  it('terminates on a cycle and reports it', () => {
    const problems = [];
    resolveComposes([base('a', { composes: ['b'] }), base('b', { composes: ['a'] })], problems);
    assert.deepEqual(problems, ['@composes cycle: a -> b -> a']);
  });

  it('reports an unknown slug naming the composing component and the slug', () => {
    const problems = [];
    resolveComposes([base('a', { composes: ['nope'] })], problems);
    assert.deepEqual(problems, ['a: @composes nope, which is not a component in the spec']);
  });

  it('inherits in slug order whatever order the direct slugs arrive in (review gap)', () => {
    const attr = (name) => ({ name, part: 'Root', description: `${name}.` });
    const a = base('aaa', { dataAttributes: [attr('data-a')] });
    const z = base('zzz', { dataAttributes: [attr('data-z')] });
    const card = base('card', { composes: ['zzz', 'aaa'] });
    const resolved = resolveComposes([z, card, a], []).find((c) => c.slug === 'card');
    assert.deepEqual(
      resolved.dataAttributes.map((d) => d.name),
      ['data-a', 'data-z'],
    );
  });

  it("names the composing component's own first part on inherited entries, whatever it is called (review gap)", () => {
    const button = base('button', {
      dataAttributes: [{ name: 'data-state', part: 'Root', description: 'S.' }],
      keyboard: [{ keys: 'Enter', part: 'Root', action: 'A.' }],
    });
    const card = base('card', { composes: ['button'], parts: [part('Frame'), part('Body')] });
    const resolved = resolveComposes([button, card], []).find((c) => c.slug === 'card');
    assert.equal(resolved.dataAttributes[0].part, 'Frame');
    assert.equal(resolved.keyboard[0].part, 'Frame');
  });

  it('puts inherited entries on the part named in composesParts, keys collisions by name and part, and strips the map', () => {
    const button = base('button', {
      dataAttributes: [
        { name: 'data-state', part: 'Root', values: ['idle'], description: 'S.' },
        { name: 'data-disabled', part: 'Root', description: 'D.' },
      ],
      keyboard: [
        { keys: 'Enter', part: 'Root', action: 'A.' },
        { keys: 'Space', part: 'Root', action: 'B.' },
      ],
    });
    const card = base('card', {
      composes: ['button'],
      composesParts: { button: 'Submit' },
      parts: [part('Root'), part('Submit')],
      dataAttributes: [{ name: 'data-state', part: 'Root', description: 'Own.' }],
      keyboard: [{ keys: 'Enter', part: 'Root', action: 'Own.' }],
    });
    const problems = [];
    const resolved = resolveComposes([button, card], problems).find((c) => c.slug === 'card');
    assert.deepEqual(problems, []);
    assert.deepEqual(
      resolved.dataAttributes.map((d) => [d.name, d.part]),
      [
        ['data-state', 'Root'],
        ['data-state', 'Submit'],
        ['data-disabled', 'Submit'],
      ],
      'data-state on two parts is allowed',
    );
    assert.deepEqual(
      resolved.keyboard.map((k) => [k.keys, k.part]),
      [
        ['Enter', 'Root'],
        ['Enter', 'Submit'],
        ['Space', 'Submit'],
      ],
    );
    assert.equal('composesParts' in resolved, false);
    assert.equal(card.composesParts.button, 'Submit', 'the input entry is untouched');
  });

  it('an own entry still wins over an inherited one on the same part', () => {
    const button = base('button', {
      dataAttributes: [{ name: 'data-state', part: 'Root', description: 'Inherited.' }],
    });
    const card = base('card', {
      composes: ['button'],
      composesParts: { button: 'Submit' },
      parts: [part('Root'), part('Submit')],
      dataAttributes: [{ name: 'data-state', part: 'Submit', description: 'Own.' }],
    });
    const resolved = resolveComposes([button, card], []).find((c) => c.slug === 'card');
    assert.deepEqual(resolved.dataAttributes, [
      { name: 'data-state', part: 'Submit', description: 'Own.' },
    ]);
  });
});

describe('composesCycles ordering (review gap)', () => {
  it('reports several cycles in slug order, whatever order the edges were written in', () => {
    const graph = new Map([
      ['a', ['c', 'b']],
      ['b', ['a']],
      ['c', ['a']],
    ]);
    assert.deepEqual(composesCycles(graph), [
      ['a', 'b', 'a'],
      ['a', 'c', 'a'],
    ]);
  });
});

// ---------------------------------------------------------------------------
// @composes family-review gap tests (B1): input shape edge cases and the
// inheritance order through three levels.
// ---------------------------------------------------------------------------

describe('@composes input shapes and ordering (review gaps)', () => {
  const entry = (slug, name) => ({ slug, name, category: 'Layout', description: `A ${slug}.` });
  const TAGS = {
    dataAttribute: 'data-state idle|pending The state.\ndata-disabled Present when disabled.',
    keyboard: 'Enter => Activates.',
  };
  const SRC = {
    button: `export const Button = forwardRef(function Button(p, r) { return <button data-state="idle" data-disabled="" {...p} /> });`,
    icon: `export const IconButton = forwardRef(function IconButton(p, r) { return <Button {...p} /> });`,
    close: `export const CloseButton = forwardRef(function CloseButton(p, r) { return <IconButton {...p} /> });`,
  };
  const fixtureWith = (composes) =>
    makeFixture({
      components: [
        entry('button', 'Button'),
        entry('icon-button', 'Icon Button'),
        entry('close-button', 'Close Button'),
      ],
      tables: {
        Button: defaultTable(TAGS),
        IconButton: defaultTable({ composes }),
        CloseButton: defaultTable({ composes: 'icon-button' }),
      },
      sources: {
        'Button/Button.tsx': SRC.button,
        'IconButton/IconButton.tsx': SRC.icon,
        'CloseButton/CloseButton.tsx': SRC.close,
      },
    });

  it('a CRLF line ending and trailing spaces on the tag value resolve to the same slug', () => {
    for (const value of ['button\r', 'button   ', '  button', 'button \r']) {
      const { spec } = build(fixtureWith(value));
      assert.deepEqual(spec.components.find((c) => c.slug === 'icon-button').composes, ['button']);
    }
  });

  it('CRLF between two composes lines yields two slugs, and a stray blank CRLF line is an empty tag', () => {
    assert.throws(
      () => build(fixtureWith('button\r\n\r\nalpha')),
      /malformed JSDoc tag "@composes": empty tag|not a component/,
    );
  });

  it('an uppercase slug is rejected (slugs are lowercase)', () => {
    assert.throws(() => build(fixtureWith('Button')), /malformed JSDoc tag/);
  });

  it('a three-level chain gives CloseButton the attributes in Button order, once each, on its own Root part', () => {
    const close = build(fixtureWith('button')).spec.components.find(
      (c) => c.slug === 'close-button',
    );
    assert.deepEqual(
      close.dataAttributes.map((d) => [d.name, d.part]),
      [
        ['data-state', 'Root'],
        ['data-disabled', 'Root'],
      ],
    );
    assert.deepEqual(close.composes, ['icon-button']);
  });

  it('the composes key is absent for a component that composes nothing, in the spec and in the written JSON', () => {
    const { spec } = build(fixtureWith('button'));
    const button = spec.components.find((c) => c.slug === 'button');
    assert.equal('composes' in button, false);
    assert.doesNotMatch(JSON.stringify(button), /composes/);
  });
});

// ---------------------------------------------------------------------------
// Core emission: a react file emits what the core primitives it renders emit
// ---------------------------------------------------------------------------

const CORE_STATE = `export function getState({ invalid, readOnly }) {
  return { 'data-invalid': invalid ? '' : undefined, 'data-readonly': readOnly ? '' : undefined };
}
`;
const CORE_UNUSED = `export function getUnused() {
  return { 'data-unrelated': '' };
}
`;
const CORE_CONTROL = `import { getState } from '../fieldState/fieldState';
export const Control = forwardRef(function Control(props, ref) {
  return <input ref={ref} {...props} {...getState({ invalid: props.invalid })} />;
});
`;
const REACT_INPUT = `import { Control } from '@panux-ui/core/field';
export const Input = forwardRef(function Input(props, ref) {
  return <Control ref={ref} {...props} />;
});
`;
const inputTags = (names) => ({
  Input: defaultTable({ dataAttribute: names.map((n) => `${n} Present while ${n}.`).join('\n') }),
});
function coreFixture({
  core = {},
  react = REACT_INPUT,
  tags = ['data-invalid', 'data-readonly'],
} = {}) {
  return makeFixture({
    components: [{ slug: 'input', name: 'Input', category: 'Forms', description: 'An input.' }],
    tables: inputTags(tags),
    sources: { 'Input/Input.tsx': react },
    coreSources: {
      'fieldState/fieldState.ts': CORE_STATE,
      'Field/Field.tsx': CORE_CONTROL,
      ...core,
    },
  });
}

describe('core emission in the data-attribute guard (F1 step 4)', () => {
  it('a react file renders a core primitive: its tags must equal the primitive attributes, including those from the core functions it calls', () => {
    const { spec } = build(coreFixture());
    const input = spec.components.find((c) => c.slug === 'input');
    assert.deepEqual(input.dataAttributes.map((d) => d.name).sort(), [
      'data-invalid',
      'data-readonly',
    ]);
  });

  it('m1: a key removed from the core function turns the tag into "never emits" (the react file never wrote it)', () => {
    const fixture = coreFixture({
      core: {
        'fieldState/fieldState.ts': CORE_STATE.replace(
          ", 'data-readonly': readOnly ? '' : undefined",
          '',
        ),
      },
    });
    assert.throws(
      () => build(fixture),
      /Input\/Input\.tsx has a @dataAttribute tag for data-readonly but never emits it/,
    );
  });

  it('m2: a key added to the core function must be tagged', () => {
    const fixture = coreFixture({
      core: {
        'fieldState/fieldState.ts': CORE_STATE.replace('};\n}', "'data-foo': '' };\n}"),
      },
    });
    assert.throws(
      () => build(fixture),
      /Input\/Input\.tsx emits data-foo but no @dataAttribute tag documents it/,
    );
  });

  it('m3: a react file that renders a plain <input> instead of the primitive emits nothing, so both tags fail', () => {
    const fixture = coreFixture({
      react: `export const Input = forwardRef(function Input(props, ref) {
  return <input ref={ref} {...props} />;
});`,
    });
    assert.throws(
      () => build(fixture),
      (error) => {
        assert.match(error.message, /tag for data-invalid but never emits it/);
        assert.match(error.message, /tag for data-readonly but never emits it/);
        return true;
      },
    );
  });

  it('importing a primitive without rendering it contributes nothing', () => {
    const fixture = coreFixture({
      react: `import { Control } from '@panux-ui/core/field';
export const Input = forwardRef(function Input(props, ref) {
  void Control;
  return <input ref={ref} {...props} />;
});`,
    });
    assert.throws(() => build(fixture), /never emits it/);
  });

  it('m4: an untagged attribute in a core function the primitive never calls stays green', () => {
    const { spec } = build(coreFixture({ core: { 'unused/unused.ts': CORE_UNUSED } }));
    assert.ok(spec.components.some((c) => c.slug === 'input'));
  });

  it('m5: the call site is followed (a primitive that only calls the function still emits its keys)', () => {
    const emission = buildCoreEmission([
      { file: 'fieldState/fieldState.ts', text: CORE_STATE },
      { file: 'Field/Field.tsx', text: CORE_CONTROL },
    ]);
    assert.deepEqual([...emission.get('Control')].sort(), ['data-invalid', 'data-readonly']);
    const own = buildCoreEmission(
      [
        { file: 'fieldState/fieldState.ts', text: CORE_STATE },
        { file: 'Field/Field.tsx', text: CORE_CONTROL },
      ],
      { followCalls: false },
    );
    assert.deepEqual(
      [...own.get('Control')],
      [],
      'without following calls the primitive has no own data-*',
    );
  });

  it('a repository with no packages/core/src behaves as before (no core attributes, no error)', () => {
    const { spec } = build(makeFixture());
    assert.equal(spec.components.length, 1);
  });

  it('data-panux-* is reserved and never part of the set', () => {
    const emission = buildCoreEmission([
      { file: 'a.tsx', text: "export const A = () => <div data-panux-x='' data-open='' />;" },
    ]);
    assert.deepEqual([...emission.get('A')], ['data-open']);
  });
});

describe('buildCoreEmission and renderedCoreExports (unit)', () => {
  it('unions along a chain, through a cycle, an aliased import and a re-export, and ignores identifiers that resolve outside core', () => {
    const emission = buildCoreEmission([
      {
        file: 'a/a.ts',
        text: "import { b as bee } from './b'; export function a() { bee(); useState(); return { 'data-a': '' }; }",
      },
      {
        file: 'a/b.ts',
        text: "import { c } from '../c/index'; export function b() { c(); return { 'data-b': '' }; }",
      },
      { file: 'c/index.ts', text: "export { c } from './c';" },
      {
        file: 'c/c.ts',
        text: "import { a } from '../a/a'; export function c() { a(); return { 'data-c': '' }; }",
      },
    ]);
    for (const name of ['a', 'b', 'c']) {
      assert.deepEqual([...emission.get(name)].sort(), ['data-a', 'data-b', 'data-c'], name);
    }
  });

  it('reads JSX data-* attributes, setAttribute calls and JSX elements it renders', () => {
    const emission = buildCoreEmission([
      {
        file: 'x.tsx',
        text: "const Inner = () => <i data-inner='' />; export const Outer = () => { el.setAttribute('data-set', ''); return <Inner data-own='' />; };",
      },
    ]);
    assert.deepEqual([...emission.get('Outer')].sort(), ['data-inner', 'data-own', 'data-set']);
  });

  it('renderedCoreExports counts JSX tags of names imported from @panux-ui/core/<sub>, by their imported name', () => {
    const text =
      "import { A as Alias, B } from '@panux-ui/core/x'; import { C } from './local'; export const R = () => <><Alias /><C /></>;";
    assert.deepEqual([...renderedCoreExports(text)], ['A']);
    const emission = new Map([
      ['A', new Set(['data-a'])],
      ['B', new Set(['data-b'])],
    ]);
    assert.deepEqual([...coreAttributesRendered(text, emission)], ['data-a']);
  });
});

describe('the real repository: core emission', () => {
  let emission;
  before(async () => {
    const { loadCoreEmission } = await import('./lib/core-emission.mjs');
    emission = loadCoreEmission(join(repoRoot, 'packages', 'core', 'src'));
  });

  it('FieldControl emits exactly the five field-state attributes, through getFieldStateProps', () => {
    assert.deepEqual([...emission.get('FieldControl')].sort(), [
      'data-disabled',
      'data-invalid',
      'data-readonly',
      'data-required',
      'data-validating',
    ]);
    assert.deepEqual(
      [...emission.get('getFieldStateProps')].sort(),
      [...emission.get('FieldControl')].sort(),
    );
  });

  it('ActionButton emits data-state and data-disabled', () => {
    assert.deepEqual([...emission.get('ActionButton')].sort(), ['data-disabled', 'data-state']);
  });

  it('the pure helpers emit nothing', () => {
    assert.deepEqual([...emission.get('joinIds')], []);
  });
});

describe('core emission: export shapes and limits (test-engineer review)', () => {
  it('resolves a renamed re-export (`export { a as b } from`) and a local rename (`export { a as c }`)', () => {
    const emission = buildCoreEmission([
      { file: 'x/x.ts', text: "function a() { return { 'data-a': '' }; } export { a as c };" },
      { file: 'index.ts', text: "export { c as b } from './x/x';" },
    ]);
    assert.deepEqual([...emission.get('c')], ['data-a']);
    assert.deepEqual([...emission.get('b')], ['data-a']);
  });

  it('a re-export of a name that resolves nowhere contributes nothing and does not throw', () => {
    const emission = buildCoreEmission([{ file: 'index.ts', text: "export { gone } from './missing';" }]);
    assert.equal(emission.has('gone'), false);
  });

  it('an unexported local helper is followed through the exported function that calls it', () => {
    const emission = buildCoreEmission([
      {
        file: 'a.tsx',
        text: "function helper() { return { 'data-h': '' }; } export function Exported() { return helper(); }",
      },
    ]);
    assert.deepEqual([...emission.get('Exported')], ['data-h']);
    assert.equal(emission.has('helper'), false);
  });

  it('a mutually recursive pair terminates and shares the union', () => {
    const emission = buildCoreEmission([
      {
        file: 'a.ts',
        text: "export function a() { b(); return { 'data-a': '' }; } export function b() { a(); return { 'data-b': '' }; }",
      },
    ]);
    assert.deepEqual([...emission.get('a')].sort(), ['data-a', 'data-b']);
    assert.deepEqual([...emission.get('b')].sort(), ['data-a', 'data-b']);
  });

  it('a namespace-import member tag (<F.Control>) is recognised: the component emits what the primitive emits', () => {
    const fixture = coreFixture({
      react: `import * as F from '@panux-ui/core/field';
export const Input = forwardRef(function Input(props, ref) {
  return <F.Control ref={ref} {...props} />;
});`,
    });
    const { spec } = build(fixture);
    const input = spec.components.find((c) => c.slug === 'input');
    assert.deepEqual(input.dataAttributes.map((d) => d.name).sort(), ['data-invalid', 'data-readonly']);
    assert.deepEqual(
      [...renderedCoreExports("import * as F from '@panux-ui/core/field'; const x = <F.Control />;")],
      ['Control'],
    );
  });

  it('an UNTAGGED part that renders a namespace tag now fails the guard (CP-F1 S11: it used to pass silently)', () => {
    const fixture = coreFixture({
      tags: [],
      react: `import * as F from '@panux-ui/core/field';
export const Input = forwardRef(function Input(props, ref) {
  return <F.Control ref={ref} {...props} />;
});`,
    });
    assert.throws(() => build(fixture), /emits data-invalid but no @dataAttribute tag documents it/);
  });

  it('a namespace import of something that is not core, or a member that is never rendered, is not counted', () => {
    assert.deepEqual(
      [...renderedCoreExports("import * as F from './local'; const x = <F.Control />;")],
      [],
    );
    assert.deepEqual(
      [...renderedCoreExports("import * as F from '@panux-ui/core/field'; const x = F.Control;")],
      [],
    );
    assert.deepEqual(
      [...renderedCoreExports("import * as F from '@panux-ui/core/field'; const x = <Other.Control />;")],
      [],
    );
  });

  it('an aliased import of a core part is attributed to the exported name, not the alias', () => {
    const fixture = coreFixture({
      react: `import { Control as Whatever } from '@panux-ui/core/field';
export const Input = forwardRef(function Input(props, ref) {
  return <Whatever ref={ref} {...props} />;
});`,
    });
    const { spec } = build(fixture);
    const input = spec.components.find((c) => c.slug === 'input');
    assert.deepEqual(input.dataAttributes.map((d) => d.name).sort(), ['data-invalid', 'data-readonly']);
  });

  it('a react file that renders two primitives emits the union of both', () => {
    const emission = buildCoreEmission([
      { file: 'a.ts', text: "export function A() { return { 'data-a': '' }; }" },
      { file: 'b.ts', text: "export function B() { return { 'data-b': '' }; }" },
    ]);
    const text = "import { A, B } from '@panux-ui/core/x'; export const R = () => <><A /><B /></>;";
    assert.deepEqual([...coreAttributesRendered(text, emission)].sort(), ['data-a', 'data-b']);
  });

  it('a primitive absent from the emission map (renamed or removed in core) contributes nothing', () => {
    const text = "import { Gone } from '@panux-ui/core/x'; export const R = () => <Gone />;";
    assert.deepEqual([...coreAttributesRendered(text, new Map())], []);
  });
});

describe('the real repository: every Field part emits the field-state set, every Fieldset part two', () => {
  let emission;
  before(async () => {
    const { loadCoreEmission } = await import('./lib/core-emission.mjs');
    emission = loadCoreEmission(join(repoRoot, 'packages', 'core', 'src'));
  });

  const FIVE = ['data-disabled', 'data-invalid', 'data-readonly', 'data-required', 'data-validating'];
  // CP-F1 S7 (testing-strategy.md: Fieldset parts tag two attributes): a group is not an input.
  const TWO = ['data-disabled', 'data-invalid'];
  for (const part of ['FieldRoot', 'FieldLabel', 'FieldDescription', 'FieldError', 'FieldControl']) {
    it(`${part} emits exactly the five state attributes and no data-panux-* name`, () => {
      assert.deepEqual([...emission.get(part)].sort(), FIVE);
    });
  }
  for (const part of ['FieldsetRoot', 'FieldsetLegend', 'FieldsetDescription', 'FieldsetError']) {
    it(`${part} emits exactly data-invalid and data-disabled and no data-panux-* name`, () => {
      assert.deepEqual([...emission.get(part)].sort(), TWO);
    });
  }

  it('the hooks and context helpers emit nothing', () => {
    for (const name of ['useFieldContext', 'useFieldsetContext', 'resolveFieldMessage', 'getFieldControlAria']) {
      assert.deepEqual([...emission.get(name)], [], name);
    }
  });
});
