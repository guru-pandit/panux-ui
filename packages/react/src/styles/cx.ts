/**
 * Joins class-name parts with a single space, dropping falsy parts
 * (`undefined`, `null`, `false` and the empty string). Deliberately dumb: no
 * deduplication, trimming or merging, so the output is byte-identical to the
 * `className ? `${recipeClassName} ${className}` : recipeClassName` expression
 * it replaces for every input. Internal-only; never exported from a public
 * entry point.
 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
