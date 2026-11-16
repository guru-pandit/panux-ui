import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';

/**
 * Why the walk from a JSX element stopped.
 *
 * - `attribute`: the tree is the value of a JSX attribute (a render prop or an
 *   element prop), so the receiving component decides where it is placed.
 * - `handed-off`: the tree was returned from a function, stored in a variable,
 *   passed as a call argument, put in an object, yielded, assigned or otherwise
 *   given to code this walk does not follow. Whatever receives it decides where
 *   it is rendered, so nothing can be proved about JSX it is not written inside.
 */
export type WalkBoundary = 'attribute' | 'handed-off';

export interface AncestorWalk {
  /** Enclosing JSX elements, nearest first. Fragments are transparent and not listed. */
  ancestors: TSESTree.JSXElement[];
  boundary: WalkBoundary;
}

type FunctionNode =
  TSESTree.ArrowFunctionExpression | TSESTree.FunctionExpression | TSESTree.FunctionDeclaration;

function isFunctionNode(node: TSESTree.Node): node is FunctionNode {
  return (
    node.type === AST_NODE_TYPES.ArrowFunctionExpression ||
    node.type === AST_NODE_TYPES.FunctionExpression ||
    node.type === AST_NODE_TYPES.FunctionDeclaration
  );
}

function isMapCallback(fn: FunctionNode): fn is FunctionNode & { parent: TSESTree.CallExpression } {
  const call = fn.parent;
  if (call?.type !== AST_NODE_TYPES.CallExpression || call.arguments[0] !== fn) return false;
  const callee = call.callee;
  return (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    !callee.computed &&
    callee.property.type === AST_NODE_TYPES.Identifier &&
    (callee.property.name === 'map' || callee.property.name === 'flatMap')
  );
}

/**
 * `<React.Fragment>`, written exactly so. A bare `Fragment` is a name the rule
 * cannot resolve without scope analysis, so it stays an unknown component.
 */
function isReactFragment(element: TSESTree.JSXElement): boolean {
  const name = element.openingElement.name;
  return (
    name.type === AST_NODE_TYPES.JSXMemberExpression &&
    name.object.type === AST_NODE_TYPES.JSXIdentifier &&
    name.object.name === 'React' &&
    name.property.name === 'Fragment'
  );
}

function isAttributeValue(node: TSESTree.Node): boolean {
  return (
    node.parent?.type === AST_NODE_TYPES.JSXExpressionContainer &&
    node.parent.parent?.type === AST_NODE_TYPES.JSXAttribute
  );
}

/**
 * Walks up from a JSX element through the constructs that do not change where
 * the element is rendered: Fragments (`<>` and `<React.Fragment>`), expression containers in child position,
 * conditional (branches only) and logical expressions, arrays, type assertions
 * and `.map` or `.flatMap` callbacks. Every other construct ends the walk and
 * the tree counts as handed off, so a rule stays silent about it. A `return`
 * jumps to the function it returns from, however many statements (unbraced
 * `if`, `switch`, `try`, loops, labels) sit in between.
 */
export function walkJsxAncestors(element: TSESTree.JSXElement): AncestorWalk {
  const ancestors: TSESTree.JSXElement[] = [];
  let node: TSESTree.Node = element;

  for (;;) {
    const parent: TSESTree.Node | undefined = node.parent;
    if (!parent) return { ancestors, boundary: 'handed-off' };

    let fn: FunctionNode | undefined;
    switch (parent.type) {
      case AST_NODE_TYPES.JSXElement:
        if (!isReactFragment(parent)) ancestors.push(parent);
        node = parent;
        continue;
      case AST_NODE_TYPES.JSXFragment:
      case AST_NODE_TYPES.LogicalExpression:
      case AST_NODE_TYPES.ArrayExpression:
      case AST_NODE_TYPES.TSAsExpression:
      case AST_NODE_TYPES.TSTypeAssertion:
      case AST_NODE_TYPES.TSNonNullExpression:
      case AST_NODE_TYPES.TSSatisfiesExpression:
        node = parent;
        continue;
      case AST_NODE_TYPES.ConditionalExpression:
        // The test is never rendered there.
        if (parent.test === node) return { ancestors, boundary: 'handed-off' };
        node = parent;
        continue;
      case AST_NODE_TYPES.JSXExpressionContainer:
        if (parent.parent?.type === AST_NODE_TYPES.JSXAttribute) {
          return { ancestors, boundary: 'attribute' };
        }
        node = parent;
        continue;
      case AST_NODE_TYPES.ReturnStatement: {
        let up: TSESTree.Node | undefined = parent.parent;
        while (up && !isFunctionNode(up)) up = up.parent;
        if (!up) return { ancestors, boundary: 'handed-off' };
        fn = up;
        break;
      }
      case AST_NODE_TYPES.ArrowFunctionExpression:
        if (parent.body !== node) return { ancestors, boundary: 'handed-off' };
        fn = parent;
        break;
      default:
        return { ancestors, boundary: 'handed-off' };
    }

    // `fn` is a function the element is returned from. A `.map` callback keeps
    // the walk going from the call; any other function hands the tree off.
    if (isMapCallback(fn)) {
      node = fn.parent;
      continue;
    }
    return { ancestors, boundary: isAttributeValue(fn) ? 'attribute' : 'handed-off' };
  }
}

/**
 * The lowercase tag of an intrinsic element, or undefined for anything else. A
 * hyphenated name is a custom element, which may render anything around its
 * slot, so it is unknown and not intrinsic; so are namespaced and member names.
 */
export function intrinsicTag(element: TSESTree.JSXElement): string | undefined {
  const name = element.openingElement.name;
  if (name.type !== AST_NODE_TYPES.JSXIdentifier) return undefined;
  return /^[a-z][a-z0-9]*$/.test(name.name) ? name.name : undefined;
}

/**
 * The value `asChild` ends up with: `true` for `asChild` and `asChild={true}`,
 * `false` for no attribute or `asChild={false}`, and `undefined` when it is not
 * provable. The last attribute wins, as in JSX: a spread after the last explicit
 * `asChild` (or any spread when there is none) may set it, so it is unknown.
 */
export function asChildValue(element: TSESTree.JSXElement): boolean | undefined {
  let value: boolean | undefined = false;
  for (const attribute of element.openingElement.attributes) {
    if (attribute.type === AST_NODE_TYPES.JSXSpreadAttribute) {
      value = undefined;
      continue;
    }
    if (attribute.name.type !== AST_NODE_TYPES.JSXIdentifier || attribute.name.name !== 'asChild') {
      continue;
    }
    if (attribute.value === null) {
      value = true;
    } else if (
      attribute.value.type === AST_NODE_TYPES.JSXExpressionContainer &&
      attribute.value.expression.type === AST_NODE_TYPES.Literal &&
      typeof attribute.value.expression.value === 'boolean'
    ) {
      value = attribute.value.expression.value;
    } else {
      value = undefined;
    }
  }
  return value;
}

/** The meaningful children of an element: whitespace-only text and JSX comments are skipped. */
export function meaningfulChildren(element: TSESTree.JSXElement): TSESTree.JSXChild[] {
  return element.children.filter((child) => {
    if (child.type === AST_NODE_TYPES.JSXText) return child.value.trim() !== '';
    if (child.type === AST_NODE_TYPES.JSXExpressionContainer) {
      return child.expression.type !== AST_NODE_TYPES.JSXEmptyExpression;
    }
    return true;
  });
}
