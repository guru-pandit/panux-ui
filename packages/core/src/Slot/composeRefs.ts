import type { Ref, RefCallback } from 'react';

/**
 * Composes any number of refs (callback or object, `undefined`/`null` ignored)
 * into one callback ref. A plain function with no hooks, so `Slot` can call it
 * while rendering, with no hook call to order. (React's server build does export
 * `useCallback` and `useMemo` but not `useRef`; `Slot` stays hook-free because a
 * hook after its early return would be conditional, and because a Server
 * Component must not receive a function `ref`.) Internal to
 * `@panux-ui/core`: the public hook is `useMergedRefs`, which memoises the
 * result of this function.
 *
 * Cleanup-aware like React 19's own ref callbacks: when React attaches the
 * composed ref it calls every member with the node; if at least one callback
 * returns a cleanup function the composed ref returns one too, and React then
 * calls only that cleanup on detach (never the composed ref with null). The
 * cleanup runs each member's own cleanup and resets the members that returned
 * none (a callback that returned nothing is called with null; an object ref is
 * set to null). If no member returns a cleanup, the composed ref returns
 * nothing and React calls it with null on detach, which forwards null to every
 * member.
 */
export function composeRefs<T>(...refs: Array<Ref<T> | undefined | null>): RefCallback<T> {
  return (node) => {
    // Detach with no cleanup registered: forward null to every member.
    const detachers: Array<() => void> = [];
    let anyCleanup = false;

    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === 'function') {
        const result = ref(node);
        if (node === null) continue;
        if (typeof result === 'function') {
          anyCleanup = true;
          detachers.push(result);
        } else {
          detachers.push(() => {
            ref(null);
          });
        }
      } else {
        (ref as { current: T | null }).current = node;
        if (node === null) continue;
        detachers.push(() => {
          (ref as { current: T | null }).current = null;
        });
      }
    }

    if (!anyCleanup) return undefined;
    return () => {
      for (const detach of detachers) detach();
    };
  };
}
