import { describe, expect, it } from 'vitest';
import {
  BLOCKQUOTE_PARTS,
  FIELDSET_PART_NAMES,
  FIELD_PART_NAMES,
  PART_NAMES,
  elementOf,
  flatExportName,
  formsElementOf,
  formsImportTable,
  TOGGLE_IDS,
  isPartName,
  isToggleGroupId,
  isToggleRootId,
  partIdOf,
  partNameOf,
} from './compounds';

describe('compounds helpers', () => {
  it('lists exactly Root, Content and Caption in that order', () => {
    expect(PART_NAMES).toEqual(['Root', 'Content', 'Caption']);
  });

  it('accepts only own part names, never an Object.prototype member', () => {
    for (const name of PART_NAMES) expect(isPartName(name)).toBe(true);
    for (const name of ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'root', '']) {
      expect(isPartName(name), name).toBe(false);
    }
  });

  it('round-trips a part name through its id and maps it to its element', () => {
    for (const part of PART_NAMES) {
      expect(partNameOf(partIdOf(part))).toBe(part);
      expect(elementOf(partIdOf(part))).toBe(BLOCKQUOTE_PARTS[part]);
      expect(flatExportName(part)).toBe(`Blockquote${part}`);
    }
    expect(partIdOf('Caption')).toBe('Blockquote.Caption');
    expect(elementOf('Blockquote.Root')).toBe('figure');
    expect(elementOf('Blockquote.Content')).toBe('blockquote');
    expect(elementOf('Blockquote.Caption')).toBe('figcaption');
  });
});

describe('the Forms import table', () => {
  it('resolves the compound members and the flat exports to the same id', () => {
    expect(formsImportTable.resolve(['Field', 'Label'])).toBe('Field.Label');
    expect(formsImportTable.resolve(['FieldLabel'])).toBe('Field.Label');
    expect(formsImportTable.resolve(['Fieldset', 'Legend'])).toBe('Fieldset.Legend');
    expect(formsImportTable.resolve(['FieldsetLegend'])).toBe('Fieldset.Legend');
    expect(formsImportTable.resolve(['Input'])).toBe('Input');
    expect(formsImportTable.resolve(['Textarea'])).toBe('Textarea');
  });

  it('resolves nothing for an unknown part, a deeper path or another export', () => {
    for (const segments of [
      ['Field'],
      ['Field', 'Legend'],
      ['Fieldset', 'Label'],
      ['Field', 'Label', 'x'],
      ['Input', 'Root'],
      ['FieldLegend'],
      ['Button'],
      ['constructor'],
      ['Field', 'constructor'],
      [],
    ]) {
      expect(formsImportTable.resolve(segments), segments.join('.')).toBeUndefined();
    }
  });

  it('maps a part id to its element, and a control to none', () => {
    expect(formsElementOf('Field.Label')).toBe('label');
    expect(formsElementOf('Field.Root')).toBe('div');
    expect(formsElementOf('Fieldset.Root')).toBe('fieldset');
    expect(formsElementOf('Fieldset.Legend')).toBe('legend');
    expect(formsElementOf('Input')).toBeUndefined();
  });

  it('lists the parts of each compound in the documented order', () => {
    expect(FIELD_PART_NAMES).toEqual(['Root', 'Label', 'Description', 'Error']);
    expect(FIELDSET_PART_NAMES).toEqual(['Root', 'Legend', 'Description', 'Error']);
  });
});

describe('the toggle part of the Forms import table', () => {
  it('lists every part of the three compounds in table order', () => {
    expect(TOGGLE_IDS).toEqual([
      'Checkbox.Root',
      'Checkbox.Input',
      'Checkbox.Control',
      'Checkbox.Indicator',
      'Checkbox.Label',
      'Checkbox.Group',
      'Radio.Group',
      'Radio.Item',
      'Radio.Input',
      'Radio.Control',
      'Radio.Indicator',
      'Radio.Label',
      'Switch.Root',
      'Switch.Input',
      'Switch.Control',
      'Switch.Thumb',
      'Switch.Label',
    ]);
  });

  it('resolves the compound members and the flat exports to the same id', () => {
    for (const id of TOGGLE_IDS) {
      const [compound, part] = id.split('.');
      expect(formsImportTable.resolve([compound ?? '', part ?? ''])).toBe(id);
      expect(formsImportTable.resolve([`${compound}${part}`])).toBe(id);
    }
  });

  it('resolves nothing for a part of another compound, a deeper path or the bare compound', () => {
    for (const segments of [
      ['Checkbox'],
      ['Radio'],
      ['Switch'],
      ['Checkbox', 'Thumb'],
      ['Switch', 'Group'],
      ['Radio', 'Root'],
      ['Checkbox', 'Label', 'x'],
      ['Checkbox', 'constructor'],
      ['CheckboxItem'],
      ['RadioRoot'],
      ['SwitchGroup'],
    ]) {
      expect(formsImportTable.resolve(segments), segments.join('.')).toBeUndefined();
    }
  });

  it('knows the root and the group of each compound', () => {
    expect(TOGGLE_IDS.filter(isToggleRootId)).toEqual([
      'Checkbox.Root',
      'Radio.Item',
      'Switch.Root',
    ]);
    expect(TOGGLE_IDS.filter(isToggleGroupId)).toEqual(['Checkbox.Group', 'Radio.Group']);
  });

  it('maps a toggle part to its element', () => {
    expect(formsElementOf('Checkbox.Root')).toBe('span');
    expect(formsElementOf('Checkbox.Label')).toBe('label');
    expect(formsElementOf('Radio.Group')).toBe('div');
    expect(formsElementOf('Switch.Input')).toBe('input');
  });
});

describe('the Forms import table for NativeSelect, NumberInput and Slider', () => {
  it('resolves the compound and the flat exports to the part id', () => {
    expect(formsImportTable.resolve(['NativeSelect'])).toBe('NativeSelect');
    expect(formsImportTable.resolve(['NumberInput', 'Root'])).toBe('NumberInput.Root');
    expect(formsImportTable.resolve(['NumberInputInput'])).toBe('NumberInput.Input');
    expect(formsImportTable.resolve(['NumberInputIncrement'])).toBe('NumberInput.Increment');
    expect(formsImportTable.resolve(['Slider', 'Thumb'])).toBe('Slider.Thumb');
    expect(formsImportTable.resolve(['SliderRoot'])).toBe('Slider.Root');
    expect(formsImportTable.resolve(['SliderTrack'])).toBe('Slider.Track');
  });

  it('does not resolve an unknown part, a deeper path or a bare compound', () => {
    for (const segments of [
      ['NumberInput'],
      ['Slider'],
      ['NumberInput', 'Wheel'],
      ['Slider', 'Knob'],
      ['Slider', 'Thumb', 'x'],
      ['NativeSelect', 'Option'],
      ['NumberInput', 'constructor'],
      ['SliderKnob'],
      ['NumberInputWheel'],
    ]) {
      expect(formsImportTable.resolve(segments), segments.join('.')).toBeUndefined();
    }
  });

  it('maps a NumberInput or Slider part to its element', () => {
    expect(formsElementOf('NumberInput.Root')).toBe('div');
    expect(formsElementOf('NumberInput.Input')).toBe('input');
    expect(formsElementOf('NumberInput.Increment')).toBe('button');
    expect(formsElementOf('Slider.Thumb')).toBe('div');
    expect(formsElementOf('NativeSelect')).toBeUndefined();
  });
});
