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
