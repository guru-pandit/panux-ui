import {
  cloneElement,
  forwardRef,
  isValidElement,
  use,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { warnOnce } from '../warn/warn';
import { composeRefs } from './composeRefs';
import { mergeProps } from './mergeProps';

export interface SlotProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
}

/**
 * An element that a Server Component streamed to a client component and that
 * has not arrived yet: React's Flight client hands it over as a lazy node
 * whose `_payload` is a thenable for the element, so `isValidElement` is false
 * until the payload resolves. It happens on a client navigation, where the
 * response streams in chunks, and not on a hard load, where the whole payload
 * is already parsed when the page hydrates.
 */
function isStreamedElement(node: unknown): node is { _payload: PromiseLike<ReactNode> } {
  const lazy = node as { $$typeof?: unknown; _payload?: { then?: unknown } } | null | undefined;
  return lazy?.$$typeof === Symbol.for('react.lazy') && typeof lazy._payload?.then === 'function';
}

/**
 * The shared primitive behind every component's `asChild` prop — merges
 * Slot's resolved props/ref onto its single child element instead of
 * rendering its own DOM node. See .claude/context/react-patterns.md §asChild
 * — the Radix Slot pattern is not reimplemented ad hoc per component. The
 * props merge rule, including how a child prop that is undefined or null is
 * treated as unset, is documented on mergeProps.
 *
 * Slot calls no hooks, deliberately: it is imported by components that render
 * inside Server Components, where React's server build exports no `useState`,
 * `useEffect` or `useRef`, and a hook placed after the early return for a
 * non-element child would be a conditional hook call (a Rules of Hooks
 * violation, though React 19.2 tolerates the flip at runtime). The one call it
 * makes that looks like a hook is `use`, which React allows to be conditional
 * and which only runs for a child that is still streaming in from a Server
 * Component (it suspends until the element arrives, then Slot merges onto it).
 * For the same Server Component reason
 * it attaches no ref at all when neither a forwarded ref nor the child's own
 * ref exists (Next's Flight renderer throws for any non-null `ref` on an
 * element rendered on the server). With exactly one of the two refs set, that
 * ref is passed through unchanged, so its identity stays stable. With both set
 * they are composed into one callback ref, which has a new identity every
 * render, so a callback ref sees null then the node on each commit.
 */
export const Slot = forwardRef<HTMLElement, SlotProps>(function Slot({ children: given, ...slotProps }, ref) {
  const children = isStreamedElement(given) ? use(given._payload) : given;
  if (!isValidElement(children)) {
    if (process.env.NODE_ENV !== 'production' && children != null) {
      warnOnce(
        'Slot:invalid-child',
        'Slot expected a single valid React element child (the asChild target) — extra props were not applied.',
      );
    }
    return null;
  }

  const child = children as ReactElement<Record<string, unknown> & { ref?: Ref<HTMLElement> }>;
  // React 19 exposes ref via props, not a separate element field — see
  // https://react.dev (element.props.ref is the supported access path).
  const childRef = child.props.ref;
  // `undefined` makes React 19's cloneElement keep the child's own ref.
  const mergedRef = ref && childRef ? composeRefs<HTMLElement>(ref, childRef) : (ref ?? childRef ?? undefined);

  return cloneElement(child, {
    ...mergeProps(slotProps as Record<string, unknown>, child.props ?? {}),
    ref: mergedRef,
  });
});
