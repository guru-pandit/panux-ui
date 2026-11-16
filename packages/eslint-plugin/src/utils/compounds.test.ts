import { describe, expect, it } from 'vitest';
import {
  BLOCKQUOTE_PARTS,
  PART_NAMES,
  elementOf,
  flatExportName,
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
