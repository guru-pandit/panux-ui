import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cx } from './cx';

/** The expression `cx` replaced, kept verbatim as the parity oracle. */
function oldExpression(recipeClassName: string, className?: string): string {
  return className ? `${recipeClassName} ${className}` : recipeClassName;
}

describe('cx', () => {
  const recipe = 'recipe_abc';

  it.each([undefined, '', 'a', ' a ', 'a b', '   ', 'recipe_abc'])(
    'is byte-identical to the old merge expression for className %j',
    (className) => {
      expect(cx(recipe, className)).toBe(oldExpression(recipe, className));
    },
  );

  it('drops undefined, null, false and empty-string parts', () => {
    expect(cx('a', undefined, null, false, '', 'b')).toBe('a b');
    expect(cx(false, undefined)).toBe('');
  });

  it('does not dedupe, trim or merge', () => {
    expect(cx('a', 'a')).toBe('a a');
    expect(cx('a', ' b ')).toBe('a  b ');
  });
});

describe('className merge source pin', () => {
  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) return sourceFiles(full);
      return /\.tsx$/.test(name) && !/\.(test|a11y\.test|stories)\.tsx$/.test(name) ? [full] : [];
    });
  }

  it('has no remaining hand-rolled `className ? `...`` merge in component sources', () => {
    const srcDir = resolve(__dirname, '..');
    const offenders = sourceFiles(srcDir).filter((file) =>
      readFileSync(file, 'utf8').includes('className ? `'),
    );
    expect(offenders).toEqual([]);
  });
});
