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

/**
 * The NumberInput and Slider compounds: for each part, the intrinsic element it renders when
 * `asChild` is off. Hand-maintained, so `forms.drift.test.ts` reads the headless sources
 * (`packages/core/src/NumberInput` and `Slider`) and the compound exports of `@panux-ui/react`,
 * and fails when they stop matching. `Slider.Thumb` renders a `div` that holds a hidden range
 * input (so its `asChild` child must be able to hold children).
 */
export const NUMBER_INPUT_PARTS = {
  Root: 'div',
  Input: 'input',
  Increment: 'button',
  Decrement: 'button',
} as const;

export const SLIDER_PARTS = {
  Root: 'div',
  Track: 'div',
  Range: 'div',
  Thumb: 'div',
} as const;

export const NUMBER_INPUT_COMPOUND = 'NumberInput';
export const SLIDER_COMPOUND = 'Slider';

export type NumberInputPartName = keyof typeof NUMBER_INPUT_PARTS;
export type SliderPartName = keyof typeof SLIDER_PARTS;
export type NumberInputPartId = `NumberInput.${NumberInputPartName}`;
export type SliderPartId = `Slider.${SliderPartName}`;

export const NUMBER_INPUT_PART_NAMES = Object.keys(NUMBER_INPUT_PARTS) as NumberInputPartName[];
export const SLIDER_PART_NAMES = Object.keys(SLIDER_PARTS) as SliderPartName[];

/** The flat named export of a part: `NumberInputInput`, `SliderThumb`. */
export function numberInputFlatExportName(part: NumberInputPartName): string {
  return `${NUMBER_INPUT_COMPOUND}${part}`;
}

export function sliderFlatExportName(part: SliderPartName): string {
  return `${SLIDER_COMPOUND}${part}`;
}

/**
 * The Select compound: for each part, the intrinsic element it renders when `asChild` is off.
 * `Root` renders NO element (it is context plus the hidden native select), so it has none (`null`).
 * Hand-maintained, so `forms.drift.test.ts` reads the headless source
 * (`packages/core/src/Select/Select.tsx`) and the compound export of `@panux-ui/react`, and
 * fails when they stop matching.
 */
export const SELECT_PARTS = {
  Root: null,
  Trigger: 'button',
  Value: 'span',
  Icon: 'span',
  Content: 'div',
  Viewport: 'div',
  Item: 'div',
  ItemText: 'span',
  ItemIndicator: 'span',
  Group: 'div',
  Label: 'div',
  Separator: 'div',
} as const;

/**
 * The Segmented Control compound. The sliding indicator is internal and not a part. Hand-maintained
 * and checked by `forms.drift.test.ts` like the others.
 */
export const SEGMENTED_CONTROL_PARTS = {
  Root: 'div',
  Item: 'span',
} as const;

export const SELECT_COMPOUND = 'Select';
export const SEGMENTED_CONTROL_COMPOUND = 'SegmentedControl';

export type SelectPartName = keyof typeof SELECT_PARTS;
export type SegmentedControlPartName = keyof typeof SEGMENTED_CONTROL_PARTS;
export type SelectPartId = `Select.${SelectPartName}`;
export type SegmentedControlPartId = `SegmentedControl.${SegmentedControlPartName}`;

export const SELECT_PART_NAMES = Object.keys(SELECT_PARTS) as SelectPartName[];
export const SEGMENTED_CONTROL_PART_NAMES = Object.keys(
  SEGMENTED_CONTROL_PARTS,
) as SegmentedControlPartName[];

/** The flat named export of a part: `SelectTrigger`, `SegmentedControlItem`. */
export function selectFlatExportName(part: SelectPartName): string {
  return `${SELECT_COMPOUND}${part}`;
}

export function segmentedControlFlatExportName(part: SegmentedControlPartName): string {
  return `${SEGMENTED_CONTROL_COMPOUND}${part}`;
}

/** Everything the Forms rules resolve a JSX name to: a part, or a single-part control. */
export type FormsId =
  | FieldPartId
  | FieldsetPartId
  | FormControlName
  | ToggleId
  | NumberInputPartId
  | SliderPartId
  | SelectPartId
  | SegmentedControlPartId;

/** The Roots of the two compounds whose control is a part inside them: `NumberInput.Root`, `Slider.Root`. */
export type ValueControlRootId = 'NumberInput.Root' | 'Slider.Root';

export function isValueControlRootId(id: FormsId): id is ValueControlRootId {
  return id === 'NumberInput.Root' || id === 'Slider.Root';
}

/**
 * Every Root whose accessible name comes from one control part inside it: the value controls and
 * `Select.Root` (its `Select.Trigger` is the control the Field label follows; the Root renders no
 * element of its own).
 */
export type NamedPartRootId = ValueControlRootId | 'Select.Root';

