import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import { asChildValue, findAttribute } from '../utils/attributes';
import {
  formsElementOf,
  formsImportTable,
  isFieldPartId,
  isFieldsetPartId,
  isToggleGroupId,
  isToggleLabelId,
  isToggleRootId,
  toggleCompoundOf,
  type FormsId,
  type ToggleGroupId,
  type ToggleRootId,
} from '../utils/compounds';
import { createRule } from '../utils/createRule';
import { collectFieldRootContent } from '../utils/fieldTree';
import { intrinsicTag, meaningfulChildren, walkJsxAncestors } from '../utils/jsx';
import { createPanuxImports } from '../utils/panuxImports';
import { collectGroupItems, collectToggleContent, staticItemValue } from '../utils/toggleTree';

type MessageIds =
  | 'multipleControls'
  | 'asChildTagMismatch'
  | 'legendOutsideFieldset'
  | 'labelHtmlFor'
  | 'toggleWithoutInput'
  | 'toggleLabelTwice'
  | 'toggleLabelHtmlFor'
  | 'duplicateItemValue';

/** The parts that hold content a screen reader reads, so an `asChild` child must be able to hold it. */
const CONTENT_PARTS = new Set<FormsId>([
  'Field.Label',
  'Fieldset.Root',
  'Fieldset.Legend',
  'Checkbox.Root',
  'Checkbox.Group',
  'Checkbox.Label',
  'Radio.Group',
  'Radio.Item',
  'Radio.Label',
  'Switch.Root',
  'Switch.Label',
]);

/**
 * HTML void elements: they cannot have children, so an `asChild` part rendered
 * onto one cannot show its text or hold its fields.
 */
const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

/**
 * Reports provable misuse of the Field and Fieldset parts and stays silent
 * whenever it cannot prove the misuse from the one file it is linting (policy OQ11).
 *
 * - multipleControls: a `Field.Root` holds two or more controls (`Input`,
 *   `Textarea`) that are certainly all rendered: each reached only through JSX
 *   children of intrinsic elements and `Fieldset.Root`, with no expression,
 *   conditional, `.map` or unknown component on the way, and none inside a nested
 *   `Field.Root`. A Field labels one control; the second and later ones are
 *   reported.
 * - asChildTagMismatch: `asChild` (or `asChild={true}`) on `Field.Label`,
 *   `Fieldset.Root` or `Fieldset.Legend` with exactly one JSX element child that
 *   is an HTML void element (`input`, `img`, `br`, `hr`, ...). Such a child cannot
 *   hold the part's text or fields, which is provably broken. Any other tag is
 *   not reported: the headless parts support them by design (a label rendered
 *   onto a `span` is tied to the control with `aria-labelledby`, a fieldset onto a
 *   `div` with `role="group"`, a legend onto a heading) and the docs show those
 *   patterns. A capitalised, hyphenated or member-expression child is unknown and
 *   silent, and so is an `asChild` a later spread may override.
 * - legendOutsideFieldset: a `Fieldset.Legend` whose nearest enclosing JSX
 *   element is a lowercase element other than `fieldset`, or a Field or Fieldset
 *   part that renders another element (`asChild` provably off). A component the
 *   rule does not know may render the Fieldset itself, so it is silent; so is a
 *   Legend with no enclosing element, and a Legend whose own `asChild` is not
 *   provably off (it renders its child, a heading say, not a `<legend>`). The
 *   single child of an `asChild` `Fieldset.Root` is the fieldset only when it is a
 *   `<fieldset>`: a `<div role="group">` there is an ordinary parent.
 * - labelHtmlFor: `htmlFor` on a `Field.Label`, or on the single child of an
 *   `asChild` one. The Field owns the label's `for` and replaces it.
 * - toggleLabelHtmlFor: the same for `Checkbox.Label`, `Radio.Label` and
 *   `Switch.Label`: the toggle sets the label's `for` to its own input.
 * - toggleWithoutInput: a `Checkbox.Root`, `Radio.Item` or `Switch.Root` whose
 *   content is fully visible in this file and holds no `Input` part. The Root
 *   throws at run time without the native input.
 * - toggleLabelTwice: one toggle with two labels that are certainly both rendered:
 *   its own `Label` part twice, or its own `Label` and the `Field.Label` of a
 *   Field it is the single control of (a Checkbox or Switch). Both name the same
 *   input, so assistive technology reads the name twice (development warns
 *   `Toggle:two-labels`). The second own label is reported, or, next to a `Field.Label`, the toggle's own one. `asChild` labels are not
 *   counted: they need not be native labels.
 * - duplicateItemValue: two items of one `Checkbox.Group` or `Radio.Group` that are
 *   certainly both rendered and have the same provable `value` (a Checkbox with
 *   no `value` is `on`). Selecting one shows both as selected.
 *
 * Toggle parts used outside their Root are not linted: a helper component that
 * renders one may be rendered inside the Root by its caller, as for `Field.Label`.
 *
 * A `Field.Label`, `Field.Description` or `Field.Error` outside a `Field.Root`
 * throws at run time, but a single file can never prove it: a helper component
 * that renders one may be rendered inside a Root by its caller. It is not linted.
 */
