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
