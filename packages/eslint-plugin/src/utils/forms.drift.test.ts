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
  NUMBER_INPUT_COMPOUND,
  NUMBER_INPUT_PARTS,
  SEGMENTED_CONTROL_COMPOUND,
  SEGMENTED_CONTROL_PARTS,
  SEGMENTED_CONTROL_PART_NAMES,
  SELECT_COMPOUND,
  SELECT_PARTS,
  SELECT_PART_NAMES,
  segmentedControlFlatExportName,
  selectFlatExportName,
  NUMBER_INPUT_PART_NAMES,
  SLIDER_COMPOUND,
  SLIDER_PARTS,
  SLIDER_PART_NAMES,
  TOGGLE_COMPOUNDS,
  TOGGLE_IDS,
  TOGGLE_PARTS,
  fieldFlatExportName,
  fieldsetFlatExportName,
  numberInputFlatExportName,
  sliderFlatExportName,
  toggleCompoundOf,
  toggleFlatExportName,
  togglePartOf,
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
  it('lists exactly Input, Textarea and NativeSelect', () => {
    expect(FORM_CONTROL_NAMES).toEqual(['Input', 'Textarea', 'NativeSelect']);
  });

  it.each(FORM_CONTROL_NAMES)('exports %s from the barrel, its source and its subpath', (name) => {
    const source = readFileSync(`${reactRoot}src/${name}/${name}.tsx`, 'utf8');
    expect(source).toContain(`export const ${name} = forwardRef`);
    expect(barrel.split(/\W+/)).toContain(name);
    expect(Object.keys(reactPkg.exports)).toContain(`./${FORM_CONTROLS[name].subpath}`);
  });
});

describe('TOGGLE_PARTS against the headless sources and @panux-ui/react', () => {
  const coreRoot = fileURLToPath(new URL('../../../core/src/', import.meta.url));
  /** The core source that declares each toggle compound's flat parts. */
  const CORE_SOURCE = {
    Checkbox: 'Checkbox/Checkbox.tsx',
    Radio: 'RadioGroup/RadioGroup.tsx',
    Switch: 'Switch/Switch.tsx',
  } as const;
  const REACT_SOURCE = {
    Checkbox: 'Checkbox/Checkbox.tsx',
    Radio: 'Radio/Radio.tsx',
    Switch: 'Switch/Switch.tsx',
  } as const;
  const SUBPATH = { Checkbox: './checkbox', Radio: './radio', Switch: './switch' } as const;
  const toggleInput = readFileSync(`${coreRoot}Checkbox/toggleInput.tsx`, 'utf8');

  it('lists exactly Checkbox, Radio and Switch', () => {
    expect(TOGGLE_COMPOUNDS).toEqual(['Checkbox', 'Radio', 'Switch']);
  });

  it.each(TOGGLE_IDS.filter((id) => togglePartOf(id) !== 'Input'))(
    'renders %s as the element in the table when asChild is off',
    (id) => {
      const compound = toggleCompoundOf(id);
      const source = readFileSync(`${coreRoot}${CORE_SOURCE[compound]}`, 'utf8');
      const part = togglePartOf(id) as keyof (typeof TOGGLE_PARTS)[typeof compound];
      expect(renderedTag(source, toggleFlatExportName(id))).toBe(TOGGLE_PARTS[compound][part]);
    },
  );

  it('renders every Input part as the native input, through the one shared ToggleInput', () => {
    expect(/const Comp = asChild \? Slot : '([a-z]+)';/.exec(toggleInput)?.[1]).toBe('input');
    for (const compound of TOGGLE_COMPOUNDS) {
      const parts: Record<string, string> = TOGGLE_PARTS[compound];
      expect(parts.Input).toBe('input');
      const source = readFileSync(`${coreRoot}${CORE_SOURCE[compound]}`, 'utf8');
      expect(source).toContain(`export const ${compound}Input = forwardRef`);
    }
  });

  it.each(TOGGLE_COMPOUNDS)('has exactly the parts of the %s namespace object', (compound) => {
    const source = readFileSync(`${reactRoot}src/${REACT_SOURCE[compound]}`, 'utf8');
    expect(namespaceObject(source, compound)).toEqual(
      Object.keys(TOGGLE_PARTS[compound]).map((part) => ({
        key: part,
        value: toggleFlatExportName(`${compound}.${part}` as (typeof TOGGLE_IDS)[number]),
      })),
    );
  });

  it.each(TOGGLE_IDS)('exports %s as a flat part from the barrel and from its source', (id) => {
    const source = readFileSync(`${reactRoot}src/${REACT_SOURCE[toggleCompoundOf(id)]}`, 'utf8');
    expect(barrel.split(/\W+/)).toContain(toggleFlatExportName(id));
    expect(source).toContain(`export const ${toggleFlatExportName(id)} = forwardRef`);
  });

  it.each(TOGGLE_COMPOUNDS)('exports the namespace object %s and its subpath', (compound) => {
    expect(barrel.split(/\W+/)).toContain(compound);
    expect(Object.keys(reactPkg.exports)).toContain(SUBPATH[compound]);
  });
});

