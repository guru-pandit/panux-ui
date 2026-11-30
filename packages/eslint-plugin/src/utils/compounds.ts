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

/** Everything the Forms rules resolve a JSX name to: a part, or a text control. */
export type FormsId = FieldPartId | FieldsetPartId | FormControlName;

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

/** The element a Field or Fieldset part renders when `asChild` is off; undefined for a control. */
export function formsElementOf(id: FormsId): string | undefined {
  if (isFieldPartId(id)) return FIELD_PARTS[id.slice(FIELD_COMPOUND.length + 1) as FieldPartName];
  if (isFieldsetPartId(id)) {
    return FIELDSET_PARTS[id.slice(FIELDSET_COMPOUND.length + 1) as FieldsetPartName];
  }
  return undefined;
}

/**
 * The Forms exports as one import table, shared by `panux/control-name` and
 * `panux/field-parts`: `Field.Label` and the flat `FieldLabel`, the Fieldset
 * equivalents, and the plain `Input` and `Textarea` all resolve to their id;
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
    if (part !== undefined) return undefined;
    if (isFormControlName(exported)) return exported;
    const field = FIELD_PART_NAMES.find((name) => fieldFlatExportName(name) === exported);
    if (field) return `Field.${field}`;
    const fieldset = FIELDSET_PART_NAMES.find((name) => fieldsetFlatExportName(name) === exported);
    return fieldset ? `Fieldset.${fieldset}` : undefined;
  },
};
