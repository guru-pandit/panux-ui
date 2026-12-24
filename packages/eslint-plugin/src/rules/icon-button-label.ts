import { ASTUtils, AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import {
  asChildValue,
  findAttribute,
  hasSpread,
  spreadAfter,
  staticNonTextKind,
  staticStringOfExpression,
  staticStringValue,
} from '../utils/attributes';
import {
  ALERT_CLOSE_BUTTON,
  BUTTON_COMPONENTS,
  BUTTON_NAME_ATTRIBUTES,
  FORM_SUBMIT,
  SEGMENTED_CONTROL_ITEM,
  iconButtonImportTable,
  iconImportTable,
  type IconButtonTargetId,
} from '../utils/components';
import { createRule } from '../utils/createRule';
import { intrinsicTag, meaningfulChildren } from '../utils/jsx';
import { createPanuxImports } from '../utils/panuxImports';

type MessageIds =
  | 'missingLabel'
  | 'emptyLabel'
  | 'labelNotText'
  | 'iconOnlyButtonNoName'
  | 'iconOnlySubmitNoName'
  | 'iconOnlySegmentNoName';

/**
 * Elements whose content may give an svg (and so the button around it) an
 * accessible name, or that pull content from somewhere the rule cannot see: a
 * `title` (judged separately when it is provably empty), a `text`, a
 * `foreignObject`, and a `use`, which instantiates another element by reference
 * and so may bring a `title` or `text` of its own.
 */
const NAMING_SVG_TAGS = new Set(['title', 'text', 'foreignObject', 'use']);

/** True for `{' '}` and `{''}`: an expression child that is provably only whitespace. */
function isBlankExpression(child: TSESTree.Node): boolean {
  return (
    child.type === AST_NODE_TYPES.JSXExpressionContainer &&
    child.expression.type !== AST_NODE_TYPES.JSXEmptyExpression &&
    staticStringOfExpression(child.expression)?.trim() === ''
  );
}

/** A child that renders nothing visible: whitespace text, `{' '}` and `{''}`. */
function isBlankChild(child: TSESTree.JSXChild): boolean {
  if (child.type === AST_NODE_TYPES.JSXText) return child.value.trim() === '';
  return isBlankExpression(child);
}

/**
 * True when an svg `title` provably names nothing: written with no spread and no
 * `children` or `dangerouslySetInnerHTML` attribute, and holding no text and no
 * expression other than blank ones (`<title />`, `<title></title>`).
 */
function isEmptyTitle(title: TSESTree.JSXElement): boolean {
  if (hasSpread(title)) return false;
  if (findAttribute(title, 'children') || findAttribute(title, 'dangerouslySetInnerHTML')) {
    return false;
  }
  return title.children.every(
    (child) =>
      isBlankChild(child) ||
      (child.type === AST_NODE_TYPES.JSXExpressionContainer &&
        child.expression.type === AST_NODE_TYPES.JSXEmptyExpression),
  );
}

/** A plain svg child tag: lowercase first letter, camelCase allowed (`linearGradient`). */
function svgChildTag(element: TSESTree.JSXElement): string | undefined {
  const name = element.openingElement.name;
  if (name.type !== AST_NODE_TYPES.JSXIdentifier) return undefined;
  return /^[a-z][a-zA-Z0-9]*$/.test(name.name) ? name.name : undefined;
}

/**
 * The attributes that name a Button when they have a value: a native `title`
 * names the button when nothing else does. A provably empty or whitespace-only
 * value names nothing (the accessible name computation skips it), so it counts
 * as absent; a value the rule cannot read counts as present.
 */
const NAME_ATTRIBUTES = [...BUTTON_NAME_ATTRIBUTES, 'title'];

/** Attributes that set a Button's content as a prop, which this rule cannot see through. */
const CONTENT_ATTRIBUTES = ['children', 'dangerouslySetInnerHTML'];

function hasNameAttribute(element: TSESTree.JSXElement, name: string): boolean {
  const attribute = findAttribute(element, name);
  if (!attribute) return false;
  return staticStringValue(attribute)?.trim() !== '';
}

/**
 * True when an svg element provably contributes no accessible name: it is
 * written with plain attributes (no spread, no aria-label or aria-labelledby),
 * and everything inside it is a plain intrinsic element other than a `title`
 * with content, a `text`, a `foreignObject` or a `use`, with no text and no
 * expression other than a blank one. A `title` written empty (`<title />`,
 * `<title></title>`) names nothing and does not stop the judgement. Anything the
 * rule cannot see through (a component inside the svg, an expression, a
 * fragment, a `use`) makes the answer "unknown", so the result is false.
 */
function svgHasNoName(svg: TSESTree.JSXElement): boolean {
  if (hasSpread(svg)) return false;
  if (findAttribute(svg, 'aria-label') || findAttribute(svg, 'aria-labelledby')) return false;
  return svg.children.every((child) => {
    if (isBlankChild(child)) return true;
    if (child.type !== AST_NODE_TYPES.JSXElement) return false;
    const tag = svgChildTag(child);
    if (tag === undefined) return false;
    if (tag === 'title') return isEmptyTitle(child);
    if (NAMING_SVG_TAGS.has(tag)) return false;
    return svgHasNoName(child);
  });
}

/**
 * Reports provable accessibility misuse of the icon-only buttons and stays
 * silent whenever it cannot prove the misuse from the one file it is linting
 * (policy OQ11).
 *
 * `missingLabel` is `IconButton`, `CloseButton` or `Alert.CloseButton` (and the flat
 * `AlertCloseButton`, a plain button that draws only the X) with no `label` attribute and
 * no spread attribute, since a spread may carry it. `emptyLabel` is the same
 * components with a `label` that is provably empty or whitespace-only: a
 * string literal, an expression container holding one, or a template literal
 * without expressions. `labelNotText` is a `label` that is certainly not a
 * string: the bare attribute (`label`), `label={true}`, `label={false}`,
 * `label={null}`, a numeric literal, or `label={undefined}` where `undefined`
 * is the global. A variable, a conditional or a template with expressions is
 * unknown and silent, and so is a spread written after the `label`, which may
 * override it.
 *
 * `iconOnlyButtonNoName` is a plain `Button` with no way to name it that is
 * provably icon-only: no `aria-label`, `aria-labelledby` or `title` with a
 * value (a provably empty or whitespace-only one names nothing and counts as
 * absent), no `children` or `dangerouslySetInnerHTML` attribute, no spread
 * attribute, `asChild` provably off (with `asChild` the child is the button, so
 * its own name counts), and children that are absent or exactly one intrinsic
 * `svg` that has no `title` with content, no text, no `use` and no aria-label.
 * Blank children (`{' '}`, `{''}`, whitespace) are ignored. A child that is an
 * expression, a component, a fragment or text is unknown or named and is
 * silent.
 *
 * `iconOnlySubmitNoName` is the same judgement for `Form.Submit` (and the flat
 * `FormSubmit`), which is a Button that passes no pending, success or error label
 * to Button, so a submit with no text has no accessible name of its own. It
 * follows exactly the rules of `iconOnlyButtonNoName` (name attributes, spread,
 * `asChild`, `children` attributes, one nameless `svg`) and differs only in its
 * message, which does not suggest `IconButton`.
 *
 * `iconOnlySegmentNoName` is the same judgement for `SegmentedControl.Item` (and the flat
 * `SegmentedControlItem`), which is not a button but a span holding a native radio: its name is its
 * text or the `aria-label` or `aria-labelledby` that lands on the radio. A native `title` is not
 * counted (it sits on the span, not the radio). It follows the rules of `iconOnlyButtonNoName`
 * otherwise (spread, `asChild`, `children` attributes, one nameless `svg`) and its message asks
 * for an `aria-label`.
 *
 * A react `Icon` (imported from `@panux-ui/react` or its `icon` subpath) counts like an intrinsic svg in
 * the three judgements above: it has a name only through a non-empty `label`, an `aria-label` or
 * `aria-labelledby`, or content that names it. `<Button><Icon /></Button>` is reported;
 * `<Button><Icon label="Save" /></Button>` is not. A `label` the rule cannot read, a spread and
 * any child it cannot see through stay silent.
 *
 * Names are resolved through imports from `@panux-ui/react` and its subpaths
 * (named, aliased, namespace); a non-Panux `IconButton` is ignored.
 */
export const iconButtonLabel = createRule<[], MessageIds>({
  name: 'icon-button-label',
  meta: {
    type: 'problem',
    docs: {
      components: [
        'icon-button',
        'close-button',
        'button',
        'form',
        'segmented-control',
        'icon',
        'alert',
      ],
      description:
        'Require an accessible name on icon-only buttons: a non-empty label on IconButton and CloseButton, and an aria-label or aria-labelledby on a Button, a Form.Submit or a SegmentedControl.Item that holds only an icon.',
    },
    messages: {
      missingLabel:
        '{{name}} holds only an icon, so its accessible name is its required `label` prop, and none is passed. Add a label that says what the button does, such as label="Close".',
      emptyLabel:
        'The `label` of {{name}} is empty, so the button has no accessible name. Write what the button does, such as "Close".',
      labelNotText:
        'The `label` of {{name}} is {{kind}}, not text, so the button has no accessible name. Pass a string that says what the button does, such as label="Close".',
      iconOnlyButtonNoName:
        '{{name}} holds only an icon and has no accessible name. Add `aria-label` or `aria-labelledby`, put text in it, or use IconButton, which requires a `label`.',
      iconOnlySubmitNoName:
        '{{name}} holds only an icon and has no accessible name, because Form.Submit passes no pending, success or error label to the button. Add text, `aria-label` or `aria-labelledby`.',
      iconOnlySegmentNoName:
        '{{name}} holds only an icon and has no accessible name, so a screen reader announces an unnamed radio button. Add `aria-label` (it names the radio) or `aria-labelledby`, or put text in the segment.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    const imports = createPanuxImports(sourceCode, iconButtonImportTable);
    const iconImports = createPanuxImports(sourceCode, iconImportTable);

    /** `undefined` is the global when no scope in the chain declares a variable of that name. */
    function isGlobalUndefined(identifier: TSESTree.Identifier): boolean {
      const variable = ASTUtils.findVariable(sourceCode.getScope(identifier), 'undefined');
      return !variable || variable.defs.length === 0;
    }

    function checkLabel(element: TSESTree.JSXElement, labelProp: string, name: string): void {
      const attribute = findAttribute(element, labelProp);
      if (!attribute) {
        // A spread attribute may carry the label.
        if (hasSpread(element)) return;
        context.report({
          node: element.openingElement.name,
          messageId: 'missingLabel',
          data: { name },
        });
        return;
      }
      // A spread after the label may override it.
      if (spreadAfter(element, attribute)) return;
      const kind = staticNonTextKind(attribute, isGlobalUndefined);
      if (kind !== undefined) {
        context.report({ node: attribute, messageId: 'labelNotText', data: { name, kind } });
        return;
      }
      const value = staticStringValue(attribute);
      if (value === undefined || value.trim() !== '') return;
      context.report({ node: attribute, messageId: 'emptyLabel', data: { name } });
    }

    /**
     * True when a react `Icon` provably contributes no accessible name: no spread, no
     * `aria-label` or `aria-labelledby`, a `label` that is absent or provably blank (a `label` the rule
     * cannot read is unknown, so false), and children the rule can see through like an svg's.
     */
    function iconHasNoName(icon: TSESTree.JSXElement): boolean {
      const label = findAttribute(icon, 'label');
      if (label && staticStringValue(label)?.trim() !== '') return false;
      return svgHasNoName(icon);
    }

    function checkButton(
      element: TSESTree.JSXElement,
      name: string,
      messageId: 'iconOnlyButtonNoName' | 'iconOnlySubmitNoName' | 'iconOnlySegmentNoName',
    ): void {
      if (hasSpread(element)) return;
      // With asChild the child is the button: its own name counts.
      if (asChildValue(element) !== false) return;
      // A native `title` names a button, but on a segment it lands on the span, not on the radio.
      const nameAttributes =
        messageId === 'iconOnlySegmentNoName' ? BUTTON_NAME_ATTRIBUTES : NAME_ATTRIBUTES;
      if (nameAttributes.some((attribute) => hasNameAttribute(element, attribute))) return;
      if (CONTENT_ATTRIBUTES.some((attribute) => findAttribute(element, attribute))) return;
      const children = meaningfulChildren(element).filter((child) => !isBlankChild(child));
      const [only] = children;
      const iconOnly =
        children.length === 0 ||
        (children.length === 1 &&
          only?.type === AST_NODE_TYPES.JSXElement &&
          ((intrinsicTag(only) === 'svg' && svgHasNoName(only)) ||
            (iconImports.resolveJsxName(only.openingElement.name) === 'Icon' &&
              iconHasNoName(only))));
      if (!iconOnly) return;
      context.report({
        node: element.openingElement.name,
        messageId,
        data: { name },
      });
    }

    return {
      JSXElement(element) {
        const id: IconButtonTargetId | undefined = imports.resolveJsxName(
          element.openingElement.name,
        );
        if (!id) return;
        const name = sourceCode.getText(element.openingElement.name);
        if (id === SEGMENTED_CONTROL_ITEM.id) {
          checkButton(element, name, 'iconOnlySegmentNoName');
          return;
        }
        if (id === FORM_SUBMIT.id) {
          checkButton(element, name, 'iconOnlySubmitNoName');
          return;
        }
        if (id === ALERT_CLOSE_BUTTON.id) {
          checkLabel(element, ALERT_CLOSE_BUTTON.labelProp, name);
          return;
        }
        const { labelProp } = BUTTON_COMPONENTS[id];
        if (labelProp === undefined) checkButton(element, name, 'iconOnlyButtonNoName');
        else checkLabel(element, labelProp, name);
      },
    };
  },
});
