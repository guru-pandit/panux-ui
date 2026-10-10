import { useCallback, type Ref, type RefCallback } from 'react';
import { composeRefs } from '../Slot/composeRefs';

/**
 * Merges any number of refs (callback or object) into one callback ref — see
 * .claude/context/react-patterns.md §Compound Components / Slot pattern. The
 * merge itself is `composeRefs`, the one implementation shared with `Slot`,
 * which is cleanup-aware like React 19's own ref callbacks: a member callback
 * that returns a cleanup function has it run on detach. The refs array is
 * spread as the dependency list; its length is stable per call site (same refs
 * passed every render for a given usage) even though it isn't a static
 * literal, so the composed callback keeps its identity while the refs do.
 * Uses `useCallback` only, which React's server build also exports.
 */
export function useMergedRefs<T>(...refs: Array<Ref<T> | undefined>): RefCallback<T> {
  return useCallback(composeRefs<T>(...refs), refs);
}
