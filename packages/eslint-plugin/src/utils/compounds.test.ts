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
  isPartName,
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
