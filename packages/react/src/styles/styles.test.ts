import { describe, expect, it } from 'vitest';
import { focusRingStyle } from './focusRing.css';
import * as typography from './typography.css';

/**
 * Smoke tests for packages/react/src/styles/ — these are plain style-rule
 * objects (not components), so there's no render/DOM behavior to test; what
 * matters is the shape contract every recipe (and, later, Prose's
 * `globalStyle`) depends on: plain serializable objects, token references
 * only (never literal colors/px), and the specific `:focus-visible` +
 * forced-colors behavior focusRing.css.ts documents.
 */

// A literal hex/rgb/hsl color or a bare pixel number would mean a value
// slipped in without going through the token system — every value in these
// files must be a CSS var() reference (tokens) or a structural/keyword
// value (e.g. 'solid', 'underline', 0).
function assertNoLiteralColorOrPx(value: unknown, path: string) {
  if (typeof value !== 'string') return;
  expect(value, `${path} looks like a literal hex color`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  expect(value, `${path} looks like a literal rgb()/hsl() color`).not.toMatch(/^(rgb|hsl)a?\(/);
  expect(value, `${path} looks like a literal px value`).not.toMatch(/\d+px/);
}

function walk(obj: unknown, path: string, visit: (value: unknown, path: string) => void) {
  visit(obj, path);
  if (obj && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) {
      walk(value, `${path}.${key}`, visit);
    }
  }
}

describe('styles/focusRing.css', () => {
  it('is a plain serializable object', () => {
    expect(() => JSON.stringify(focusRingStyle)).not.toThrow();
    expect(typeof focusRingStyle).toBe('object');
  });

  it('targets :focus-visible, not :focus', () => {
    expect(focusRingStyle).toHaveProperty(':focus-visible');
    expect(focusRingStyle).not.toHaveProperty(':focus');
  });

  it('references token vars for outline color/width/offset, not literals', () => {
    const rule = focusRingStyle[':focus-visible'] as Record<string, unknown>;
    expect(rule.outline).toContain('var(');
    expect(rule.outlineOffset).toContain('var(');
  });

  it('has a forced-colors branch mapping to the system Highlight color', () => {
    const media = focusRingStyle['@media'] as Record<string, Record<string, Record<string, unknown>>>;
    expect(media).toBeDefined();
    const forcedColors = media['(forced-colors: active)'];
    expect(forcedColors).toBeDefined();
    const forcedFocusVisible = forcedColors?.[':focus-visible'];
    expect(forcedFocusVisible).toBeDefined();
    expect(String(forcedFocusVisible?.outline)).toContain('Highlight');
  });

  it('never sets outline: none without a replacement', () => {
    walk(focusRingStyle, 'focusRingStyle', (value, path) => {
      if (path.endsWith('.outline')) {
        expect(value, `${path} must not be 'none'`).not.toBe('none');
      }
    });
  });
});

describe('styles/typography.css', () => {
  const roles = Object.entries(typography);

  it('exports the full role set', () => {
    const names = Object.keys(typography);
    for (const role of [
      'textBase',
      'body',
      'heading1',
      'heading2',
      'heading3',
      'heading4',
      'heading5',
      'heading6',
      'inlineCode',
      'blockquote',
      'link',
      'mark',
    ]) {
      expect(names).toContain(role);
    }
  });

  it.each(roles)('%s is a plain serializable style-rule object', (_name, rule) => {
    expect(() => JSON.stringify(rule)).not.toThrow();
    expect(typeof rule).toBe('object');
    expect(rule).not.toBeNull();
  });

  it.each(roles)('%s has zero literal colors/px — token references only', (name, rule) => {
    walk(rule, name, (value, path) => assertNoLiteralColorOrPx(value, path));
  });
});
