import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';

/**
 * Visits ONE level of children, looking through ONE Fragment, and hands every valid element that is not
 * that Fragment to `visit`; what `visit` returns replaces the element (return it unchanged to leave it).
 * Anything that is not an element (text, numbers, null) is returned untouched, and an element nested
 * deeper (inside a wrapper element or a second Fragment) is never visited. It is how a presentational
 * Root wires a known part (Alert.Icon, Progress.Label) without a context, so the Root stays server-safe.
 * The Fragment itself is cloned with its wired children, so keys and the DOM output are unchanged.
 */
export function wireChildren(
  children: ReactNode,
  visit: (element: ReactElement) => ReactNode,
  lookThroughFragment = true,
): ReactNode {
  return Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    if (child.type === Fragment && lookThroughFragment) {
      const element = child as ReactElement<{ children?: ReactNode }>;
      return cloneElement(element, undefined, wireChildren(element.props.children, visit, false));
    }
    return visit(child);
  });
}
