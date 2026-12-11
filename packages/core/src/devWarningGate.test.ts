import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * CP-F3 CR-4. A development warning is stripped from a production bundle only
 * when its call site is dead code the minifier can drop: the effect that holds
 * a `warnOnce` call must start with the NODE_ENV return, so the effect and the
 * message string inside it go away together (the pattern of Checkbox.tsx and
 * Field.tsx). `warnOnce` checks the variable itself, but a message string that
 * stays in an ungated call site stays in the bundle.
 */

const GATE = "if (process.env.NODE_ENV === 'production') return;";

/** Every `useEffect(() => { ... })` whose body holds a `warnOnce(`, with the first statement of the body. */
function warningEffects(source: string): { line: number; firstStatement: string }[] {
  const found: { line: number; firstStatement: string }[] = [];
  const marker = /useEffect\(\(\) => \{\r?\n/g;
  for (let match = marker.exec(source); match; match = marker.exec(source)) {
    const bodyStart = match.index + match[0].length;
    const next = source.slice(bodyStart).search(/\n\s*\}, \[/);
    const body = source.slice(bodyStart, next === -1 ? undefined : bodyStart + next);
    if (!body.includes('warnOnce(')) continue;
    found.push({
      line: source.slice(0, match.index).split('\n').length,
      firstStatement: (body.split(/\r?\n/)[0] ?? '').trim(),
    });
  }
  return found;
}

describe('development warnings start with the production return', () => {
  for (const file of ['NumberInput/NumberInput.tsx', 'Slider/Slider.tsx', 'SegmentedControl/SegmentedControl.tsx', 'Select/Select.tsx']) {
    it(`${file}: every effect that warns is gated on its first line`, () => {
      const source = readFileSync(resolve(__dirname, file), 'utf8');
      const effects = warningEffects(source);
      expect(effects.length).toBeGreaterThan(0);
      for (const effect of effects) {
        expect(effect.firstStatement, `${file}:${effect.line}`).toBe(GATE);
      }
    });
  }

  it('the scanner sees an ungated warning effect (the guard bites)', () => {
    const bad = "useEffect(() => {\n  if (x) {\n    warnOnce('k', 'm');\n  }\n}, [x]);\n";
    expect(warningEffects(bad)).toEqual([{ line: 1, firstStatement: 'if (x) {' }]);
  });
});
