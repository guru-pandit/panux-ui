import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import { findAttribute, hasSpread } from './attributes';
import type { FormsId, NamedPartRootId } from './compounds';
import { walkRendered, type FormsResolver } from './fieldTree';
import { intrinsicTag } from './jsx';
import { hasHiddenChildren } from './toggleTree';

/** The part of each value-control Root (and of `Select.Root`) that is the focusable control: the `Input`, the `Thumb` or the `Trigger`. */
export const VALUE_CONTROL_PART = {
  'NumberInput.Root': 'NumberInput.Input',
  'Slider.Root': 'Slider.Thumb',
  'Select.Root': 'Select.Trigger',
} as const satisfies Record<NamedPartRootId, FormsId>;

export interface ValueControlPartInfo {
  element: TSESTree.JSXElement;
  /** True when the part is certainly rendered whenever the Root is. */
  certain: boolean;
}

/** What one `NumberInput.Root` or `Slider.Root` provably holds. */
export interface ValueControlContent {
  /** The `NumberInput.Input` or `Slider.Thumb` elements of this Root (a nested Root's are not read). */
  parts: ValueControlPartInfo[];
  /**
   * True when something in the Root may render a part the rule cannot see: a component
   * the rules do not know, a child expression such as `{children}` or a call, a spread
   * child, or a spread, `children` or `dangerouslySetInnerHTML` attribute on the Root.
   */
  opaque: boolean;
}

/**
 * Collects the control part (`NumberInput.Input`, `Slider.Thumb`) of one Root. The other
 * parts of the same compound (a `Slider.Track` around a `Slider.Range`, the steppers) are
 * read through; a nested Root of the same compound and a `Field.Root` or `Fieldset.Root`
 * belong to something else and are not read.
 */
export function collectValueControlContent(
  root: TSESTree.JSXElement,
  rootId: NamedPartRootId,
  resolve: FormsResolver,
): ValueControlContent {
  const partId = VALUE_CONTROL_PART[rootId];
  const compound = rootId.slice(0, rootId.indexOf('.'));
  const content: ValueControlContent = { parts: [], opaque: hasHiddenChildren(root) };
  const opaque = walkRendered(root, (element, certain) => {
    const id = resolve(element);
    if (id === partId) {
      content.parts.push({ element, certain });
      return 'stop';
    }
    if (id === rootId || id === 'Field.Root' || id === 'Fieldset.Root') return 'stop';
    if (id !== undefined && id.startsWith(`${compound}.`)) return 'descend';
    if (id !== undefined) return 'uncertain';
    if (intrinsicTag(element) !== undefined) return 'descend';
    return 'opaque';
  });
  content.opaque ||= opaque;
  return content;
}

/**
 * True when a `value` or `defaultValue` attribute is a literal array that does not hold
 * exactly one element: the Slider is (or is meant to be) a range, whose thumb count is a
 * runtime matter. Anything that is not an array literal says nothing.
 */
export function hasNonSingleLiteralValue(root: TSESTree.JSXElement): boolean {
  if (hasSpread(root)) return false;
  return ['value', 'defaultValue'].some((name) => {
    const attribute = findAttribute(root, name);
    const value = attribute?.value;
    if (value?.type !== AST_NODE_TYPES.JSXExpressionContainer) return false;
    const expression = value.expression;
    return (
      expression.type === AST_NODE_TYPES.ArrayExpression &&
      (expression.elements.length !== 1 ||
        expression.elements.some((e) => e?.type === AST_NODE_TYPES.SpreadElement))
    );
  });
}

/** What one `Select.Root` provably holds. */
export interface SelectContent {
  /** The Select parts found inside this Root (a nested `Select.Root`'s are not read). */
  parts: Set<FormsId>;
  /**
   * True when something in the Root may render a part the rule cannot see: a component the rules
   * do not know, a child expression such as `{children}` or a call, a spread child, or a spread,
   * `children` or `dangerouslySetInnerHTML` attribute on the Root.
   */
  opaque: boolean;
}

/**
 * Collects which Select parts one `Select.Root` holds. Presence is what matters, so a part in a
 * conditional or a `.map` counts. The Select parts and the intrinsic elements are read through; a
 * nested `Select.Root`, a `Field.Root` or a `Fieldset.Root` belong to something else and are not read.
 */
export function collectSelectContent(
  root: TSESTree.JSXElement,
  resolve: FormsResolver,
): SelectContent {
  const content: SelectContent = { parts: new Set(), opaque: hasHiddenChildren(root) };
  const opaque = walkRendered(root, (element) => {
    const id = resolve(element);
    if (id === 'Select.Root' || id === 'Field.Root' || id === 'Fieldset.Root') return 'stop';
    if (id !== undefined && id.startsWith('Select.')) {
      content.parts.add(id);
      return 'descend';
    }
    if (id !== undefined) return 'uncertain';
    if (intrinsicTag(element) !== undefined) return 'descend';
    return 'opaque';
  });
  content.opaque ||= opaque;
  return content;
}
