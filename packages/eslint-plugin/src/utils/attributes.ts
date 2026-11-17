import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';

/** A JSX attribute with a plain name (`label`, `aria-label`); a `xlink:href` style name is not one. */
function plainName(attribute: TSESTree.JSXAttribute): string | undefined {
  return attribute.name.type === AST_NODE_TYPES.JSXIdentifier ? attribute.name.name : undefined;
}

/** True when the element has a `{...props}` attribute: anything may then be set or overridden. */
export function hasSpread(element: TSESTree.JSXElement): boolean {
  return element.openingElement.attributes.some(
    (attribute) => attribute.type === AST_NODE_TYPES.JSXSpreadAttribute,
  );
}

/** The last attribute with this name (the one that wins in JSX), or undefined. */
export function findAttribute(
  element: TSESTree.JSXElement,
  name: string,
): TSESTree.JSXAttribute | undefined {
  let found: TSESTree.JSXAttribute | undefined;
  for (const attribute of element.openingElement.attributes) {
    if (attribute.type === AST_NODE_TYPES.JSXAttribute && plainName(attribute) === name) {
      found = attribute;
    }
  }
  return found;
}

/** True when a spread attribute is written after the given attribute and may override it. */
export function spreadAfter(
  element: TSESTree.JSXElement,
  attribute: TSESTree.JSXAttribute,
): boolean {
  const { attributes } = element.openingElement;
  return attributes
    .slice(attributes.indexOf(attribute) + 1)
    .some((later) => later.type === AST_NODE_TYPES.JSXSpreadAttribute);
}

function unwrap(expression: TSESTree.Node): TSESTree.Node {
  let node = expression;
  while (
    node.type === AST_NODE_TYPES.TSAsExpression ||
    node.type === AST_NODE_TYPES.TSSatisfiesExpression ||
    node.type === AST_NODE_TYPES.TSNonNullExpression ||
    node.type === AST_NODE_TYPES.TSTypeAssertion
  ) {
    node = node.expression;
  }
  return node;
}

/**
 * The string an expression is provably equal to, or undefined when it is not
 * provable: a string literal, a template literal without expressions, either
 * one wrapped in `as`, `satisfies`, `!` or a type assertion. A variable, a call,
 * a conditional and a template with expressions are unknown.
 */
export function staticStringOfExpression(expression: TSESTree.Node): string | undefined {
  const node = unwrap(expression);
  if (node.type === AST_NODE_TYPES.Literal) {
    return typeof node.value === 'string' ? node.value : undefined;
  }
  if (node.type === AST_NODE_TYPES.TemplateLiteral && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? undefined;
  }
  return undefined;
}

/**
 * The string an attribute is provably set to, or undefined when it is not
 * provable: the value is a string literal (`label=""`), an expression container
 * holding a string literal (`label={''}`) or a template literal without
 * expressions (`label={`  `}`). A variable, a call, a conditional, a template
 * with expressions, a boolean attribute (`label`) and an element value are all
 * unknown.
 */
export function staticStringValue(attribute: TSESTree.JSXAttribute): string | undefined {
  const { value } = attribute;
  if (value === null) return undefined;
  if (value.type === AST_NODE_TYPES.Literal) {
    return typeof value.value === 'string' ? value.value : undefined;
  }
  if (value.type !== AST_NODE_TYPES.JSXExpressionContainer) return undefined;
  return staticStringOfExpression(value.expression);
}

/** What a statically non-text attribute value is, for the message: `label`, `label={null}`, `label={0}`. */
export type NonTextKind = 'a boolean' | 'null' | 'undefined' | 'a number';

/**
 * The kind of value an attribute is provably set to when that value is certainly
 * not text, or undefined when it may be a string or is not provable: a bare
 * attribute (`label`, JSX `true`), a boolean literal, `null`, a numeric literal,
 * or the global `undefined` (`isGlobalUndefined` decides whether an identifier
 * named `undefined` is the global and not a local binding). A string, a template,
 * a variable, a call, a conditional and an element are not reported here.
 */
export function staticNonTextKind(
  attribute: TSESTree.JSXAttribute,
  isGlobalUndefined: (identifier: TSESTree.Identifier) => boolean,
): NonTextKind | undefined {
  const { value } = attribute;
  if (value === null) return 'a boolean';
  if (value.type !== AST_NODE_TYPES.JSXExpressionContainer) return undefined;
  const expression = unwrap(value.expression);
  if (expression.type === AST_NODE_TYPES.Literal) {
    if (typeof expression.value === 'boolean') return 'a boolean';
    if (typeof expression.value === 'number') return 'a number';
    if (expression.raw === 'null') return 'null';
    return undefined;
  }
  if (
    expression.type === AST_NODE_TYPES.Identifier &&
    expression.name === 'undefined' &&
    isGlobalUndefined(expression)
  ) {
    return 'undefined';
  }
  return undefined;
}

/**
 * The value `asChild` ends up with: `true` for `asChild` and `asChild={true}`,
 * `false` for no attribute or `asChild={false}`, and `undefined` when it is not
 * provable. The last attribute wins, as in JSX: a spread after the last explicit
 * `asChild` (or any spread when there is none) may set it, so it is unknown. A
 * boolean literal wrapped in `as`, `satisfies` or `!` still counts
 * (`asChild={true as boolean}`).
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
      continue;
    }
    const expression =
      attribute.value.type === AST_NODE_TYPES.JSXExpressionContainer
        ? unwrap(attribute.value.expression)
        : undefined;
    value =
      expression?.type === AST_NODE_TYPES.Literal && typeof expression.value === 'boolean'
        ? expression.value
        : undefined;
  }
  return value;
}
