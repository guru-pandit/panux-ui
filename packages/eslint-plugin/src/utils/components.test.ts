import { describe, expect, it } from 'vitest';
import {
  BUTTON_COMPONENTS,
  BUTTON_COMPONENT_NAMES,
  buttonImportTable,
  isButtonComponentName,
} from './components';

describe('button components table', () => {
  it('lists exactly IconButton, CloseButton and Button', () => {
    expect(BUTTON_COMPONENT_NAMES).toEqual(['IconButton', 'CloseButton', 'Button']);
  });

  it('accepts only own component names, never an Object.prototype member', () => {
    for (const name of BUTTON_COMPONENT_NAMES) expect(isButtonComponentName(name)).toBe(true);
    for (const name of ['constructor', 'toString', '__proto__', 'iconButton', 'Blockquote', '']) {
      expect(isButtonComponentName(name), name).toBe(false);
    }
  });

  it('says IconButton and CloseButton are named by label and Button is not', () => {
    expect(BUTTON_COMPONENTS.IconButton.labelProp).toBe('label');
    expect(BUTTON_COMPONENTS.CloseButton.labelProp).toBe('label');
    expect(BUTTON_COMPONENTS.Button.labelProp).toBeUndefined();
  });
});

describe('buttonImportTable', () => {
  it('resolves a plain export and nothing below it', () => {
    expect(buttonImportTable.resolve(['IconButton'])).toBe('IconButton');
    expect(buttonImportTable.resolve(['Button'])).toBe('Button');
    expect(buttonImportTable.resolve(['IconButton', 'Root'])).toBeUndefined();
    expect(buttonImportTable.resolve(['Blockquote'])).toBeUndefined();
    expect(buttonImportTable.resolve([])).toBeUndefined();
    expect(buttonImportTable.resolve(['constructor'])).toBeUndefined();
  });
});
