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

describe('Form.Submit Colors gallery (ISSUE-F1B-2)', () => {
  it('keeps every column at its natural width: no shrinkable minmax(0, ...) track', () => {
    const rule = block(read('FormDemos.module.css'), '.colorGrid {');
    expect(rule).toMatch(/grid-template-columns:\s*max-content repeat\(5,\s*max-content\)\s*;/);
    expect(rule).not.toContain('minmax(');
    expect(rule).toMatch(/inline-size:\s*max-content\s*;/);
  });

  it('lets the form shrink below the grid width: it is a flex item of the preview, which clips overflow', () => {
    expect(block(read('FormDemos.module.css'), '.colorForm {')).toMatch(/min-inline-size:\s*0\s*;/);
    const tsx = read('FormDemos.tsx');
    const demo = tsx.slice(tsx.indexOf('export function FormSubmitColorsExample'));
    expect(demo.slice(0, demo.indexOf('colorScroll'))).toContain('className={styles.colorForm}');
  });

  it('scrolls sideways inside a labelled, keyboard-focusable group instead of squeezing the buttons', () => {
    expect(block(read('FormDemos.module.css'), '.colorScroll {')).toMatch(/overflow-x:\s*auto\s*;/);
    const tsx = read('FormDemos.tsx');
    const demo = tsx.slice(tsx.indexOf('export function FormSubmitColorsExample'));
    const scroller = demo.slice(demo.indexOf('<div'), demo.indexOf('>', demo.indexOf('colorScroll')));
    expect(scroller).toContain('styles.colorScroll');
    expect(scroller).toContain('role="group"');
    expect(scroller).toContain('aria-label="Form.Submit colors, scrollable"');
    expect(scroller).toContain('tabIndex={0}');
  });
});
