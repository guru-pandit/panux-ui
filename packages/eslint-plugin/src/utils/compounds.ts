import type { ImportTable } from './panuxImports';
import { isFormControlName, type FormControlName } from './components';

/**
 * The presentational compounds the rules know about: for each part, the
 * intrinsic element the component renders when `asChild` is off. This table is
 * hand-maintained, so `compounds.drift.test.ts` reads the component source and
 * fails when a part's `asChild ? Slot : '<tag>'` line stops matching it.
 */
export const BLOCKQUOTE_PARTS = {
  Root: 'figure',
  Content: 'blockquote',
  Caption: 'figcaption',
} as const;

export type BlockquotePartName = keyof typeof BLOCKQUOTE_PARTS;

/** The canonical id of a part, for example `Blockquote.Root`. */
export type PartId = `Blockquote.${BlockquotePartName}`;

export const COMPOUND_NAME = 'Blockquote';

export const PART_NAMES = Object.keys(BLOCKQUOTE_PARTS) as BlockquotePartName[];

export function isPartName(name: string): name is BlockquotePartName {
  return Object.prototype.hasOwnProperty.call(BLOCKQUOTE_PARTS, name);
}

/** The flat named export of a part, for example `BlockquoteRoot`. */
export function flatExportName(part: BlockquotePartName): string {
  return `${COMPOUND_NAME}${part}`;
}

export function partIdOf(part: BlockquotePartName): PartId {
  return `${COMPOUND_NAME}.${part}`;
}

export function partNameOf(id: PartId): BlockquotePartName {
  return id.slice(COMPOUND_NAME.length + 1) as BlockquotePartName;
}

/** The element a part renders when `asChild` is off. */
export function elementOf(id: PartId): string {
  return BLOCKQUOTE_PARTS[partNameOf(id)];
}

/**
 * The Blockquote compound as an import table: `Blockquote.Root` and the flat
 * `BlockquoteRoot` export both resolve to the part id; anything else (an
 * unknown part, a deeper member path, another export) does not.
 */
export const blockquoteImportTable: ImportTable<PartId> = {
  resolve(segments) {
    const [exported, part, ...extra] = segments;
    if (exported === undefined || extra.length > 0) return undefined;
    if (exported === COMPOUND_NAME) {
      return part !== undefined && isPartName(part) ? partIdOf(part) : undefined;
    }
    if (part !== undefined) return undefined;
    const flat = PART_NAMES.find((name) => flatExportName(name) === exported);
    return flat ? partIdOf(flat) : undefined;
  },
};

/**
 * The Field and Fieldset compounds: for each part, the intrinsic element it
 * renders when `asChild` is off. Hand-maintained, so `forms.drift.test.ts` reads
 * the headless sources in `packages/core/src/Field` (the
 * `asChild ? Slot : '<tag>'` lines) and the compound exports of
 * `@panux-ui/react`, and fails when they stop matching.
 */
export const FIELD_PARTS = {
  Root: 'div',
  Label: 'label',
  Description: 'div',
  Error: 'div',
} as const;

export const FIELDSET_PARTS = {
  Root: 'fieldset',
  Legend: 'legend',
  Description: 'div',
  Error: 'div',
} as const;

export const FIELD_COMPOUND = 'Field';
export const FIELDSET_COMPOUND = 'Fieldset';

export type FieldPartName = keyof typeof FIELD_PARTS;
export type FieldsetPartName = keyof typeof FIELDSET_PARTS;

/** The canonical id of a Field or Fieldset part, for example `Field.Label` or `Fieldset.Legend`. */
export type FieldPartId = `Field.${FieldPartName}`;
export type FieldsetPartId = `Fieldset.${FieldsetPartName}`;

/**
 * The toggle compounds (Checkbox, Radio, Switch): for each part, the intrinsic
 * element it renders when `asChild` is off. Hand-maintained, so
 * `forms.drift.test.ts` reads the headless sources in `packages/core/src` and the
 * compound exports of `@panux-ui/react`, and fails when they stop matching. The
 * Input part is native `input` and lives once, in the shared `toggleInput.tsx`, so
 * the drift test reads its tag there and checks its export by name.
 */
