// Tests for generate-reference-data.mjs (EX-1a).
//
// Fixture cases feed the pure functions small inputs (CSS, specs, a throw-away
// repo tree for the loaders). Real-repo cases run `buildReferenceData` against the
// actual tree (`pnpm test` runs generate-props-tables.mjs, generate-spec.mjs and
// generate-reference-data.mjs first, and the builds run before the docs tests
// under turbo), so they double as drift guards: every theme carries the same
// tokens, every token has a TypeScript path, every contrast pair passes, the
// client entries are exactly the files that start with the directive, every
// lint rule has a docs file, and the search aliases never collide.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildAliases,
  buildComponentReference,
  valuesFromDescription,
  buildReferenceData,
  compactKey,
  computeContrast,
  contractPaths,
  contrastRatio,
  loadClientEntries,
  loadSizeBudgets,
  parseCssTree,
  parseTokenSheet,
  relativeLuminance,
} from './generate-reference-data.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(here, '..');
const repoRoot = resolve(docsRoot, '..', '..');

function tempRoot() {
  return mkdtempSync(join(tmpdir(), 'panux-ref-'));
}

describe('parseCssTree', () => {
  it('reads rules, declarations, nested at-rules and multi-line values', () => {
    const tree = parseCssTree(`/* c */
.a, .b {
  --panux-x: 1;
  --panux-font:
    Inter,
    sans-serif;
}
@media (pointer: coarse) {
  .a { --panux-x: 2; }
}`);
    assert.equal(tree.length, 2);
    assert.equal(tree[0].prelude, '.a, .b');
    assert.deepEqual(tree[0].items.map((i) => i.decl), ['--panux-x: 1', '--panux-font:\n    Inter,\n    sans-serif']);
    assert.equal(tree[1].prelude, '@media (pointer: coarse)');
    assert.equal(tree[1].items[0].prelude, '.a');
  });
});

describe('parseTokenSheet', () => {
  const css = `
.panux-ui-theme[data-theme=light],
.panux-ui-theme:not([data-theme]) { --panux-bg-canvas: #FCFCFC; --panux-fg-default: #1A1A1A; }
.panux-ui-theme[data-theme=dark] { --panux-bg-canvas: #111111; --panux-fg-default: #EEEEEE; }
.panux-ui-theme[data-theme=contrast] { --panux-bg-canvas: #FFFFFF; --panux-fg-default: #000000; }
.panux-ui-theme { --panux-space-1: 0.25rem; --panux-duration-fast: 120ms; --panux-font-family-ui: Inter, system-ui; }
.panux-ui-theme[data-density=compact],
.panux-ui-theme [data-density=compact] { --panux-density: 0.875; --panux-space-1: 9rem; }
@media (prefers-reduced-motion: reduce) { .panux-ui-theme { --panux-duration-fast: 0.01ms; } }
`;
  const paths = new Map([
    ['--panux-bg-canvas', 'colorVars.bg.canvas'],
    ['--panux-fg-default', 'colorVars.fg.default'],
    ['--panux-space-1', 'staticVars.space.1'],
    ['--panux-duration-fast', 'staticVars.duration.fast'],
    ['--panux-font-family-ui', 'staticVars.font.family.ui'],
  ]);

  it('splits semantic values by theme, static values, media overrides and density modes', () => {
    const problems = [];
    const out = parseTokenSheet(css, paths, problems);
    assert.deepEqual(problems, []);
    assert.deepEqual(out.colors[0], {
      name: '--panux-bg-canvas',
      path: 'colorVars.bg.canvas',
      group: 'bg',
      values: { light: '#FCFCFC', dark: '#111111', contrast: '#FFFFFF' },
    });
    const fast = out.static.find((t) => t.name === '--panux-duration-fast');
    assert.equal(fast.value, '120ms');
    assert.deepEqual(fast.overrides, [{ when: '(prefers-reduced-motion: reduce)', value: '0.01ms' }]);
    assert.equal(out.static.find((t) => t.name === '--panux-space-1').value, '0.25rem', 'a density block never rewrites a static value');
    assert.deepEqual(out.density, [{ mode: 'compact', value: '0.875' }]);
  });

  it('reports a token missing from one theme, an extra one, a missing path and a media override with no base', () => {
    const problems = [];
    parseTokenSheet(
      css
        .replace('--panux-fg-default: #EEEEEE;', '')
        .replace('--panux-bg-canvas: #FFFFFF;', '--panux-bg-canvas: #FFFFFF; --panux-extra: #000000;')
        .replace('@media (prefers-reduced-motion: reduce) { .panux-ui-theme { --panux-duration-fast: 0.01ms; } }', '@media (pointer: coarse) { .panux-ui-theme { --panux-ghost: 1px; } }'),
      new Map([['--panux-bg-canvas', 'colorVars.bg.canvas']]),
      problems,
    );
    const text = problems.join('\n');
    assert.match(text, /--panux-fg-default is missing from the dark theme/);
    assert.match(text, /--panux-extra exists in the contrast theme but not in light/);
    assert.match(text, /--panux-fg-default has no path in the built/);
    assert.match(text, /--panux-ghost, which no \.panux-ui-theme block declares/);
  });

  it('reports a sheet with no light block', () => {
    const problems = [];
    parseTokenSheet('.panux-ui-theme { --panux-space-1: 1px; }', new Map([['--panux-space-1', 'staticVars.space.1']]), problems);
    assert.match(problems.join('\n'), /holds no semantic color variables/);
  });
});