describe('FORM_CONTROLS NativeSelect against the real component', () => {
  it('renders a native select through the Field control', () => {
    const source = readFileSync(`${reactRoot}src/NativeSelect/NativeSelect.tsx`, 'utf8');
    expect(source).toContain('as="select"');
    expect(source).toContain('asChild={asChild}');
  });
});

describe('NUMBER_INPUT_PARTS and SLIDER_PARTS against the headless sources and @panux-ui/react', () => {
  const coreRoot = fileURLToPath(new URL('../../../core/src/', import.meta.url));
  const coreNumber = readFileSync(`${coreRoot}NumberInput/NumberInput.tsx`, 'utf8');
  const coreSlider = readFileSync(`${coreRoot}Slider/Slider.tsx`, 'utf8');
  const reactNumber = readFileSync(`${reactRoot}src/NumberInput/NumberInput.tsx`, 'utf8');
  const reactSlider = readFileSync(`${reactRoot}src/Slider/Slider.tsx`, 'utf8');

  /** The tag a Slider part renders when asChild is off: `Comp = asChild ? Slot : 'div'`, or, for the Thumb, the plain `<div` returned after the asChild branch. */
  function sliderTag(part: (typeof SLIDER_PART_NAMES)[number]): string | undefined {
    if (part !== 'Thumb') return renderedTag(coreSlider, sliderFlatExportName(part));
    const start = coreSlider.indexOf('export const SliderThumb = forwardRef');
    expect(start, 'export const SliderThumb not found').toBeGreaterThan(-1);
    const body = coreSlider.slice(start);
    const end = body.indexOf('\n});');
    return /\n {2}return \(\s*<([a-z]+) \{\.\.\.common\}>/.exec(body.slice(0, end))?.[1];
  }

  it.each(SLIDER_PART_NAMES)(
    'renders Slider.%s as the element in the table when asChild is off',
    (part) => {
      expect(sliderTag(part)).toBe(SLIDER_PARTS[part]);
    },
  );

  it.each(['Root', 'Input'] as const)(
    'renders NumberInput.%s as the element in the table when asChild is off',
    (part) => {
      expect(renderedTag(coreNumber, numberInputFlatExportName(part))).toBe(
        NUMBER_INPUT_PARTS[part],
      );
    },
  );

  it.each(['Increment', 'Decrement'] as const)(
    'renders NumberInput.%s through the one shared stepper, as a button when asChild is off',
    (part) => {
      expect(coreNumber).toContain(`export const ${numberInputFlatExportName(part)} = forwardRef`);
      expect(
        /const Comp = asChild \? Slot : '([a-z]+)';/.exec(
          coreNumber.slice(coreNumber.indexOf('NumberInputStepperProps {')),
        )?.[1],
      ).toBe('button');
      expect(NUMBER_INPUT_PARTS[part]).toBe('button');
    },
  );

  it('has exactly the parts of the NumberInput namespace object, each keyed to its flat export', () => {
    expect(namespaceObject(reactNumber, NUMBER_INPUT_COMPOUND)).toEqual(
      NUMBER_INPUT_PART_NAMES.map((part) => ({
        key: part,
        value: numberInputFlatExportName(part),
      })),
    );
  });

  it('has exactly the parts of the Slider namespace object, each keyed to its flat export', () => {
    expect(namespaceObject(reactSlider, SLIDER_COMPOUND)).toEqual(
      SLIDER_PART_NAMES.map((part) => ({ key: part, value: sliderFlatExportName(part) })),
    );
  });

  it.each([
    ...NUMBER_INPUT_PART_NAMES.map(numberInputFlatExportName).map((n) => [n, reactNumber] as const),
    ...SLIDER_PART_NAMES.map(sliderFlatExportName).map((n) => [n, reactSlider] as const),
  ])('exports %s from the barrel and from its source', (name, source) => {
    expect(barrel.split(/\W+/)).toContain(name);
    expect(source).toContain(`export const ${name} = forwardRef`);
  });

  it.each([
    [NUMBER_INPUT_COMPOUND, './number-input'],
    [SLIDER_COMPOUND, './slider'],
    ['NativeSelect', './native-select'],
  ])('exports %s from the barrel and the %s subpath', (name, subpath) => {
    expect(barrel.split(/\W+/)).toContain(name);
    expect(Object.keys(reactPkg.exports)).toContain(subpath);
  });
});

describe('SELECT_PARTS and SEGMENTED_CONTROL_PARTS against the headless sources and @panux-ui/react', () => {
  const coreRoot = fileURLToPath(new URL('../../../core/src/', import.meta.url));
  const coreSelect = readFileSync(`${coreRoot}Select/Select.tsx`, 'utf8');
  const coreRadio = readFileSync(`${coreRoot}RadioGroup/RadioGroup.tsx`, 'utf8');
  const coreSegmented = readFileSync(`${coreRoot}SegmentedControl/SegmentedControl.tsx`, 'utf8');
  const reactSelect = readFileSync(`${reactRoot}src/Select/Select.tsx`, 'utf8');
  const reactSegmented = readFileSync(
    `${reactRoot}src/SegmentedControl/SegmentedControl.tsx`,
    'utf8',
  );

  it.each(SELECT_PART_NAMES.filter((part) => part !== 'Root'))(
    'renders Select.%s as the element in the table when asChild is off',
    (part) => {
      expect(renderedTag(coreSelect, selectFlatExportName(part))).toBe(SELECT_PARTS[part]);
    },
  );

  it('keeps Select.Root a plain function with no element, no ref and no asChild, so the table has none', () => {
    expect(SELECT_PARTS.Root).toBeNull();
    expect(coreSelect).toContain('export function SelectRoot(');
    expect(coreSelect).not.toContain('export const SelectRoot = forwardRef');
  });

  it('renders SegmentedControl.Root and .Item through RadioGroup and RadioItem, a div and a span when asChild is off', () => {
    expect(coreSegmented).toContain('<RadioGroup ');
    expect(renderedTag(coreRadio, 'RadioGroup')).toBe(SEGMENTED_CONTROL_PARTS.Root);
    expect(renderedTag(coreRadio, 'RadioItem')).toBe(SEGMENTED_CONTROL_PARTS.Item);
    expect(coreSegmented).toContain('export const SegmentedControlItem = forwardRef');
  });

  it('has exactly the parts of the Select namespace object, each keyed to its flat export', () => {
    expect(namespaceObject(reactSelect, SELECT_COMPOUND)).toEqual(
      SELECT_PART_NAMES.map((part) => ({ key: part, value: selectFlatExportName(part) })),
    );
  });

  it('has exactly the parts of the SegmentedControl namespace object, each keyed to its flat export', () => {
    expect(namespaceObject(reactSegmented, SEGMENTED_CONTROL_COMPOUND)).toEqual(
      SEGMENTED_CONTROL_PART_NAMES.map((part) => ({
        key: part,
        value: segmentedControlFlatExportName(part),
      })),
    );
  });

  it.each([
    ...SELECT_PART_NAMES.map(selectFlatExportName).map((n) => [n, reactSelect] as const),
    ...SEGMENTED_CONTROL_PART_NAMES.map(segmentedControlFlatExportName).map(
      (n) => [n, reactSegmented] as const,
    ),
  ])('exports %s from the barrel and from its source', (name, source) => {
    expect(barrel.split(/\W+/)).toContain(name);
    expect(source).toMatch(new RegExp(`export (const|function) ${name}\\b`));
  });

  it.each([
    [SELECT_COMPOUND, './select'],
    [SEGMENTED_CONTROL_COMPOUND, './segmented-control'],
  ])('exports %s from the barrel and the %s subpath', (name, subpath) => {
    expect(barrel.split(/\W+/)).toContain(name);
    expect(Object.keys(reactPkg.exports)).toContain(subpath);
  });
});