export const fieldParts = createRule<[], MessageIds>({
  name: 'field-parts',
  meta: {
    type: 'problem',
    docs: {
      components: ['field', 'fieldset', 'checkbox', 'radio', 'switch'],
      description:
        "Disallow provable misuse of the Field, Fieldset, Checkbox, Radio and Switch parts: several controls in one Field.Root, an asChild child that cannot hold the part's content, a Fieldset.Legend outside a fieldset, htmlFor on a label, a toggle with no Input or two labels, and duplicate item values in a group.",
    },
    messages: {
      multipleControls:
        'This {{name}} is the second control in one Field.Root. A Field names and describes a single control, so give each control its own Field.Root and group related Fields in a Fieldset.',
      asChildTagMismatch:
        '{{name}} with asChild renders onto its child, which should be a <{{expected}}> or another element that can hold content, but a <{{actual}}> cannot have children.',
      legendOutsideFieldset:
        '{{name}} renders a <legend>, which is only valid as a child of a <fieldset>. Make it a direct child of Fieldset.Root; its parent here is {{parent}}.',
      labelHtmlFor:
        'The Field sets the for attribute of Field.Label to the control it owns and replaces htmlFor, so this htmlFor has no effect. Remove it, or set id on the control to point another label at it.',
      toggleWithoutInput:
        '{{name}} holds no {{input}}, so it throws at run time: the native input is an explicit part. Add {{input}} inside it.',
      toggleLabelTwice:
        '{{name}} is a second label for the same input (the other is {{other}}), so assistive technology reads the name twice. Keep one label.',
      toggleLabelHtmlFor:
        'The toggle sets the for attribute of {{name}} to its own input and replaces htmlFor, so this htmlFor has no effect. Remove it, or set id on the Input to point another label at it.',
      duplicateItemValue:
        'This {{name}} has the same value ("{{value}}") as an earlier item of its group, so selecting one shows both as selected. Give every item a distinct value.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    const imports = createPanuxImports(sourceCode, formsImportTable);
    const resolve = (element: TSESTree.JSXElement): FormsId | undefined =>
      imports.resolveJsxName(element.openingElement.name);
    const nameOf = (element: TSESTree.JSXElement): string =>
      sourceCode.getText(element.openingElement.name);

    /** The single JSX element child of an `asChild` part, when there is one. */
    function onlyChild(element: TSESTree.JSXElement): TSESTree.JSXElement | undefined {
      if (asChildValue(element) !== true) return undefined;
      const children = meaningfulChildren(element);
      const [only] = children;
      return children.length === 1 && only?.type === AST_NODE_TYPES.JSXElement ? only : undefined;
    }

    function checkAsChildTag(element: TSESTree.JSXElement, id: FormsId): void {
      const only = onlyChild(element);
      const actual = only ? intrinsicTag(only) : undefined;
      const expected = formsElementOf(id);
      if (!only || actual === undefined || expected === undefined || !VOID_TAGS.has(actual)) return;
      context.report({
        node: only.openingElement.name,
        messageId: 'asChildTagMismatch',
        data: { name: nameOf(element), expected, actual },
      });
    }

    function checkHtmlFor(label: TSESTree.JSXElement, messageId: MessageIds): void {
      const own = findAttribute(label, 'htmlFor');
      const child = onlyChild(label);
      const onChild = child ? findAttribute(child, 'htmlFor') : undefined;
      const attribute = own ?? onChild;
      if (attribute) context.report({ node: attribute, messageId, data: { name: nameOf(label) } });
    }

    /** The nearest `Field.Root` a single Checkbox or Switch is the control of; undefined for an item or when the file does not say. */
    function fieldOfSingleToggle(
      toggle: TSESTree.JSXElement,
      id: ToggleRootId,
    ): TSESTree.JSXElement | undefined {
      if (id === 'Radio.Item') return undefined;
      for (const ancestor of walkJsxAncestors(toggle).ancestors) {
        const ancestorId = resolve(ancestor);
        if (ancestorId === 'Field.Root') return ancestor;
        if (ancestorId !== undefined && isToggleGroupId(ancestorId)) return undefined;
        // A component the rules do not know may be a group or a Field of its own.
        if (ancestorId === undefined && intrinsicTag(ancestor) === undefined) return undefined;
      }
      return undefined;
    }

    function checkToggle(toggle: TSESTree.JSXElement, id: ToggleRootId): void {
      const content = collectToggleContent(toggle, resolve);
      if (content.opaque) return;
      const compound = toggleCompoundOf(id);
      if (content.inputs.length === 0) {
        context.report({
          node: toggle.openingElement.name,
          messageId: 'toggleWithoutInput',
          data: { name: nameOf(toggle), input: `${compound}.Input` },
        });
      }

      // A native label has `asChild` provably off.
      const labels = content.labels.filter(
        (label) => label.certain && asChildValue(label.element) === false,
      );
      const second = labels[1];
      if (second) {
        context.report({
          node: second.element.openingElement.name,
          messageId: 'toggleLabelTwice',
          data: { name: nameOf(second.element), other: `${compound}.Label` },
        });
        return;
      }
      const first = labels[0];
      const field = first ? fieldOfSingleToggle(toggle, id) : undefined;
      if (!first || !field) return;
      const fieldContent = collectFieldRootContent(field, resolve);
      const fieldLabel = fieldContent.certainLabels.find((label) => asChildValue(label) === false);
      if (!fieldLabel) return;
      context.report({
        node: first.element.openingElement.name,
        messageId: 'toggleLabelTwice',
        data: { name: nameOf(first.element), other: 'Field.Label' },
      });
    }

    function checkItemValues(group: TSESTree.JSXElement, groupId: ToggleGroupId): void {
      const seen = new Set<string>();
      const compound = toggleCompoundOf(groupId);
      for (const item of collectGroupItems(group, resolve)) {
        if (!item.certain) continue;
        // An item of the other compound (a Radio.Item in a Checkbox.Group) submits under another
        // name: its value cannot repeat one of this group.
        if (toggleCompoundOf(item.id) !== compound) continue;
        const value = staticItemValue(item);
        if (value === undefined) continue;
        if (seen.has(value)) {
          context.report({
            node: item.element.openingElement.name,
            messageId: 'duplicateItemValue',
            data: { name: nameOf(item.element), value },
          });
        }
        seen.add(value);
      }
    }

    function checkLegend(legend: TSESTree.JSXElement): void {
      // With `asChild` (or a spread that may set it) the Legend renders its child, which may be a
      // heading: there is no `<legend>` to misplace.
      if (asChildValue(legend) !== false) return;
      const parent = walkJsxAncestors(legend).ancestors[0];
      if (!parent) return;

      const parentId = resolve(parent);
      let parentLabel: string;
      if (parentId !== undefined && (isFieldPartId(parentId) || isFieldsetPartId(parentId))) {
        if (parentId === 'Fieldset.Root') return;
        // A part renders its element only when asChild is provably off.
        if (asChildValue(parent) !== false) return;
        parentLabel = `<${formsElementOf(parentId)}> (${nameOf(parent)})`;
      } else {
        const tag = intrinsicTag(parent);
        // A component (or control) this rule does not know may render the Fieldset itself.
        if (parentId !== undefined || tag === undefined || tag === 'fieldset') return;
        // The single child of an asChild Fieldset.Root replaces the fieldset, but only a
        // `<fieldset>` child (silent above) is one: a `<div role="group">` is an ordinary parent,
        // and a `<legend>` inside it is a legend of nothing. The Root itself is reported only for a
        // void tag, so there is no double report to avoid.
        parentLabel = `<${tag}>`;
      }

      context.report({
        node: legend.openingElement.name,
        messageId: 'legendOutsideFieldset',
        data: { name: nameOf(legend), parent: parentLabel },
      });
    }

    function checkControls(root: TSESTree.JSXElement): void {
      const { controls } = collectFieldRootContent(root, resolve);
      const certain = controls.filter((control) => control.certain);
      for (const extra of certain.slice(1)) {
        context.report({
          node: extra.element.openingElement.name,
          messageId: 'multipleControls',
          data: { name: nameOf(extra.element) },
        });
      }
    }

    return {
      JSXElement(element) {
        const id = resolve(element);
        if (id === undefined) return;
        if (CONTENT_PARTS.has(id)) checkAsChildTag(element, id);
        if (id === 'Field.Label') checkHtmlFor(element, 'labelHtmlFor');
        if (isToggleLabelId(id)) checkHtmlFor(element, 'toggleLabelHtmlFor');
        if (isToggleRootId(id)) checkToggle(element, id);
        if (isToggleGroupId(id)) checkItemValues(element, id);
        if (id === 'Fieldset.Legend') checkLegend(element);
        if (id === 'Field.Root') checkControls(element);
      },
    };
  },
});
