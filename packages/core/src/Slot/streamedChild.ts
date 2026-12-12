import { use, type ReactNode } from 'react';

/**
 * An element that a Server Component streamed to a client component and that
 * has not arrived yet: React's Flight client hands it over as a lazy node
 * whose `_payload` is a thenable for the element, so `isValidElement` is false
 * until the payload resolves. It happens on a client navigation, where the
 * response streams in chunks, and not on a hard load, where the whole payload
 * is already parsed when the page hydrates.
 */
export function isStreamedElement(node: unknown): node is { _payload: PromiseLike<ReactNode> } {
  const lazy = node as { $$typeof?: unknown; _payload?: { then?: unknown } } | null | undefined;
  return lazy?.$$typeof === Symbol.for('react.lazy') && typeof lazy._payload?.then === 'function';
}

/**
 * Returns the child itself, or, for a child that is still streaming in, the
 * element it resolves to (the caller suspends until it arrives, so it needs a
 * `Suspense` boundary above it). A component that looks inside its `asChild`
 * child (`isValidElement`, `cloneElement`, `Children.only`) calls this first:
 * without it a streamed child reads as "not an element", and the component
 * wraps it in a Fragment, which then receives the radiogroup role and the ref
 * (a ref that is not an element). `use` is the one call that React allows to be
 * conditional, so no hook-order rule is involved.
 */
export function resolveStreamedChild(children: ReactNode): ReactNode {
  return isStreamedElement(children) ? use(children._payload) : children;
}
