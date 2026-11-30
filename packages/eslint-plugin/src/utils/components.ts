import type { ImportTable } from './panuxImports';

/**
 * The button components `panux/icon-button-label` knows about, each with the
 * `@panux-ui/react` subpath it is also exported from and how it gets its
 * accessible name.
 *
 * `labelProp` is the prop the component requires and renders as its accessible
 * name (`IconButton`, `CloseButton`). It is undefined for a component that takes
 * its name from its children or from `aria-label` / `aria-labelledby`, like a
 * native button (`Button`).
 *
 * The table is hand-maintained, so `components.drift.test.ts` reads the
 * component sources and fails when a subpath disappears from the package or
 * when the prop stops being required in the types.
 */
export interface ButtonComponentEntry {
  subpath: string;
  labelProp: string | undefined;
}

export const BUTTON_COMPONENTS = {
  IconButton: { subpath: 'icon-button', labelProp: 'label' },
  CloseButton: { subpath: 'close-button', labelProp: 'label' },
  Button: { subpath: 'button', labelProp: undefined },
} as const satisfies Record<string, ButtonComponentEntry>;

export type ButtonComponentName = keyof typeof BUTTON_COMPONENTS;

export const BUTTON_COMPONENT_NAMES = Object.keys(BUTTON_COMPONENTS) as ButtonComponentName[];

/** The attributes that give a plain `Button` an accessible name, besides its children. */
export const BUTTON_NAME_ATTRIBUTES = ['aria-label', 'aria-labelledby'] as const;

export function isButtonComponentName(name: string): name is ButtonComponentName {
  return Object.prototype.hasOwnProperty.call(BUTTON_COMPONENTS, name);
}

/**
 * The plain (non-compound) exports as an import table: `IconButton` and the
 * namespace form `P.IconButton` resolve to the component name; a member path
 * below a component (`IconButton.Foo`) or any other export does not.
 */
export const buttonImportTable: ImportTable<ButtonComponentName> = {
  resolve(segments) {
    const [exported, ...extra] = segments;
    if (exported === undefined || extra.length > 0) return undefined;
    return isButtonComponentName(exported) ? exported : undefined;
  },
};

/**
 * The text controls `panux/control-name` knows about, each with the
 * `@panux-ui/react` subpath it is also exported from. Both render a native form
 * control that takes its accessible name from a surrounding `Field.Label`, an
 * `aria-label`, an `aria-labelledby` or a `title`.
 *
 * The table is hand-maintained, so `components.drift.test.ts` reads the barrel
 * and the package exports and fails when a control or its subpath disappears.
 */
export interface FormControlEntry {
  subpath: string;
}

export const FORM_CONTROLS = {
  Input: { subpath: 'input' },
  Textarea: { subpath: 'textarea' },
} as const satisfies Record<string, FormControlEntry>;

export type FormControlName = keyof typeof FORM_CONTROLS;

export const FORM_CONTROL_NAMES = Object.keys(FORM_CONTROLS) as FormControlName[];

/** The attributes that give a control inside a Field an accessible name of its own. */
export const CONTROL_NAME_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'title'] as const;

export function isFormControlName(name: string): name is FormControlName {
  return Object.prototype.hasOwnProperty.call(FORM_CONTROLS, name);
}