export const TOGGLE_PARTS = {
  Checkbox: {
    Root: 'span',
    Input: 'input',
    Control: 'span',
    Indicator: 'span',
    Label: 'label',
    Group: 'div',
  },
  Radio: {
    Group: 'div',
    Item: 'span',
    Input: 'input',
    Control: 'span',
    Indicator: 'span',
    Label: 'label',
  },
  Switch: {
    Root: 'span',
    Input: 'input',
    Control: 'span',
    Thumb: 'span',
    Label: 'label',
  },
} as const;

export type ToggleCompound = keyof typeof TOGGLE_PARTS;

export const TOGGLE_COMPOUNDS = Object.keys(TOGGLE_PARTS) as ToggleCompound[];

/** The canonical id of a toggle part, for example `Checkbox.Label` or `Radio.Item`. */
export type ToggleId =
  | `Checkbox.${keyof (typeof TOGGLE_PARTS)['Checkbox']}`
  | `Radio.${keyof (typeof TOGGLE_PARTS)['Radio']}`
  | `Switch.${keyof (typeof TOGGLE_PARTS)['Switch']}`;

/** Everything the Forms rules resolve a JSX name to: a part, or a text control. */
export type FormsId = FieldPartId | FieldsetPartId | FormControlName | ToggleId;

/** The part that holds one toggle's state and its parts: `Checkbox.Root`, `Radio.Item`, `Switch.Root`. */
export const TOGGLE_ROOT = {
  Checkbox: 'Checkbox.Root',
  Radio: 'Radio.Item',
  Switch: 'Switch.Root',
} as const satisfies Record<ToggleCompound, ToggleId>;

/** The set that owns a group of toggles, where the compound has one: `Checkbox.Group`, `Radio.Group`. */
export const TOGGLE_GROUP = {
  Checkbox: 'Checkbox.Group',
  Radio: 'Radio.Group',
} as const satisfies Partial<Record<ToggleCompound, ToggleId>>;

export type ToggleRootId = (typeof TOGGLE_ROOT)[ToggleCompound];
export type ToggleGroupId = (typeof TOGGLE_GROUP)[keyof typeof TOGGLE_GROUP];

const TOGGLE_ROOT_IDS: readonly string[] = Object.values(TOGGLE_ROOT);
const TOGGLE_GROUP_IDS: readonly string[] = Object.values(TOGGLE_GROUP);

export function isToggleId(id: FormsId): id is ToggleId {
  return id.startsWith('Checkbox.') || id.startsWith('Radio.') || id.startsWith('Switch.');
}

/** `Checkbox.Root`, `Radio.Item` or `Switch.Root`: the part one toggle's other parts live in. */
export function isToggleRootId(id: FormsId): id is ToggleRootId {
  return TOGGLE_ROOT_IDS.includes(id);
}

/** `Checkbox.Group` or `Radio.Group`. */
export function isToggleGroupId(id: FormsId): id is ToggleGroupId {
  return TOGGLE_GROUP_IDS.includes(id);
}

export function toggleCompoundOf(id: ToggleId): ToggleCompound {
  return id.slice(0, id.indexOf('.')) as ToggleCompound;
}

export function togglePartOf(id: ToggleId): string {
  return id.slice(id.indexOf('.') + 1);
}

/** `Checkbox.Label`, `Radio.Label` or `Switch.Label`. */
export function isToggleLabelId(id: FormsId): id is ToggleId {
  return isToggleId(id) && togglePartOf(id) === 'Label';
}

export function isToggleInputId(id: FormsId): id is ToggleId {
  return isToggleId(id) && togglePartOf(id) === 'Input';
}

/** The element a toggle part renders when `asChild` is off. */
export function toggleElementOf(id: ToggleId): string {
  const parts: Record<string, string> = TOGGLE_PARTS[toggleCompoundOf(id)];
  return parts[togglePartOf(id)] ?? '';
}

/** The flat named export of a toggle part: `CheckboxLabel`, `RadioItem`, `SwitchThumb`. */
export function toggleFlatExportName(id: ToggleId): string {
  return id.replace('.', '');
}