export function isNamedPartRootId(id: FormsId): id is NamedPartRootId {
  return isValueControlRootId(id) || id === 'Select.Root';
}

export function isSelectPartId(id: FormsId): id is SelectPartId {
  return id.startsWith(`${SELECT_COMPOUND}.`);
}

export function isSegmentedControlPartId(id: FormsId): id is SegmentedControlPartId {
  return id.startsWith(`${SEGMENTED_CONTROL_COMPOUND}.`);
}

export function isNumberInputPartId(id: FormsId): id is NumberInputPartId {
  return id.startsWith(`${NUMBER_INPUT_COMPOUND}.`);
}

export function isSliderPartId(id: FormsId): id is SliderPartId {
  return id.startsWith(`${SLIDER_COMPOUND}.`);
}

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

function isNumberInputPartName(name: string): name is NumberInputPartName {
  return Object.prototype.hasOwnProperty.call(NUMBER_INPUT_PARTS, name);
}

function isSliderPartName(name: string): name is SliderPartName {
  return Object.prototype.hasOwnProperty.call(SLIDER_PARTS, name);
}

function isSelectPartName(name: string): name is SelectPartName {
  return Object.prototype.hasOwnProperty.call(SELECT_PARTS, name);
}

function isSegmentedControlPartName(name: string): name is SegmentedControlPartName {
  return Object.prototype.hasOwnProperty.call(SEGMENTED_CONTROL_PARTS, name);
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
  if (isNumberInputPartId(id)) {
    return NUMBER_INPUT_PARTS[id.slice(NUMBER_INPUT_COMPOUND.length + 1) as NumberInputPartName];
  }
  if (isSliderPartId(id))
    return SLIDER_PARTS[id.slice(SLIDER_COMPOUND.length + 1) as SliderPartName];
  // `Select.Root` renders no element, so its entry is null and the answer is undefined.
  if (isSelectPartId(id)) {
    return SELECT_PARTS[id.slice(SELECT_COMPOUND.length + 1) as SelectPartName] ?? undefined;
  }
  if (isSegmentedControlPartId(id)) {
    return SEGMENTED_CONTROL_PARTS[
      id.slice(SEGMENTED_CONTROL_COMPOUND.length + 1) as SegmentedControlPartName
    ];
  }
  return undefined;
}

/**
 * The Forms exports as one import table, shared by `panux/control-name` and
 * `panux/field-parts`: `Field.Label` and the flat `FieldLabel`, the Fieldset and
 * toggle equivalents (`Checkbox.Label` and `CheckboxLabel`), and the plain
 * `Input`, `Textarea` and `NativeSelect`, and the NumberInput and Slider compounds
 * (`NumberInput.Input` and `NumberInputInput`, `Slider.Thumb` and `SliderThumb`) and the Select and
 * SegmentedControl compounds (`Select.Trigger` and `SelectTrigger`, `SegmentedControl.Item` and
 * `SegmentedControlItem`) all resolve to their id;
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
    if (exported === NUMBER_INPUT_COMPOUND) {
      return part !== undefined && isNumberInputPartName(part) ? `NumberInput.${part}` : undefined;
    }
    if (exported === SLIDER_COMPOUND) {
      return part !== undefined && isSliderPartName(part) ? `Slider.${part}` : undefined;
    }
    if (exported === SELECT_COMPOUND) {
      return part !== undefined && isSelectPartName(part) ? `Select.${part}` : undefined;
    }
    if (exported === SEGMENTED_CONTROL_COMPOUND) {
      return part !== undefined && isSegmentedControlPartName(part)
        ? `SegmentedControl.${part}`
        : undefined;
    }
    if (part !== undefined) return undefined;
    if (isFormControlName(exported)) return exported;
    const select = SELECT_PART_NAMES.find((name) => selectFlatExportName(name) === exported);
    if (select) return `Select.${select}`;
    const segmented = SEGMENTED_CONTROL_PART_NAMES.find(
      (name) => segmentedControlFlatExportName(name) === exported,
    );
    if (segmented) return `SegmentedControl.${segmented}`;
    const numberInput = NUMBER_INPUT_PART_NAMES.find(
      (name) => numberInputFlatExportName(name) === exported,
    );
    if (numberInput) return `NumberInput.${numberInput}`;
    const slider = SLIDER_PART_NAMES.find((name) => sliderFlatExportName(name) === exported);
    if (slider) return `Slider.${slider}`;
    const field = FIELD_PART_NAMES.find((name) => fieldFlatExportName(name) === exported);
    if (field) return `Field.${field}`;
    const fieldset = FIELDSET_PART_NAMES.find((name) => fieldsetFlatExportName(name) === exported);
    if (fieldset) return `Fieldset.${fieldset}`;
    return TOGGLE_IDS.find((id) => toggleFlatExportName(id) === exported);
  },
};