describe('contractPaths', () => {
  it('maps each var() leaf to its dotted TypeScript path under the root name', () => {
    const map = contractPaths({ fg: { onAccent: 'var(--panux-fg-onaccent)' }, focusRing: 'var(--panux-focusring)', note: 'plain' }, 'colorVars');
    assert.equal(map.get('--panux-fg-onaccent'), 'colorVars.fg.onAccent');
    assert.equal(map.get('--panux-focusring'), 'colorVars.focusRing');
    assert.equal(map.size, 2);
  });
});

describe('contrast math', () => {
  it('matches the WCAG reference values', () => {
    assert.equal(relativeLuminance('#000000'), 0);
    assert.equal(relativeLuminance('#FFFFFF'), 1);
    assert.equal(Math.round(contrastRatio('#000000', '#FFFFFF')), 21);
    assert.equal(contrastRatio('#777777', '#FFFFFF').toFixed(2), '4.48');
    assert.equal(contrastRatio('#fff', '#000').toFixed(0), '21', 'short hex works and the order does not matter');
    assert.equal(contrastRatio('rgb(0 0 0)', '#fff'), null, 'a non-hex value is not guessed at');
  });

  const colors = [
    { name: '--panux-fg-default', path: 'colorVars.fg.default', values: { light: '#000000', dark: '#FFFFFF', contrast: '#000000' } },
    { name: '--panux-bg-canvas', path: 'colorVars.bg.canvas', values: { light: '#FFFFFF', dark: '#000000', contrast: '#FFFFFF' } },
    { name: '--panux-fg-muted', path: 'colorVars.fg.muted', values: { light: '#777777', dark: '#888888', contrast: '#777777' } },
  ];
  const pair = (over) => ({ id: 'a', label: 'A', foreground: 'fg.default', background: 'bg.canvas', threshold: 4.5, ...over });

  it('computes a ratio per theme and floors it to two decimals', () => {
    const problems = [];
    const rows = computeContrast({ pairs: [pair({}), pair({ id: 'b', foreground: 'fg.muted', threshold: 3 })] }, colors, problems);
    assert.deepEqual(problems, []);
    assert.equal(rows[0].themes.light.ratio, 21);
    assert.equal(rows[1].themes.light.ratio, 4.47, '4.4777 is shown as 4.47, never rounded up');
    assert.equal(rows[1].themes.light.passes, true);
  });

  it('fails a pair under its threshold, an unknown path, a bad threshold, a duplicate id and a non-hex value', () => {
    const problems = [];
    computeContrast(
      {
        pairs: [
          pair({ id: 'low', foreground: 'fg.muted' }),
          pair({ id: 'ghost', foreground: 'fg.nothing' }),
          pair({ id: 'bad', threshold: 4 }),
          pair({ id: 'low' }),
        ],
      },
      colors,
      problems,
    );
    const text = problems.join('\n');
    assert.match(text, /contrast pair low: light ratio 4\.47 is under its threshold 4\.5/);
    assert.match(text, /ghost: foreground "fg\.nothing" is not a colorVars path/);
    assert.match(text, /bad: threshold must be one of 4\.5, 3/);
    assert.match(text, /low is listed twice/);
    const hexProblems = [];
    computeContrast({ pairs: [pair({})] }, [{ ...colors[0], values: { light: 'rgb(0 0 0)', dark: '#fff', contrast: '#fff' } }, colors[1]], hexProblems);
    assert.match(hexProblems.join('\n'), /not hex colours/);
  });

  it('limits a pair to the themes it names and fails an empty list', () => {
    const problems = [];
    const rows = computeContrast({ pairs: [pair({ themes: ['dark'] })] }, colors, problems);
    assert.deepEqual(Object.keys(rows[0].themes), ['dark']);
    const empty = [];
    computeContrast({ pairs: [] }, colors, empty);
    assert.match(empty.join('\n'), /lists no pairs/);
  });
});

