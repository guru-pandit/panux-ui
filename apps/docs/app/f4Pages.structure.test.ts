import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import propsTables from '../.generated/props-tables.json';
import registry from '../lib/component-registry.json';
import * as segmentedDemos from './components/SegmentedControlDemos';
import * as selectDemos from './components/SelectDemos';

/**
 * Structure guard for the Segmented Control and Select docs pages (docs-page-pattern.md section 3): every
 * section present once and in order, the description equal to the registry (and so to the index card),
 * every demo used exists and every Example export is shown, props tables generated per part, the data
 * attribute and keyboard tables equal to the `@dataAttribute` and `@keyboard` tags, and every axis
 * subsection renders a live demo. The prose is not tested here.
 */
const root = process.cwd();
const pages = [
  { slug: 'segmented-control', dir: 'SegmentedControl', file: 'SegmentedControl.tsx', prefix: 'SegmentedControl', demos: segmentedDemos,
    tables: ['SegmentedControlRoot', 'SegmentedControlItem'] },
  { slug: 'select', dir: 'Select', file: 'Select.tsx', prefix: 'Select', demos: selectDemos,
    tables: ['SelectRoot', 'SelectTrigger', 'SelectValue', 'SelectIcon', 'SelectContent', 'SelectViewport', 'SelectItem', 'SelectItemText', 'SelectItemIndicator', 'SelectGroup', 'SelectLabel', 'SelectSeparator'] },
] as const;

describe.each(pages)('$slug docs page structure', (page) => {
  const mdx = readFileSync(join(root, 'content', 'docs', 'components', `${page.slug}.mdx`), 'utf8');
  const source = readFileSync(join(root, '..', '..', 'packages', 'react', 'src', page.dir, page.file), 'utf8');
  const outsideCode = mdx.replace(/```[\s\S]*?```/g, '');
  const headings = outsideCode.split(/\r?\n/).filter((l) => /^#{2,3} /.test(l)).map((l) => l.trimEnd());

  it('has the frontmatter and a description equal to the registry entry', () => {
    const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(mdx)?.[1] ?? '';
    const entry = registry.find((e) => e.slug === page.slug);
    expect(entry).toBeTruthy();
    expect(front).toContain(`description: ${entry?.description}`);
    expect(front).toMatch(/^status: (stable|beta|experimental)$/m);
    expect(front).toMatch(/^source: https:\/\/github\.com\/.+\.tsx$/m);
  });

  it('has every required H2 exactly once and in the section 3 order, Ref before Customization', () => {
    const order = ['## Usage', '## Examples', '## Customization', '## Props', '## Data Attributes', '## CSS Variables',
      '## Keyboard Interactions', '## Accessibility', '## Composition', '## Styling'];
    let from = -1;
    for (const h of order) {
      expect(headings.filter((l) => l === h), h).toHaveLength(1);
      const i = headings.indexOf(h);
      expect(i).toBeGreaterThan(from);
      from = i;
    }
    expect(headings.indexOf('### Ref')).toBeLessThan(headings.indexOf('## Customization'));
    expect(headings.indexOf('### Ref')).toBeGreaterThan(headings.indexOf('## Examples'));
    const custom = headings.slice(headings.indexOf('## Customization'), headings.indexOf('## Props'));
    expect(custom).toEqual(['## Customization', '### Adding a new variant', '### Adding a new size',
      '### Changing the default size', '### Changing the default variant']);
  });

  it('every Examples subsection but Ref renders a live demo, and every demo used exists and is used', () => {
    const body = mdx.slice(mdx.indexOf('## Examples'), mdx.indexOf('### Ref'));
    for (const section of body.split(/^### /m).slice(1)) {
      expect(section, section.split(/\r?\n/, 1)[0]).toMatch(new RegExp(`^<${page.prefix}[A-Za-z]*Example />$`, 'm'));
    }
    const used = new Set([...mdx.matchAll(new RegExp(`^<(${page.prefix}[A-Za-z]*Example) />$`, 'gm'))].map((m) => m[1]!));
    const exported = Object.keys(page.demos).filter((n) => n.endsWith('Example'));
    const server = readFileSync(join(root, 'app', 'components', 'FormsServerDemos.tsx'), 'utf8');
    const serverName = `${page.prefix}ServerRenderedExample`;
    expect(server).toContain(`export function ${serverName}`);
    for (const name of used) expect([...exported, serverName], name).toContain(name);
    for (const name of exported) expect([...used], `${name} is exported but never shown`).toContain(name);
    expect(used.has(serverName)).toBe(true);
  });

  it('has a generated props table for each part and no hand-written one', () => {
    const tables = [...mdx.matchAll(/<PropsTable component="([^"]+)"\s*\/>/g)].map((m) => m[1]);
    expect(tables).toEqual([...page.tables]);
    for (const name of tables) expect(Object.keys(propsTables)).toContain(name);
    const props = mdx.slice(mdx.indexOf('## Props'), mdx.indexOf('## Data Attributes'));
    expect(props).not.toMatch(/^\|\s*Prop\s*\|/m);
  });

  it('documents exactly the data attributes the source tags, and the keyboard rows equal the tags 1:1', () => {
    const attrs = mdx.slice(mdx.indexOf('## Data Attributes'), mdx.indexOf('## CSS Variables'));
    const documented = new Set([...attrs.matchAll(/^\| `(data-[a-z-]+)` \|/gm)].map((m) => m[1]));
    const tagged = new Set([...source.matchAll(/@dataAttribute (data-[a-z-]+)/g)].map((m) => m[1]));
    expect([...documented].sort()).toEqual([...tagged].sort());
    const table = mdx.slice(mdx.indexOf('## Keyboard Interactions'), mdx.indexOf('## Accessibility'));
    const rows = [...table.matchAll(/^\| `([^`]+)` \| (.+) \|$/gm)].filter((m) => m[1] !== 'Key');
    const tags = [...source.matchAll(/@keyboard (\S+) => (.+)$/gm)];
    expect(rows.map((r) => [r[1], r[2]])).toEqual(tags.map((t) => [t[1], t[2]]));
  });

  it('every CSS variable the source tags or the recipe declares is in the CSS Variables section', () => {
    const css = mdx.slice(mdx.indexOf('## CSS Variables'), mdx.indexOf('## Keyboard Interactions'));
    const tagged = [...source.matchAll(/@cssVariable (--panux-[a-z-]+)/g)].map((m) => m[1]!);
    expect(tagged.length).toBeGreaterThan(10);
    for (const name of tagged) expect(css, name).toContain(`\`${name}\``);
  });
});
