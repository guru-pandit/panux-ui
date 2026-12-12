import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import {
  asChildValue,
  findAttribute,
  hasSpread,
  staticStringOfExpression,
  staticStringValue,
} from './attributes';
import { CONTROL_NAME_ATTRIBUTES, isFormControlName, type FormControlName } from './components';
import type { FormsId, NamedPartRootId, ToggleGroupId } from './compounds';
import { intrinsicTag } from './jsx';

/** Resolves a JSX element to the Forms id its name imports, or undefined for anything else. */
export type FormsResolver = (element: TSESTree.JSXElement) => FormsId | undefined;

/**
 * The control ids a `Field.Root` can own: a single-part control (text control, native select),
 * a single toggle, a group of toggles, or the Root of a NumberInput, Slider, Select or SegmentedControl.
 */
export type FieldControlId =
  | FormControlName
  | 'Checkbox.Root'
  | 'Switch.Root'
  | ToggleGroupId
  | NamedPartRootId
  | 'SegmentedControl.Root';

const FIELD_ROOT_CONTROLS: readonly string[] = [
  'Checkbox.Root',
  'Switch.Root',
  'Checkbox.Group',
  'Radio.Group',
  'NumberInput.Root',
  'Slider.Root',
  'Select.Root',
  'SegmentedControl.Root',
];

/** True for a part that is a Field's control: a text control or native select, a single Checkbox or Switch, a toggle group, or the Root of a NumberInput, Slider, Select or SegmentedControl. */
export function isFieldControlId(id: FormsId): id is FieldControlId {
  return isFormControlName(id) || FIELD_ROOT_CONTROLS.includes(id);
}

export interface FieldControlInfo {
  element: TSESTree.JSXElement;
  name: FieldControlId;
  /**
   * True when the control is certainly rendered whenever the Root is: it is
   * reached only through JSX children of intrinsic elements and Fieldset.Root,
   * with no expression, conditional, loop or unknown component on the way.
   */
  certain: boolean;
}

/** What a `Field.Root` provably holds. Parts of a nested `Field.Root` are not counted. */
export interface FieldRootContent {
  labels: TSESTree.JSXElement[];
  /** The labels that are certainly rendered whenever the Root is (the same rule as `FieldControlInfo.certain`). */
  certainLabels: TSESTree.JSXElement[];
  controls: FieldControlInfo[];
  /**
   * True when something in the Root may render a label or a control the rule
   * cannot see: a component the rules do not know, a child expression such as
   * `{children}` or a call, a spread child. A rule that needs the full content
   * stays silent when this is set.
   */
  opaque: boolean;
}

/**
 * What a walk does with one element: `stop` (it is recorded and its children
 * are not read), `descend` (read the children, with the same certainty),
 * `uncertain` (read the children, none of them certain), or `opaque` (it may
 * render anything).
 */
export type WalkStep = 'stop' | 'descend' | 'uncertain' | 'opaque';

function unwrap(node: TSESTree.Node): TSESTree.Node {
  let current = node;
  while (
    current.type === AST_NODE_TYPES.TSAsExpression ||
    current.type === AST_NODE_TYPES.TSSatisfiesExpression ||
    current.type === AST_NODE_TYPES.TSNonNullExpression ||
    current.type === AST_NODE_TYPES.TSTypeAssertion
  ) {
    current = current.expression;
  }
  return current;
}

/**
 * Walks what an element renders: its JSX children and the child expressions
 * whose rendering is evident (conditional and logical expressions, whose test is
 * not rendered, arrays and `.map` or `.flatMap` callbacks with an expression
 * body). `classify` decides what to do with each element; anything the walk
 * cannot follow returns `opaque`. Returns true when something was opaque.
 */
export function walkRendered(
  root: TSESTree.JSXElement,
  classify: (element: TSESTree.JSXElement, certain: boolean) => WalkStep,
): boolean {
  let opaque = false;

  function visitChild(child: TSESTree.JSXChild, certain: boolean): void {
    switch (child.type) {
      case AST_NODE_TYPES.JSXText:
        return;
      case AST_NODE_TYPES.JSXElement:
        visitElement(child, certain);
        return;
      case AST_NODE_TYPES.JSXFragment:
        for (const inner of child.children) visitChild(inner, certain);
        return;
      case AST_NODE_TYPES.JSXExpressionContainer:
        if (child.expression.type !== AST_NODE_TYPES.JSXEmptyExpression) {
          visitExpression(child.expression);
        }
        return;
      default:
        // A spread child (`{...children}`) renders something unknown.
        opaque = true;
    }
  }

  function visitElement(element: TSESTree.JSXElement, certain: boolean): void {
    const step = classify(element, certain);
    if (step === 'stop') return;
    if (step === 'opaque') {
      opaque = true;
      return;
    }
    for (const child of element.children) visitChild(child, step === 'descend' && certain);
  }

  function visitExpression(expression: TSESTree.Node): void {
    const node = unwrap(expression);
    switch (node.type) {
      case AST_NODE_TYPES.JSXElement:
        visitElement(node, false);
        return;
      case AST_NODE_TYPES.JSXFragment:
        for (const inner of node.children) visitChild(inner, false);
        return;
      case AST_NODE_TYPES.Literal:
      case AST_NODE_TYPES.TemplateLiteral:
        return;
      case AST_NODE_TYPES.Identifier:
        if (node.name !== 'undefined') opaque = true;
        return;
      case AST_NODE_TYPES.ConditionalExpression:
        visitExpression(node.consequent);
        visitExpression(node.alternate);
        return;
      case AST_NODE_TYPES.LogicalExpression:
        // `a && <X />` never renders `a` as an element; `a || <X />` and `a ?? <X />` may.
        if (node.operator !== '&&') visitExpression(node.left);
        visitExpression(node.right);
        return;
      case AST_NODE_TYPES.ArrayExpression:
        for (const item of node.elements) {
          if (item === null) continue;
          if (item.type === AST_NODE_TYPES.SpreadElement) opaque = true;
          else visitExpression(item);
        }
        return;
      case AST_NODE_TYPES.CallExpression: {
        const callback = node.arguments[0];
        const callee = node.callee;
        const isMap =
          callee.type === AST_NODE_TYPES.MemberExpression &&
          !callee.computed &&
          callee.property.type === AST_NODE_TYPES.Identifier &&
          (callee.property.name === 'map' || callee.property.name === 'flatMap');
        if (
          isMap &&
          callback?.type === AST_NODE_TYPES.ArrowFunctionExpression &&
          callback.body.type !== AST_NODE_TYPES.BlockStatement
        ) {
          visitExpression(callback.body);
          return;
        }
        opaque = true;
        return;
      }
      default:
        opaque = true;
    }
  }

  for (const child of root.children) visitChild(child, true);
  return opaque;
}

