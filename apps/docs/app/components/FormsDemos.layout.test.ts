import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * F1 live QA issues 1, 8 and 10. jsdom has no layout, so each fix is pinned at its
 * source: the module CSS and the component that uses the class.
 */
const read = (file: string) => readFileSync(join(__dirname, file), 'utf8').replace(/\r\n/g, '\n');

function block(css: string, selector: string): string {
  const start = css.indexOf(selector);
  if (start < 0) return '';
  return css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
}

describe('Field inline-alignment demo (issue 1)', () => {
  it('is wider than the 28rem container breakpoint when the column allows it', () => {
    const rule = block(read('FieldDemos.module.css'), '.inlineStack {');
    expect(rule).toMatch(/inline-size:\s*min\(100%,\s*40rem\)\s*;/);
  });

  it('FieldInlineAlignmentExample uses it, not the 28rem stack', () => {
    const tsx = read('FieldDemos.tsx');
    const demo = tsx.slice(tsx.indexOf('export function FieldInlineAlignmentExample'));
    expect(demo.slice(0, demo.indexOf('</Example>'))).toContain('styles.inlineStack');
    expect(demo.slice(0, demo.indexOf('</Example>'))).not.toContain('styles.stack}');
  });
});

describe('Input Types grid (issue 8)', () => {
  it('lets a control shrink to its grid cell', () => {
    const rule = block(read('InputDemos.module.css'), '.cell > input {');
    expect(rule).toMatch(/inline-size:\s*100%\s*;/);
    expect(rule).toMatch(/min-inline-size:\s*0\s*;/);
  });
});

describe('Forms cards on the components index (issue 10)', () => {
  it('Forms rows are equal height and no other category gets the class', () => {
    expect(block(read('ComponentsIndex.module.css'), '.gridEqual {')).toMatch(
      /grid-auto-rows:\s*1fr\s*;/,
    );
    expect(read('ComponentsIndex.tsx')).toContain(
      "cat === 'Forms' ? `${styles.grid} ${styles.gridEqual}` : styles.grid",
    );
  });
});
