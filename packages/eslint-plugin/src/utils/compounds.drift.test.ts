import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BLOCKQUOTE_PARTS, COMPOUND_NAME, PART_NAMES, flatExportName } from './compounds';

const componentSource = readFileSync(
  fileURLToPath(new URL('../../../react/src/Blockquote/Blockquote.tsx', import.meta.url)),
  'utf8',
);

describe('compounds table against packages/react/src/Blockquote/Blockquote.tsx', () => {
  it.each(PART_NAMES)('renders %s as the element in the table when asChild is off', (part) => {
    const start = componentSource.indexOf(`function ${flatExportName(part)}(`);
    expect(start, `${flatExportName(part)} function not found in Blockquote.tsx`).toBeGreaterThan(
      -1,
    );
    const match = /const Comp = asChild \? Slot : '([a-z]+)';/.exec(componentSource.slice(start));
    expect(match, `no "asChild ? Slot : '<tag>'" line after ${flatExportName(part)}`).not.toBe(
      null,
    );
    expect(match?.[1]).toBe(BLOCKQUOTE_PARTS[part]);
  });

  it('has exactly the parts of the Blockquote namespace object', () => {
    const namespace = /export const Blockquote = \{([^}]*)\};/.exec(componentSource);
    expect(namespace).not.toBe(null);
    const keys = [...(namespace?.[1] ?? '').matchAll(/(\w+):\s*(\w+)/g)].map((m) => ({
      key: m[1],
      value: m[2],
    }));
    expect(keys).toEqual(PART_NAMES.map((part) => ({ key: part, value: flatExportName(part) })));
  });

  it('names the compound the way the component exports it', () => {
    expect(COMPOUND_NAME).toBe('Blockquote');
    expect(componentSource).toContain('export const Blockquote = {');
  });
});

describe('the import forms the rule recognises exist in the real package', () => {
  const reactRoot = fileURLToPath(new URL('../../../react/', import.meta.url));
  const barrel = readFileSync(`${reactRoot}src/index.ts`, 'utf8');
  const reactPkg = JSON.parse(readFileSync(`${reactRoot}package.json`, 'utf8')) as {
    exports: Record<string, unknown>;
  };

  it('has the ./blockquote subpath the rule treats as Panux', () => {
    expect(Object.keys(reactPkg.exports)).toContain('./blockquote');
  });

  it.each([COMPOUND_NAME, ...PART_NAMES.map(flatExportName)])(
    'exports %s from the barrel and from the Blockquote source',
    (name) => {
      expect(barrel.split(/\W+/)).toContain(name);
      expect(componentSource).toContain(`export const ${name} =`);
    },
  );
});
