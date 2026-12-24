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

/**
 * The submit button of a Form. It is a Button that is always `type="submit"` and
 * passes no `pendingLabel`, `successLabel` or `errorLabel` to Button (the Form
 * announces them), so, like a plain `Button`, its accessible name is its text,
 * an `aria-label`, an `aria-labelledby` or a `title`. It is reached as
 * `Form.Submit` or as the flat export `FormSubmit`, both from the `form` subpath.
 * `components.drift.test.ts` checks the source and the package export.
 */
export const FORM_SUBMIT = {
  id: 'Form.Submit',
  compound: 'Form',
  part: 'Submit',
  flatExport: 'FormSubmit',
  subpath: 'form',
} as const;

export type FormSubmitId = typeof FORM_SUBMIT.id;

/**
 * One segment of a Segmented Control. It is not a button: it is a span holding a native radio, which
 * takes its accessible name from its text children or from an `aria-label` or `aria-labelledby`
 * (the attribute lands on the radio). A segment that holds only an icon needs one of them. Reached
 * as `SegmentedControl.Item` or the flat export `SegmentedControlItem`, both from the
 * `segmented-control` subpath. `components.drift.test.ts` checks the source and the package export.
 */
export const SEGMENTED_CONTROL_ITEM = {
  id: 'SegmentedControl.Item',
  compound: 'SegmentedControl',
  part: 'Item',
  flatExport: 'SegmentedControlItem',
  subpath: 'segmented-control',
} as const;

export type SegmentedControlItemId = typeof SEGMENTED_CONTROL_ITEM.id;

/**
 * The close button of an Alert. It is a plain button (not built on `CloseButton`) that draws only the X
 * glyph, so, like `IconButton` and `CloseButton`, its accessible name is the required `label` prop
 * (`aria-label` is omitted from its types). Reached as `Alert.CloseButton` or the flat export
 * `AlertCloseButton`, both from the `alert` subpath. `components.drift.test.ts` checks the source,
 * the package export and that `label` stays required.
 */
export const ALERT_CLOSE_BUTTON = {
  id: 'Alert.CloseButton',
  compound: 'Alert',
  part: 'CloseButton',
  flatExport: 'AlertCloseButton',
  subpath: 'alert',
  labelProp: 'label',
} as const;

export type AlertCloseButtonId = typeof ALERT_CLOSE_BUTTON.id;

/** What `panux/icon-button-label` resolves a JSX name to: a button component, the Form submit, a segmented-control item or the Alert close button. */
export type IconButtonTargetId =
  ButtonComponentName | FormSubmitId | SegmentedControlItemId | AlertCloseButtonId;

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
 * The table of `panux/icon-button-label`: the plain button components of
 * `buttonImportTable` plus `Form.Submit` and `FormSubmit`, `SegmentedControl.Item` and
 * `SegmentedControlItem`, and `Alert.CloseButton` and `AlertCloseButton`. Any other member path
 * (`Form.Root`, `Form.Submit.Foo`, `SegmentedControl.Root`, `Alert.Title`) or export does not resolve.
 */
export const iconButtonImportTable: ImportTable<IconButtonTargetId> = {
  resolve(segments) {
    const [exported, part, ...extra] = segments;
    if (exported === FORM_SUBMIT.compound) {
      return part === FORM_SUBMIT.part && extra.length === 0 ? FORM_SUBMIT.id : undefined;
    }
    if (exported === SEGMENTED_CONTROL_ITEM.compound) {
      return part === SEGMENTED_CONTROL_ITEM.part && extra.length === 0
        ? SEGMENTED_CONTROL_ITEM.id
        : undefined;
    }
    if (exported === SEGMENTED_CONTROL_ITEM.flatExport) {
      return part === undefined ? SEGMENTED_CONTROL_ITEM.id : undefined;
    }
    if (exported === FORM_SUBMIT.flatExport) {
      return part === undefined ? FORM_SUBMIT.id : undefined;
    }
    if (exported === ALERT_CLOSE_BUTTON.compound) {
      return part === ALERT_CLOSE_BUTTON.part && extra.length === 0
        ? ALERT_CLOSE_BUTTON.id
        : undefined;
    }
    if (exported === ALERT_CLOSE_BUTTON.flatExport) {
      return part === undefined ? ALERT_CLOSE_BUTTON.id : undefined;
    }
    return buttonImportTable.resolve(segments);
  },
};

/**
 * The react `Icon` (`@panux-ui/react/icon`): an svg frame that is decorative unless it has a `label`,
 * so `panux/icon-button-label` judges it like a plain svg inside a button. It is reached as `Icon` or
 * the namespace form `P.Icon`; a member path below it or any other export does not resolve.
 * `components.drift.test.ts` checks the package export.
 */
export const ICON = { id: 'Icon', subpath: 'icon' } as const;

export const iconImportTable: ImportTable<typeof ICON.id> = {
  resolve(segments) {
    const [exported, ...extra] = segments;
    return exported === ICON.id && extra.length === 0 ? ICON.id : undefined;
  },
};

/**
 * The single-part controls `panux/control-name` knows about (the text controls and the native
 * select), each with the
 * `@panux-ui/react` subpath it is also exported from. Each renders a native form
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
  NativeSelect: { subpath: 'native-select' },
} as const satisfies Record<string, FormControlEntry>;

export type FormControlName = keyof typeof FORM_CONTROLS;

export const FORM_CONTROL_NAMES = Object.keys(FORM_CONTROLS) as FormControlName[];

/** The attributes that give a control inside a Field an accessible name of its own. */
export const CONTROL_NAME_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'title'] as const;

export function isFormControlName(name: string): name is FormControlName {
  return Object.prototype.hasOwnProperty.call(FORM_CONTROLS, name);
}