/**
 * Collects the labels and the controls a `Field.Root` holds. Anything the walk
 * cannot see sets `opaque`.
 */
export function collectFieldRootContent(
  root: TSESTree.JSXElement,
  resolve: FormsResolver,
): FieldRootContent {
  const content: FieldRootContent = { labels: [], certainLabels: [], controls: [], opaque: false };

  content.opaque = walkRendered(root, (element, certain) => {
    const id = resolve(element);
    if (id === 'Field.Root') return 'stop'; // a nested Root owns what is inside it
    if (id === 'Field.Label') {
      content.labels.push(element);
      if (certain) content.certainLabels.push(element);
      return 'stop';
    }
    if (id !== undefined && isFieldControlId(id)) {
      content.controls.push({ element, name: id, certain });
      return 'stop';
    }
    if (id === 'Fieldset.Root') return 'descend';
    // Field.Description, Field.Error and the other Fieldset parts: their children are
    // visible, but not certainly rendered (an error may be hidden). A toggle part outside a
    // control is read the same way.
    if (id !== undefined) return 'uncertain';
    if (intrinsicTag(element) !== undefined) return 'descend';
    // A component the rules do not know may render a label, a control or neither.
    return 'opaque';
  });
  return content;
}

/** True for `{' '}`, `{''}`, `{null}`, `{false}` and `{undefined}`: an expression child that renders nothing. */
function isBlankExpression(expression: TSESTree.Node): boolean {
  const node = unwrap(expression);
  if (node.type === AST_NODE_TYPES.JSXEmptyExpression) return true;
  if (node.type === AST_NODE_TYPES.Literal) {
    if (typeof node.value === 'string') return node.value.trim() === '';
    return node.value === null || typeof node.value === 'boolean';
  }
  if (node.type === AST_NODE_TYPES.Identifier) return node.name === 'undefined';
  return staticStringOfExpression(node)?.trim() === '';
}

/** True when an element carries `aria-hidden` set to true with no spread that could undo it. */
function isProvablyAriaHidden(element: TSESTree.JSXElement): boolean {
  if (intrinsicTag(element) === undefined || hasSpread(element)) return false;
  const attribute = findAttribute(element, 'aria-hidden');
  if (!attribute) return false;
  if (attribute.value === null) return true;
  if (staticStringValue(attribute) === 'true') return true;
  const { value } = attribute;
  return (
    value.type === AST_NODE_TYPES.JSXExpressionContainer &&
    value.expression.type === AST_NODE_TYPES.Literal &&
    value.expression.value === true
  );
}

function hasNonEmptyOrUnknown(element: TSESTree.JSXElement, names: readonly string[]): boolean {
  return names.some((name) => {
    const attribute = findAttribute(element, name);
    return attribute !== undefined && staticStringValue(attribute)?.trim() !== '';
  });
}

/**
 * True when a `Field.Label` provably contributes no accessible name: no children,
 * only whitespace and blank expressions, or only elements that are `aria-hidden`
 * (the required indicator is one). Anything that could still name the control
 * is not provable and so not empty: a spread, a `children` or
 * `dangerouslySetInnerHTML` attribute, `asChild`, a naming attribute on the
 * label, text, a component, or any other expression.
 */
export function isProvablyEmptyLabel(label: TSESTree.JSXElement): boolean {
  if (hasSpread(label) || asChildValue(label) !== false) return false;
  if (findAttribute(label, 'children') || findAttribute(label, 'dangerouslySetInnerHTML')) {
    return false;
  }
  if (hasNonEmptyOrUnknown(label, ['aria-label', 'aria-labelledby', 'title'])) return false;
  return label.children.every((child) => {
    if (child.type === AST_NODE_TYPES.JSXText) return child.value.trim() === '';
    if (child.type === AST_NODE_TYPES.JSXExpressionContainer) {
      return isBlankExpression(child.expression);
    }
    if (child.type === AST_NODE_TYPES.JSXElement) return isProvablyAriaHidden(child);
    return false;
  });
}

/**
 * True when the control names itself, or may: a spread attribute, `asChild` that
 * is not provably off (the child owns the attributes), an `id` (an external
 * label may point at it) or a naming attribute that is not provably empty.
 */
export function controlMayNameItself(control: TSESTree.JSXElement): boolean {
  if (hasSpread(control) || asChildValue(control) !== false) return true;
  if (findAttribute(control, 'id')) return true;
  return hasNonEmptyOrUnknown(control, CONTROL_NAME_ATTRIBUTES);
}
