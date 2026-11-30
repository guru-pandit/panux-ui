/**
 * The value of one style axis as it goes into the internal `data-panux-control` hook: the
 * value when it is a KNOWN key of the recipe's axis, otherwise the axis default. The hook is
 * a space-separated token list a Field reads with `~=`, so a value taken from a prop as it is
 * (`size="md lg"`, a JS caller or a loose type) would inject extra tokens; going through the
 * recipe's own keys means only a token the recipe defines can ever appear.
 */
export function knownAxisValue(keys: object, value: string | undefined, fallback: string): string {
  return value !== undefined && Object.prototype.hasOwnProperty.call(keys, value) ? value : fallback;
}
