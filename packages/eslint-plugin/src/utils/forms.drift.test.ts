import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FORM_CONTROLS, FORM_CONTROL_NAMES } from './components';
import {
  FIELDSET_COMPOUND,
  FIELDSET_PARTS,
  FIELDSET_PART_NAMES,
  FIELD_COMPOUND,
  FIELD_PARTS,
  FIELD_PART_NAMES,
  fieldFlatExportName,
  fieldsetFlatExportName,
} from './compounds';

/**
 * The drift test for the Forms tables `panux/control-name` and
 * `panux/field-parts` depend on: the element each part renders is read from the
 * headless sources (`asChild ? Slot : '<tag>'`), the compound export keys and the
 * flat exports from the styled package, and the controls and subpaths from its
 * barrel and `package.json`. A part renamed, a tag changed or a subpath removed
 * fails here instead of leaving the rules silently checking something else.
 */
const coreDir = fileURLToPath(new URL('../../../core/src/Field/', import.meta.url));
const reactRoot = fileURLToPath(new URL('../../../react/', import.meta.url));
const coreField = readFileSync(`${coreDir}Field.tsx`, 'utf8');
const coreFieldset = readFileSync(`${coreDir}Fieldset.tsx`, 'utf8');
const barrel = readFileSync(`${reactRoot}src/index.ts`, 'utf8');
const reactPkg = JSON.parse(readFileSync(`${reactRoot}package.json`, 'utf8')) as {
  exports: Record<string, unknown>;
};

/** The tag of the first `asChild ? Slot : '<tag>'` line after the named export's declaration. */
function renderedTag(source: string, exportName: string): string | undefined {
  const start = source.indexOf(`export const ${exportName} = forwardRef`);
  expect(start, `export const ${exportName} not found`).toBeGreaterThan(-1);
  return /const Comp = asChild \? Slot : '([a-z]+)';/.exec(source.slice(start))?.[1];
}

/** The keys and values of `export const <Name> = { Key: Value, ... };`. */
function namespaceObject(source: string, name: string): { key: string; value: string }[] {
  const match = new RegExp(`export const ${name} = \\{([^}]*)\\};`).exec(source);
  expect(match, `export const ${name} = {...} not found`).not.toBe(null);
  return [...(match?.[1] ?? '').matchAll(/(\w+):\s*(\w+)/g)].map((m) => ({
    key: m[1] ?? '',
    value: m[2] ?? '',
  }));
}

describe('FIELD_PARTS against packages/core/src/Field/Field.tsx', () => {
  it.each(FIELD_PART_NAMES)(
    'renders %s as the element in the table when asChild is off',
    (part) => {
      expect(renderedTag(coreField, fieldFlatExportName(part))).toBe(FIELD_PARTS[part]);
    },
  );
});

describe('FIELDSET_PARTS against packages/core/src/Field/Fieldset.tsx', () => {
  it.each(FIELDSET_PART_NAMES)(
    'renders %s as the element in the table when asChild is off',
    (part) => {
      expect(renderedTag(coreFieldset, fieldsetFlatExportName(part))).toBe(FIELDSET_PARTS[part]);
    },
  );
});

describe('the compound exports of @panux-ui/react', () => {
  const field = readFileSync(`${reactRoot}src/Field/Field.tsx`, 'utf8');
  const fieldset = readFileSync(`${reactRoot}src/Fieldset/Fieldset.tsx`, 'utf8');

  it('has exactly the parts of the Field namespace object, each keyed to its flat export', () => {
    expect(namespaceObject(field, FIELD_COMPOUND)).toEqual(
      FIELD_PART_NAMES.map((part) => ({ key: part, value: fieldFlatExportName(part) })),
    );
  });

  it('has exactly the parts of the Fieldset namespace object, each keyed to its flat export', () => {
    expect(namespaceObject(fieldset, FIELDSET_COMPOUND)).toEqual(
      FIELDSET_PART_NAMES.map((part) => ({ key: part, value: fieldsetFlatExportName(part) })),
    );
  });

  it.each([
    ...FIELD_PART_NAMES.map(fieldFlatExportName).map((name) => [name, field] as const),
    ...FIELDSET_PART_NAMES.map(fieldsetFlatExportName).map((name) => [name, fieldset] as const),
  ])('exports %s from the barrel and from its source', (name, source) => {
    expect(barrel.split(/\W+/)).toContain(name);
    expect(source).toContain(`export const ${name} = forwardRef`);
  });

  it.each([FIELD_COMPOUND, FIELDSET_COMPOUND])(
    'exports the namespace object %s from the barrel',
    (name) => {
      expect(barrel.split(/\W+/)).toContain(name);
    },
  );

  it('has the ./field and ./fieldset subpaths the rules treat as Panux', () => {
    expect(Object.keys(reactPkg.exports)).toEqual(
      expect.arrayContaining(['./field', './fieldset']),
    );
  });
});

describe('FORM_CONTROLS against the real package', () => {
  it('lists exactly Input and Textarea', () => {
    expect(FORM_CONTROL_NAMES).toEqual(['Input', 'Textarea']);
  });

  it.each(FORM_CONTROL_NAMES)('exports %s from the barrel, its source and its subpath', (name) => {
    const source = readFileSync(`${reactRoot}src/${name}/${name}.tsx`, 'utf8');
    expect(source).toContain(`export const ${name} = forwardRef`);
    expect(barrel.split(/\W+/)).toContain(name);
    expect(Object.keys(reactPkg.exports)).toContain(`./${FORM_CONTROLS[name].subpath}`);
  });
});
