import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as demos from './components/FormDemos';
import propsTables from '../.generated/props-tables.json';

/**
 * Structure guard for the Form docs page (.claude/context/docs-page-pattern.md section 3): every
 * required section is present and in order, every axis subsection renders its component, every demo the
 * page uses exists, the props tables are generated (never hand-written) for both parts, and the keyboard
 * table matches the `@keyboard` tags and the tests 1:1. The prose is not tested here.
 */
const root = process.cwd();
const mdx = readFileSync(join(root, 'content', 'docs', 'components', 'form.mdx'), 'utf8');
const source = readFileSync(join(root, '..', '..', 'packages', 'react', 'src', 'Form', 'Form.tsx'), 'utf8');
const tests = readFileSync(join(root, '..', '..', 'packages', 'react', 'src', 'Form', 'Form.test.tsx'), 'utf8');

/** The page with fenced code removed, so a `## ` inside a code sample is not a heading. */
const outsideCode = mdx.replace(/```[\s\S]*?```/g, '');
const headings = outsideCode
  .split(/\r?\n/)
  .filter((line) => /^#{2,3} /.test(line))
  .map((line) => line.replace(/\s+$/, ''));

/** The index of a heading line, failing loudly when it is missing. */
function at(heading: string, from = 0): number {
  const index = headings.indexOf(heading, from);
  expect(index, `missing heading "${heading}" (after index ${from})`).toBeGreaterThanOrEqual(from);
  return index;
}

describe('Form docs page structure (section 3)', () => {
  it('has the frontmatter: title, description, a status badge and a source link', () => {
    const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(mdx)?.[1] ?? '';
    expect(front).toMatch(/^title: Form$/m);
    expect(front).toMatch(/^description: .{20,}/m);
    expect(front).toMatch(/^status: (stable|beta|experimental)$/m);
    expect(front).toMatch(/^source: https:\/\/github\.com\/.+\/Form\/Form\.tsx$/m);
  });

  it('opens with the import block and the base markup before Usage', () => {
    const beforeUsage = mdx.slice(0, mdx.indexOf('## Usage'));
    expect(beforeUsage).toContain("import { Form } from '@panux-ui/react';");
    expect(beforeUsage).toContain("import { Form } from '@panux-ui/react/form';");
    expect(beforeUsage).toContain('<Form.Root');
    expect(beforeUsage).toContain('<Form.Submit>');
  });

  it('has every required H2 exactly once and in the section 3 order', () => {
    const order = [
      '## Usage',
      '## Examples',
      '## Customization',
      '## Props',
      '## Data Attributes',
      '## CSS Variables',
      '## Keyboard Interactions',
      '## Accessibility',
      '## Composition',
      '## Styling',
    ];
    let from = 0;
    for (const heading of order) {
      expect(headings.filter((line) => line === heading), heading).toHaveLength(1);
      from = at(heading, from) + 1;
    }
  });

  it('Ref sits at the end of Examples, before Customization', () => {
    const examples = at('## Examples');
    const ref = at('### Ref', examples);
    expect(ref).toBeLessThan(at('## Customization'));
  });

  it('Customization carries the CLI line and the four sub-sections in order', () => {
    const customization = mdx.slice(mdx.indexOf('## Customization'), mdx.indexOf('## Props'));
    expect(customization).toContain('npx panux add');
    let from = at('## Customization');
    for (const heading of [
      '### Adding a new variant',
      '### Adding a new size',
      '### Changing the default size',
      '### Changing the default variant',
    ]) {
      from = at(heading, from) + 1;
    }
  });

  it('the Disabled subsection shows an enabled and a disabled Form.Submit in one form', () => {
    const body = mdx.slice(mdx.indexOf('### Disabled'), mdx.indexOf('### Lifecycle'));
    expect(body).toMatch(/^<FormSubmitDisabledExample \/>$/m);
    expect(demos.FormSubmitDisabledExample.toString()).toContain('disabled');
  });

  it('Examples holds the axis galleries in the standard order, then the Form-specific subsections', () => {
    const examples = at('## Examples');
    const axes = ['### Sizes', '### Variants', '### Colors', '### Radius', '### Disabled'];
    let from = examples;
    for (const heading of axes) from = at(heading, from) + 1;
    for (const heading of [
      '### Lifecycle',
      '### Async Action',
      '### Controlled and Uncontrolled',
      '### As Child',
      '### Validation',
    ]) {
      from = at(heading, from) + 1;
    }
  });

  it('every ### subsection of Examples (but Ref and the code-only ones) renders a live demo', () => {
    const body = mdx.slice(mdx.indexOf('## Examples'), mdx.indexOf('### Ref'));
    const sections = body.split(/^### /m).slice(1);
    expect(sections.length).toBeGreaterThanOrEqual(10);
    for (const section of sections) {
      const title = section.split(/\r?\n/, 1)[0];
      expect(section, `the Examples subsection "${title}" has no live demo`).toMatch(/^<Form[A-Za-z]*Example\s*\/>$/m);
    }
  });

  it('the asChild caveat (the child own method, noValidate, type and state attributes win) is on the page and in the JSDoc of both parts', () => {
    expect(mdx).toContain("The child's own `method`, `noValidate`, `type` and state attributes override the Form's, so leave them off the child.");
    // The JSDoc wraps its lines; compare it as one line of prose.
    const jsdoc = source.replace(/\s*\n\s*\*\s*/g, ' ');
    expect(jsdoc).toContain("The child's own `method`, `noValidate`, `type` and state attributes override the Form's, so leave them off the child.");
    expect(jsdoc).toContain("With `asChild` the child's own `type` and state attributes override the Form's, so leave them off the child.");
  });

  it('the Usage section ends in a live demo', () => {
    const usage = mdx.slice(mdx.indexOf('## Usage'), mdx.indexOf('## Examples'));
    expect(usage).toMatch(/^<FormUsageExample \/>$/m);
  });

  it('Usage carries the Server Components note (ISSUE-F1B-3): FormRoot and FormSubmit in a Server Component, in the page and in the JSDoc', () => {
    expect(headings).toContain('### Server Components');
    const usage = mdx.slice(mdx.indexOf('## Usage'), mdx.indexOf('## Examples'));
    const note = usage.slice(usage.indexOf('### Server Components'));
    expect(note).toContain('In a Server Component, `Form.Root` and `Form.Submit` are `undefined`.');
    expect(note).toContain("import { FormRoot, FormSubmit } from '@panux-ui/react/form';");
    expect(note).toContain('<FormRoot action={subscribe}>');
    expect(note).toContain('small Client Component');
    const jsdoc = source.replace(/\s*\n\s*\*\s*/g, ' ');
    expect(jsdoc).toContain('In a Server Component, `Form.Root` and `Form.Submit` are undefined');
    expect(jsdoc).toContain('import the flat `FormRoot` and `FormSubmit` instead');
  });

  it('the action arm sentence describes the deferred second submit, not an immediate one (ISSUE-F1B-1)', () => {
    const arm = mdx.slice(mdx.indexOf('### Action Arm and Server Actions'), mdx.indexOf('### Ref'));
    expect(arm).toContain('queued as a timer task right after the first submit event has finished');
    expect(arm).not.toContain('it submits the form again once with an internal flag');
    const jsdoc = source.replace(/\s*\n\s*\*\s*/g, ' ');
    expect(jsdoc).toContain('from a timer task right after the first submit event has finished');
  });

  it('every demo component the page uses is exported from FormDemos, and every Example export is used', () => {
    const used = new Set([...mdx.matchAll(/^<(Form[A-Za-z]*Example)\s*\/>$/gm)].map((match) => match[1]!));
    const exported = Object.keys(demos).filter((name) => name.endsWith('Example'));
    for (const name of used) expect(exported, name).toContain(name);
    for (const name of exported) expect([...used], `${name} is exported but the page never shows it`).toContain(name);
  });

  it('has a generated props table for each part, and no hand-written Markdown props table', () => {
    const tables = [...mdx.matchAll(/<PropsTable component="([^"]+)"\s*\/>/g)].map((match) => match[1]);
    expect(tables).toEqual(['FormRoot', 'FormSubmit']);
    const generated = propsTables as Record<string, unknown>;
    for (const name of tables) expect(Object.keys(generated), name).toContain(name);
    const props = mdx.slice(mdx.indexOf('## Props'), mdx.indexOf('## Data Attributes'));
    expect(props, 'a hand-written props table').not.toMatch(/^\|\s*Prop\s*\|/m);
  });

  it('documents the three data attributes the Root tags, and nothing the source does not emit', () => {
    const table = mdx.slice(mdx.indexOf('## Data Attributes'), mdx.indexOf('## CSS Variables'));
    const documented = [...table.matchAll(/^\| `(data-[a-z-]+)` \|/gm)].map((match) => match[1]);
    const tagged = [...source.matchAll(/@dataAttribute (data-[a-z-]+)/g)].map((match) => match[1]);
    expect(documented.sort()).toEqual(tagged.sort());
    expect(tagged.sort()).toEqual(['data-invalid', 'data-state', 'data-validating']);
  });

  it('CSS Variables states that Form defines none', () => {
    const table = mdx.slice(mdx.indexOf('## CSS Variables'), mdx.indexOf('## Keyboard Interactions'));
    expect(table).toMatch(/defines no `--panux-form-\*` variable/);
  });

  it('the keyboard table, the @keyboard tags and the keyboard tests agree 1:1', () => {
    const table = mdx.slice(mdx.indexOf('## Keyboard Interactions'), mdx.indexOf('## Accessibility'));
    const rows = [...table.matchAll(/^\| `([^`]+)` \| (.+) \|$/gm)].filter((match) => match[1] !== 'Key');
    const tags = [...source.matchAll(/@keyboard ([A-Za-z]+) => (.+)$/gm)];
    expect(rows).toHaveLength(3);
    expect(tags).toHaveLength(3);
    expect(rows.map((row) => row[1])).toEqual(tags.map((tag) => tag[1]));
    const keyboardBlock = tests.slice(tests.indexOf("describe('Form keyboard (1:1 with the @keyboard tags)'"));
    expect([...keyboardBlock.matchAll(/^\s{2}it\(/gm)]).toHaveLength(tags.length);
    const titles = [...keyboardBlock.matchAll(/^\s{2}it\('([^']+)'/gm)].map((match) => match[1]!);
    for (const title of titles) {
      expect(table, `the table cites the test "${title}"`).toContain(`'${title}'`);
    }
  });

  it('Accessibility, Composition and Styling are non-empty and Composition and Styling hold a live demo', () => {
    const a11y = mdx.slice(mdx.indexOf('## Accessibility'), mdx.indexOf('## Composition'));
    const composition = mdx.slice(mdx.indexOf('## Composition'), mdx.indexOf('## Styling'));
    const styling = mdx.slice(mdx.indexOf('## Styling'));
    expect(a11y.length).toBeGreaterThan(500);
    expect(composition).toMatch(/^<Form[A-Za-z]*Example\s*\/>$/m);
    expect(styling).toMatch(/^<Form[A-Za-z]*Example\s*\/>$/m);
  });

  it('is in the sidebar order file and has its source file', () => {
    const meta = JSON.parse(readFileSync(join(root, 'content', 'docs', 'components', 'meta.json'), 'utf8')) as {
      pages: string[];
    };
    expect(meta.pages.filter((page) => page === 'form')).toHaveLength(1);
    expect(existsSync(join(root, '..', '..', 'packages', 'react', 'src', 'Form', 'Form.stories.tsx'))).toBe(true);
  });
});