function isToggleCompound(name: string): name is ToggleCompound {
  return Object.prototype.hasOwnProperty.call(TOGGLE_PARTS, name);
}

function isToggleIdString(name: string): name is ToggleId {
  const [compound, part] = name.split('.');
  if (compound === undefined || part === undefined) return false;
  if (!Object.prototype.hasOwnProperty.call(TOGGLE_PARTS, compound)) return false;
  return Object.prototype.hasOwnProperty.call(TOGGLE_PARTS[compound as ToggleCompound], part);
}

/** Every toggle part id, in table order. */
export const TOGGLE_IDS: ToggleId[] = TOGGLE_COMPOUNDS.flatMap((compound) =>
  Object.keys(TOGGLE_PARTS[compound]).map((part) => `${compound}.${part}`),
).filter(isToggleIdString);

export const FIELD_PART_NAMES = Object.keys(FIELD_PARTS) as FieldPartName[];
export const FIELDSET_PART_NAMES = Object.keys(FIELDSET_PARTS) as FieldsetPartName[];

/** The flat named export of a part, for example `FieldLabel` or `FieldsetLegend`. */
export function fieldFlatExportName(part: FieldPartName): string {
  return `${FIELD_COMPOUND}${part}`;
}

export function fieldsetFlatExportName(part: FieldsetPartName): string {
  return `${FIELDSET_COMPOUND}${part}`;
}

function isFieldPartName(name: string): name is FieldPartName {
  return Object.prototype.hasOwnProperty.call(FIELD_PARTS, name);
}

function isFieldsetPartName(name: string): name is FieldsetPartName {
  return Object.prototype.hasOwnProperty.call(FIELDSET_PARTS, name);
}

/** True for a Field part id (`Field.Label`), false for a Fieldset part or a control. */
export function isFieldPartId(id: FormsId): id is FieldPartId {
  return id.startsWith(`${FIELD_COMPOUND}.`);
}

export function isFieldsetPartId(id: FormsId): id is FieldsetPartId {
  return id.startsWith(`${FIELDSET_COMPOUND}.`);
}

/** The element a Field, Fieldset or toggle part renders when `asChild` is off; undefined for a text control. */
export function formsElementOf(id: FormsId): string | undefined {
  if (isFieldPartId(id)) return FIELD_PARTS[id.slice(FIELD_COMPOUND.length + 1) as FieldPartName];
  if (isFieldsetPartId(id)) {
    return FIELDSET_PARTS[id.slice(FIELDSET_COMPOUND.length + 1) as FieldsetPartName];
  }
  if (isToggleId(id)) return toggleElementOf(id);
  return undefined;
}

/**
 * The Forms exports as one import table, shared by `panux/control-name` and
 * `panux/field-parts`: `Field.Label` and the flat `FieldLabel`, the Fieldset and
 * toggle equivalents (`Checkbox.Label` and `CheckboxLabel`), and the plain
 * `Input` and `Textarea` all resolve to their id;
 * anything else (an unknown part, a deeper member path, another export) does not.
 */
export const formsImportTable: ImportTable<FormsId> = {
  resolve(segments) {
    const [exported, part, ...extra] = segments;
    if (exported === undefined || extra.length > 0) return undefined;
    if (exported === FIELD_COMPOUND) {
      return part !== undefined && isFieldPartName(part) ? `Field.${part}` : undefined;
    }
    if (exported === FIELDSET_COMPOUND) {
      return part !== undefined && isFieldsetPartName(part) ? `Fieldset.${part}` : undefined;
    }
    if (isToggleCompound(exported)) {
      const id = part === undefined ? undefined : `${exported}.${part}`;
      return id !== undefined && isToggleIdString(id) ? id : undefined;
    }
    if (part !== undefined) return undefined;
    if (isFormControlName(exported)) return exported;
    const field = FIELD_PART_NAMES.find((name) => fieldFlatExportName(name) === exported);
    if (field) return `Field.${field}`;
    const fieldset = FIELDSET_PART_NAMES.find((name) => fieldsetFlatExportName(name) === exported);
    if (fieldset) return `Fieldset.${fieldset}`;
    return TOGGLE_IDS.find((id) => toggleFlatExportName(id) === exported);
  },
};