describe('size budgets and client entries', () => {
  it('groups budgets by entry with the barrel first', () => {
    const root = tempRoot();
    try {
      mkdirSync(join(root, 'packages', 'react'), { recursive: true });
      writeFileSync(
        join(root, 'packages', 'react', 'size-budgets.json'),
        JSON.stringify({ 'dist/box.js': 700, 'dist/button.css': 3200, 'dist/button.js': 4000, 'dist/index.js': 20000 }),
      );
      const problems = [];
      const out = loadSizeBudgets(root, problems);
      assert.deepEqual(problems, []);
      assert.deepEqual(out.map((e) => e.name), ['index', 'box', 'button']);
      assert.deepEqual(out[2], { name: 'button', js: 4000, cjs: null, css: 3200 });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('rejects a malformed key and a non-integer budget', () => {
    const root = tempRoot();
    try {
      mkdirSync(join(root, 'packages', 'react'), { recursive: true });
      writeFileSync(join(root, 'packages', 'react', 'size-budgets.json'), JSON.stringify({ 'dist/Box.js': 700, 'dist/box.js': 'big' }));
      const problems = [];
      loadSizeBudgets(root, problems);
      assert.equal(problems.length, 2);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('lists only the entries whose first line is the directive, with either quote style', () => {
    const root = tempRoot();
    try {
      const dist = join(root, 'packages', 'react', 'dist');
      mkdirSync(dist, { recursive: true });
      writeFileSync(join(dist, 'form.js'), '"use client";\nimport x from "y";\n');
      writeFileSync(join(dist, 'theme-provider.js'), "'use client'\nexport {};\n");
      writeFileSync(join(dist, 'box.js'), '// src/Box\n"use client";\n');
      writeFileSync(join(dist, 'announce.cjs'), '"use client";\n');
      const problems = [];
      assert.deepEqual(loadClientEntries(root, problems), ['form', 'theme-provider']);
      assert.deepEqual(problems, []);
      const missing = [];
      loadClientEntries(join(root, 'nowhere'), missing);
      assert.match(missing.join('\n'), /is missing; build @panux-ui\/react first/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('search aliases', () => {
  const spec = {
    components: [
      { slug: 'form', name: 'Form', docsPath: '/docs/components/form', parts: [{ name: 'Root', exportName: 'FormRoot' }, { name: 'Submit', exportName: 'FormSubmit' }] },
      { slug: 'icon-button', name: 'Icon Button', docsPath: '/docs/components/icon-button', parts: [{ name: 'Root', exportName: 'IconButton' }] },
      { slug: 'blockquote', name: 'Blockquote', docsPath: '/docs/components/blockquote', parts: [{ name: 'Root', exportName: 'BlockquoteRoot' }, { name: 'Caption', exportName: 'BlockquoteCaption' }] },
    ],
  };

  it('compacts every spelling of a name to one key', () => {
    for (const text of ['Form.Submit', 'form submit', 'FormSubmit', 'form-submit', 'FORM_SUBMIT', '<mark>Form</mark>.Submit']) {
      assert.equal(compactKey(text), 'formsubmit', text);
    }
  });

  it('maps component names, export names and Base.Part spellings to the docs path', () => {
    const problems = [];
    const aliases = buildAliases(spec, problems);
    assert.deepEqual(problems, []);
    assert.equal(aliases.formsubmit, '/docs/components/form');
    assert.equal(aliases.formroot, '/docs/components/form');
    assert.equal(aliases.iconbutton, '/docs/components/icon-button');
    assert.equal(aliases.blockquotecaption, '/docs/components/blockquote');
    assert.deepEqual(Object.keys(aliases), [...Object.keys(aliases)].sort(), 'keys are sorted so the file is stable');
  });

  it('fails when two pages claim one key, and does not fail for one page claiming it twice', () => {
    const problems = [];
    buildAliases(
      { components: [...spec.components, { slug: 'form-two', name: 'Form Submit', docsPath: '/docs/components/form-two', parts: [{ name: 'Root', exportName: 'FormTwo' }] }] },
      problems,
    );
    assert.match(problems.join('\n'), /search alias "formsubmit" is claimed by form\/FormSubmit \(\/docs\/components\/form\) and form-two \(\/docs\/components\/form-two\)/);
  });
});

describe('valuesFromDescription and the attribute values the reference shows', () => {
  it('reads the values of an always-present attribute that lists them, and nothing else', () => {
    assert.deepEqual(
      valuesFromDescription('Always present: stacked, floating, inline or inside, the resolved label placement.'),
      ['stacked', 'floating', 'inline', 'inside'],
    );
    assert.deepEqual(valuesFromDescription('Always present: on or off.'), ['on', 'off']);
    assert.equal(valuesFromDescription('Present, with an empty value, when the field is invalid.'), undefined);
    assert.equal(valuesFromDescription('The lifecycle state; always present, idle until a submit.'), undefined);
    assert.equal(valuesFromDescription('Always present: the resolved label placement.'), undefined);
    assert.equal(valuesFromDescription('Always present, one of stacked or inline.'), undefined);
    assert.equal(valuesFromDescription(''), undefined);
  });

  it('fills the list only where the spec has none, and keeps a spec list as it is', () => {
    const spec = {
      components: [
        {
          slug: 'field', name: 'Field', category: 'Forms', docsPath: '/docs/components/field', parts: [], cssVariables: [], keyboard: [],
          dataAttributes: [
            { name: 'data-label-placement', part: 'Root', description: 'Always present: stacked, floating, inline or inside, the resolved label placement.' },
            { name: 'data-invalid', part: 'Root', description: 'Present, with an empty value, when the field is invalid.' },
            { name: 'data-state', part: 'Root', values: ['idle', 'pending'], description: 'Always present: a or b.' },
          ],
        },
      ],
    };
    const [placement, invalid, state] = buildComponentReference(spec).components[0].dataAttributes;
    assert.deepEqual(placement.values, ['stacked', 'floating', 'inline', 'inside']);
    assert.equal('values' in invalid, false);
    assert.deepEqual(state.values, ['idle', 'pending']);
  });

  it('on the real spec every attribute described as always present with a list has that list', () => {
    const { data } = buildReferenceData({ docsRoot, repoRoot });
    const field = data.components.find((c) => c.slug === 'field');
    assert.deepEqual(field.dataAttributes.find((a) => a.name === 'data-label-placement').values, ['stacked', 'floating', 'inline', 'inside']);
    for (const component of data.components) {
      for (const attribute of component.dataAttributes) {
        if (/^Always present: [^.]* or [a-z-]+[,.]/.test(attribute.description)) {
          assert.ok(attribute.values?.length, `${component.slug} ${attribute.name}`);
        }
      }
    }
  });
});

describe('buildComponentReference', () => {
  const spec = {
    components: [
      { slug: 'box', name: 'Box', category: 'Layout', docsPath: '/docs/components/box', parts: [], dataAttributes: [], cssVariables: [], keyboard: [] },
      { slug: 'button', name: 'Button', category: 'Buttons', docsPath: '/docs/components/button', parts: [], dataAttributes: [{ name: 'data-state' }], cssVariables: [{ name: '--panux-button-bg' }], keyboard: [{ keys: 'Enter' }] },
      { slug: 'text', name: 'Text', category: 'Typography', docsPath: '/docs/components/text', parts: [], dataAttributes: [], cssVariables: [{ name: '--panux-text-x' }], keyboard: [] },
      { slug: 'theme-provider', name: 'ThemeProvider', category: null, docsPath: '/docs/theming', parts: [], dataAttributes: [{ name: 'data-theme' }], cssVariables: [], keyboard: [] },
    ],
  };

  it('keeps only components with data and lists, per page, the registry-ordered categories that have data', () => {
    const out = buildComponentReference(spec);
    assert.deepEqual(out.components.map((c) => c.slug), ['button', 'text', 'theme-provider']);
    assert.deepEqual(out.categories, { dataAttributes: ['Buttons', 'Theming'], cssVariables: ['Buttons', 'Typography'], keyboard: ['Buttons'] });
  });

  it('files the components without a registry category under Theming, after the registry categories, and only for a field they have data in', () => {
    const out = buildComponentReference(spec);
    assert.equal(out.components.find((c) => c.slug === 'theme-provider').category, 'Theming');
    assert.ok(!out.categories.dataAttributes.includes(null));
    assert.ok(!out.categories.cssVariables.includes('Theming'));
    assert.ok(!out.categories.keyboard.includes('Theming'));
  });

  it('every component with data is in a listed category, so a page that renders every heading shows every row', () => {
    const out = buildComponentReference(spec);
    for (const field of ['dataAttributes', 'cssVariables', 'keyboard']) {
      const listed = out.components.filter((c) => out.categories[field].includes(c.category) && c[field].length > 0);
      assert.deepEqual(listed.map((c) => c.slug), out.components.filter((c) => c[field].length > 0).map((c) => c.slug), field);
    }
  });
});

describe('the real repository', () => {
  const { data, aliases } = buildReferenceData({ docsRoot, repoRoot });
  const spec = JSON.parse(readFileSync(join(docsRoot, '.generated', 'panux.spec.json'), 'utf8'));

  it('counts match the spec', () => {
    assert.equal(data.counts.components, spec.components.length);
    assert.equal(
      data.counts.dataAttributes,
      spec.components.reduce((n, c) => n + c.dataAttributes.length, 0),
    );
    assert.equal(data.counts.searchAliases, Object.keys(aliases).length);
  });

  it('the categories a derived page renders cover every row the page counts (data attributes, CSS variables, keyboard)', () => {
    const counts = { dataAttributes: data.counts.dataAttributes, cssVariables: data.counts.cssVariables, keyboard: data.counts.keyboardEntries };
    for (const field of ['dataAttributes', 'cssVariables', 'keyboard']) {
      const rows = data.components
        .filter((c) => data.categories[field].includes(c.category))
        .reduce((n, c) => n + c[field].length, 0);
      assert.equal(rows, counts[field], field);
    }
  });

  it('every theme carries every semantic token with a value and a TypeScript path', () => {
    assert.ok(data.tokens.colors.length > 40);
    for (const token of data.tokens.colors) {
      assert.ok(token.path?.startsWith('colorVars.'), token.name);
      for (const theme of data.themes) assert.match(token.values[theme], /^#[0-9A-F]{6}$/i, `${token.name} ${theme}`);
    }
    for (const token of data.tokens.static) assert.ok(token.path?.startsWith('staticVars.'), token.name);
    assert.deepEqual(data.tokens.density.map((d) => d.mode), ['compact', 'comfortable', 'spacious']);
  });

  it('every contrast pair passes its threshold in every theme it lists', () => {
    assert.ok(data.contrast.rows.length >= 20);
    for (const row of data.contrast.rows) {
      assert.deepEqual(Object.keys(row.themes), data.themes, row.id);
      for (const [theme, cell] of Object.entries(row.themes)) {
        assert.ok(cell.ratio >= row.threshold, `${row.id} ${theme}: ${cell.ratio} < ${row.threshold}`);
      }
    }
  });

  it('the client entries are exactly the built files that start with the directive', () => {
    assert.deepEqual(data.clientEntries, ['announce', 'form', 'theme-provider']);
    for (const name of data.clientEntries) {
      const first = readFileSync(join(repoRoot, 'packages', 'react', 'dist', `${name}.js`), 'utf8').split('\n', 1)[0];
      assert.match(first, /^"use client";?\s*$/);
    }
  });

  it('every lint rule has its docs file and a description, and the docs are the verbatim file', () => {
    assert.ok(data.lintRules.length >= 4);
    for (const rule of data.lintRules) {
      assert.match(rule.id, /^panux\//);
      assert.ok(rule.description.length > 20, rule.id);
      assert.ok(rule.markdown.startsWith(`# ${rule.id}`), rule.id);
      const file = readFileSync(join(repoRoot, 'packages', 'eslint-plugin', 'docs', 'rules', `${rule.name}.md`), 'utf8').replace(/\r\n/g, '\n');
      assert.equal(rule.markdown, file);
    }
  });

  it('size budgets are the budgets file, never a measurement', () => {
    const budgets = JSON.parse(readFileSync(join(repoRoot, 'packages', 'react', 'size-budgets.json'), 'utf8'));
    let counted = 0;
    for (const entry of data.sizeBudgets) {
      for (const ext of ['js', 'cjs', 'css']) {
        if (entry[ext] === null) continue;
        assert.equal(entry[ext], budgets[`dist/${entry.name}.${ext}`], `${entry.name}.${ext}`);
        counted += 1;
      }
    }
    assert.equal(counted, Object.keys(budgets).length);
  });

  it('the category lists contain only categories that have data, in registry order, then Theming', () => {
    const registry = JSON.parse(readFileSync(join(docsRoot, 'lib', 'component-registry.json'), 'utf8'));
    const order = [];
    for (const entry of registry) if (!order.includes(entry.category)) order.push(entry.category);
    for (const [field, list] of Object.entries(data.categories)) {
      const key = field === 'keyboard' ? 'keyboard' : field;
      const expected = order.filter((category) => spec.components.some((c) => c.category === category && c[key].length > 0));
      // The components without a registry category (ThemeProvider, ThemeScript) form a last group, Theming.
      if (spec.components.some((c) => !c.category && c[key].length > 0)) expected.push('Theming');
      assert.deepEqual(list, expected, field);
    }
  });

  it('search aliases are compact, sorted, point at real component pages and stay under 1 KB gzip', async () => {
    const { gzipSync } = await import('node:zlib');
    const paths = new Set(spec.components.map((c) => c.docsPath));
    for (const [key, url] of Object.entries(aliases)) {
      assert.equal(key, compactKey(key), key);
      assert.ok(paths.has(url), `${key} -> ${url}`);
    }
    assert.deepEqual(Object.keys(aliases), [...Object.keys(aliases)].sort());
    assert.equal(aliases.formsubmit, '/docs/components/form');
    assert.ok(gzipSync(JSON.stringify(aliases)).length < 1024);
  });

  it('writes nothing and names every problem when an input is missing', () => {
    const root = tempRoot();
    try {
      mkdirSync(join(root, 'apps', 'docs', '.generated'), { recursive: true });
      assert.throws(() => buildReferenceData({ docsRoot: join(root, 'apps', 'docs'), repoRoot: root }), /panux\.spec\.json is missing/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('wiring', () => {
  const scripts = JSON.parse(readFileSync(join(docsRoot, 'package.json'), 'utf8')).scripts;

  it('predev, prebuild, pretypecheck and test each run the generator right after the spec generator', () => {
    for (const name of ['predev', 'prebuild', 'pretypecheck', 'test']) {
      assert.match(
        scripts[name],
        /node scripts\/generate-spec\.mjs && node scripts\/generate-reference-data\.mjs/,
        `${name} must run generate-reference-data.mjs straight after generate-spec.mjs (it reads the spec)`,
      );
    }
  });

  it('the test script runs this file', () => {
    assert.match(scripts.test, /scripts\/generate-reference-data\.test\.mjs/);
  });

  it('the generated files are git-ignored (.generated is, as for the spec)', () => {
    const ignore = readFileSync(join(repoRoot, '.gitignore'), 'utf8');
    assert.match(ignore, /^\.generated$/m);
  });
});
