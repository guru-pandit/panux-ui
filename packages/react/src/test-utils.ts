import { expect } from 'vitest';

/**
 * vanilla-extract recipe variant class names carry a hash suffix
 * (`panux-size-md-<hash>`) so that same-named variant keys in different
 * recipes/components never collide across the built stylesheet — see the
 * identifier fix in ../vanilla-extract-identifiers.ts and the CSS-scoping
 * guard test in ./scripts/verify-css-scoping.test.ts. Component tests assert against the stable
 * `panux-<axis>-<value>` prefix, not the trailing hash, which changes
 * whenever a recipe's source changes and is not itself meaningful.
 *
 * Not a directory under src/, so tsup's directory-driven entry map
 * (tsup.config.ts) never picks this up as a component subpath.
 */
export function expectClassPrefix(el: Element, prefix: string): void {
  const hasMatch = Array.from(el.classList).some(
    (className) => className === prefix || className.startsWith(`${prefix}-`),
  );
  expect(
    hasMatch,
    `expected element to have a class matching "${prefix}" or "${prefix}-<hash>" (got: "${el.className}")`,
  ).toBe(true);
}
