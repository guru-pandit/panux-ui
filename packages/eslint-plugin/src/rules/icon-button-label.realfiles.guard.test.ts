import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATTERNS, components, createEslint } from '../testing/realFiles';

/**
 * Guards for the guard in `icon-button-label.realfiles.test.ts`: that test is
 * only worth something if its globs really enumerate real files, those files
 * really exercise the rule (import the components from `@panux-ui/react` and
 * render them), the mutated fixtures really differ from the sources, and the
 * rule really depends on the import it tracks.
 */
const iconDemos = `${components}IconButtonDemos.tsx`;

const PANUX_IMPORT = /from '@panux-ui\/react(\/[a-z-]+)?'/;
const RENDERS = /<(IconButton|CloseButton|Button)[\s>/]/;

describe('the icon-button-label real-file guard is not vacuous', () => {
  it('enumerates at least one file per pattern, and files that import and render the components from @panux-ui/react', async () => {
    const eslint = createEslint();
    const perPattern = await Promise.all(PATTERNS.map((pattern) => eslint.lintFiles([pattern])));
    perPattern.forEach((results, index) => {
      expect(results.length, `pattern ${PATTERNS[index]} matched no file`).toBeGreaterThan(0);
    });
    const files = perPattern.flat().map((result) => result.filePath);
    expect(new Set(files).size).toBe(files.length);
    const relevant = files.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return PANUX_IMPORT.test(text) && RENDERS.test(text);
    });
    expect(relevant.length).toBeGreaterThanOrEqual(5);
    for (const name of [
      'IconButtonDemos',
      'CloseButtonDemos',
      'ButtonDemos',
      'ButtonServerDemos',
    ]) {
      expect(
        relevant.some((file) => file.endsWith(`${name}.tsx`)),
        name,
      ).toBe(true);
    }
  });

  it('lints the unmutated demo source clean (the control for the mutated fixtures)', async () => {
    const source = readFileSync(iconDemos, 'utf8');
    const [result] = await createEslint().lintText(source, { filePath: iconDemos });
    expect(result?.messages).toEqual([]);
  });

  it('really mutates the source: the fixture differs from the file and the file stays unchanged', () => {
    const original = readFileSync(iconDemos, 'utf8').replaceAll('\r\n', '\n');
    const mutated = original.replace(
      '<IconButton size="sm" label="Add item (small)">',
      '<IconButton size="sm">',
    );
    expect(mutated).not.toBe(original);
    expect(mutated.length).toBeLessThan(original.length);
    expect(readFileSync(iconDemos, 'utf8').replaceAll('\r\n', '\n')).toBe(original);
  });

  it('is silent once the import no longer comes from @panux-ui/react (the rule tracks the real import)', async () => {
    const original = readFileSync(iconDemos, 'utf8').replaceAll('\r\n', '\n');
    const from = '<IconButton size="sm" label="Add item (small)">';
    expect(original).toContain(from);
    const mutated = original
      .replace(from, '<IconButton size="sm">')
      .replace("} from '@panux-ui/react';", "} from './not-panux';");
    expect(mutated).toContain("'./not-panux'");
    const [result] = await createEslint().lintText(mutated, { filePath: iconDemos });
    expect(result?.messages).toEqual([]);
  });
});
