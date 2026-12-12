import type { TSESTree } from '@typescript-eslint/utils';
import { isFormControlName } from '../utils/components';
import {
  formsImportTable,
  isToggleGroupId,
  isNamedPartRootId,
  isToggleRootId,
  toggleCompoundOf,
  type FormsId,
  type ToggleRootId,
  type NamedPartRootId,
} from '../utils/compounds';
import { collectValueControlContent, hasNonSingleLiteralValue } from '../utils/controlTree';
import { createRule } from '../utils/createRule';
import {
  collectFieldRootContent,
  controlMayNameItself,
  isProvablyEmptyLabel,
} from '../utils/fieldTree';
import { intrinsicTag, walkJsxAncestors } from '../utils/jsx';
import { createPanuxImports } from '../utils/panuxImports';
import { asChildValue } from '../utils/attributes';
import { collectToggleContent } from '../utils/toggleTree';

type MessageIds =
  'fieldWithoutLabel' | 'emptyFieldLabel' | 'toggleWithoutName' | 'emptyToggleLabel';

/**
 * Reports an `Input`, `Textarea`, `NativeSelect`, `NumberInput.Root`, a single-thumb
 * `Slider.Root`, `Select.Root`, `SegmentedControl.Root`, `Checkbox.Group` or `Radio.Group` inside a
 * `Field.Root` that provably gives it no accessible name, and a `Checkbox`,
 * `Radio` or `Switch` that provably has none, and stays silent whenever it cannot
 * prove that from the one file it is linting (policy OQ11).
 *
 * - fieldWithoutLabel: the control's nearest enclosing `Field.Root` in this file
 *   holds no `Field.Label` at all. The control is an `Input`, a `Textarea` or a
 *   group of toggles or a `SegmentedControl.Root`, which a Field names with
 *   `aria-labelledby`, a `NativeSelect`, or the Root of a `NumberInput`, of a single-thumb
 *   `Slider` or of a `Select` (its `NumberInput.Input`, `Slider.Thumb` or `Select.Trigger` is the
 *   control the Field label follows; `Select.Root` renders no element, so only its Trigger can carry
 *   an `aria-label`, an `aria-labelledby` or an `id`). A range Slider (a literal value
 *   array that is not one number, more than one `Slider.Thumb`, or a thumb that is not
 *   certainly rendered, as in a `.map`) is silent: its thumb count is a runtime value.
 * - emptyFieldLabel: every `Field.Label` it holds is provably empty (no children,
 *   whitespace or blank expressions only, or only `aria-hidden` elements such as
 *   the required indicator).
 * - toggleWithoutName: a `Checkbox.Root`, `Radio.Item` or `Switch.Root` whose
 *   content is fully visible in this file (no component the rules do not know, no
 *   spread or child expression) and that has no label of its own, no name on its
 *   Input and, for a single Checkbox or Switch that is the control of a
 *   `Field.Root`, no Field label either. A `Field.Label` names only that single
 *   control; the items of a `Checkbox.Group` or `Radio.Group` are named by their own
 *   label, because the Field names the group.
 * - emptyToggleLabel: the same, but every label that could name it is provably empty.
 *
 * A single Checkbox or Switch outside any Field and group is not reported (a
 * caller's Field.Root may name it, as for a standalone `Input`), and neither is a
 * toggle inside a component the rules do not know, one wrapped by an intrinsic
 * `<label>`, one with an `asChild` Root, or one whose Input has a spread, an `id`
 * or an `aria-label`, `aria-labelledby` or `title` that is not provably empty.
 *
 * Silent when the control has a spread attribute, an `asChild` that is not
 * provably off, an `id`, or an `aria-label`, `aria-labelledby` or `title` that
 * is not provably empty; when an intrinsic `<label>` element encloses the control
 * between it and the Root (a wrapping native label names the control, as in HTML);
 * when anything in the Root is a component the rules do
 * not know, a child expression such as `{children}` or a call, or a spread
 * child (it may render a label); and when the control is not provably inside the
 * Root in this file (a render prop or an element held in a variable). A label in
 * a nested `Field.Root` belongs to that Root and is not counted.
 *
 * Honest limit: an `Input` outside any Field is never reported. A caller's
 * `Field.Root` may reach it through context, so a standalone control is not
 * provably unnamed; the development warning `FieldControl:no-name` covers it at
 * run time, placeholder-only included.
 */
export const controlName = createRule<[], MessageIds>({
  name: 'control-name',
  meta: {
    type: 'problem',
    docs: {
      components: [
        'input',
        'textarea',
        'checkbox',
        'radio',
        'switch',
        'native-select',
        'number-input',
        'slider',
        'segmented-control',
        'select',
      ],
      description:
        'Disallow an Input, Textarea, NativeSelect, NumberInput, single-thumb Slider, Select, SegmentedControl or group of toggles inside a Field.Root, and a Checkbox, Radio or Switch, that provably has no accessible name: no label, or only empty ones.',
    },
    messages: {
      fieldWithoutLabel:
        '{{name}} is inside a Field.Root that has no Field.Label, so it has no accessible name. Add a Field.Label with text, or an aria-label or aria-labelledby on the control. A placeholder is not a name.',
      emptyFieldLabel:
        '{{name}} is inside a Field.Root whose Field.Label has no text, so it has no accessible name. Give the Field.Label text, or add an aria-label or aria-labelledby on the control. The required indicator is hidden from assistive technology.',
      toggleWithoutName:
        "{{name}} has no accessible name, so a screen reader announces an unnamed {{kind}}. Add a {{label}} with text inside it, or an aria-label or aria-labelledby on its {{input}}. A Field.Label names only a single Checkbox or Switch that is the Field's control, never an item of a group.",
      emptyToggleLabel:
        '{{name}} has no accessible name: every label that could name it has no text. Give the {{label}} text, or add an aria-label or aria-labelledby on its {{input}}. The required indicator is hidden from assistive technology.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    const imports = createPanuxImports(sourceCode, formsImportTable);
    const resolve = (element: TSESTree.JSXElement): FormsId | undefined =>
      imports.resolveJsxName(element.openingElement.name);

    /**
     * True when a NumberInput, Slider or Select Root provably has exactly the one control part the
     * Field label follows and that part does not name itself; false (silent) otherwise.
     */
    function valueControlIsUnnamed(element: TSESTree.JSXElement, id: NamedPartRootId): boolean {
      if (id === 'Slider.Root' && hasNonSingleLiteralValue(element)) return false;
      const content = collectValueControlContent(element, id, resolve);
      if (content.opaque) return false;
      const [only, ...more] = content.parts;
      // No part (field-parts reports that), or several: a range Slider, or an unusual second Input.
      if (!only || more.length > 0 || !only.certain) return false;
      return !controlMayNameItself(only.element);
    }

    function checkFieldControl(element: TSESTree.JSXElement, id: FormsId): void {
      if (controlMayNameItself(element)) return;
      if (isNamedPartRootId(id) && !valueControlIsUnnamed(element, id)) return;

      const { ancestors } = walkJsxAncestors(element);
      // The nearest Root; a Root further out does not label a control in a nested one.
      const rootIndex = ancestors.findIndex((ancestor) => resolve(ancestor) === 'Field.Root');
      if (rootIndex === -1) return;
      const root = ancestors[rootIndex];
      if (!root) return;
      // A native `<label>` wrapped around the control names it (implicit association), whatever
      // the Root holds: `<Field.Root><label>Email <Input /></label></Field.Root>` is named.
      if (ancestors.slice(0, rootIndex).some((ancestor) => intrinsicTag(ancestor) === 'label'))
        return;

      const content = collectFieldRootContent(root, resolve);
      if (content.opaque) return;

      let messageId: MessageIds;
      if (content.labels.length === 0) messageId = 'fieldWithoutLabel';
      else if (content.labels.every(isProvablyEmptyLabel)) messageId = 'emptyFieldLabel';
      else return;

      context.report({
        node: element.openingElement.name,
        messageId,
        data: { name: sourceCode.getText(element.openingElement.name) },
      });
    }

    /**
     * Where a toggle's name can come from besides its own parts: the nearest `Field.Root`
     * when the toggle is a single Checkbox or Switch that is that Field's control, and
     * `'item'` for an item of a group (`Radio.Item`, or a Checkbox in a `Checkbox.Group`),
     * which only its own label names. `undefined` when the file does not say (a standalone
     * toggle, a component the rules do not know, a wrapping native label): silent.
     */
    function nameSource(
      element: TSESTree.JSXElement,
      id: ToggleRootId,
    ): TSESTree.JSXElement | 'item' | undefined {
      let field: TSESTree.JSXElement | undefined;
      let grouped = id === 'Radio.Item';
      for (const ancestor of walkJsxAncestors(element).ancestors) {
        const ancestorId = resolve(ancestor);
        if (ancestorId === 'Field.Root') {
          field = ancestor;
          break;
        }
        if (ancestorId !== undefined && isToggleGroupId(ancestorId)) {
          grouped = true;
          break;
        }
        const tag = intrinsicTag(ancestor);
        // A component the rules do not know may render a label, a Field or a group around it.
        if (ancestorId === undefined && tag === undefined) return undefined;
        // A native label around the toggle names its input by implicit association.
        if (tag === 'label') return undefined;
      }
      if (grouped) return 'item';
      return field;
    }

    function checkToggle(element: TSESTree.JSXElement, id: ToggleRootId): void {
      // `asChild` hands the Root's element to its child, which may be the `<label>`.
      if (asChildValue(element) !== false) return;
      const content = collectToggleContent(element, resolve);
      if (content.opaque || content.inputs.length === 0) return;
      if (content.inputs.some(controlMayNameItself)) return;
      const own = content.labels.map((label) => label.element);
      if (own.some((label) => !isProvablyEmptyLabel(label))) return;

      const source = nameSource(element, id);
      if (source === undefined) return;
      let labels = own;
      if (source !== 'item') {
        const field = collectFieldRootContent(source, resolve);
        if (field.opaque) return;
        labels = [...field.labels, ...own];
        if (labels.some((label) => !isProvablyEmptyLabel(label))) return;
      }

      const compound = toggleCompoundOf(id);
      context.report({
        node: element.openingElement.name,
        messageId: labels.length === 0 ? 'toggleWithoutName' : 'emptyToggleLabel',
        data: {
          name: sourceCode.getText(element.openingElement.name),
          kind:
            compound === 'Radio' ? 'radio button' : compound === 'Switch' ? 'switch' : 'checkbox',
          label: `${compound}.Label`,
          input: `${compound}.Input`,
        },
      });
    }

    return {
      JSXElement(element) {
        const id = resolve(element);
        if (id === undefined) return;
        if (
          isFormControlName(id) ||
          isToggleGroupId(id) ||
          isNamedPartRootId(id) ||
          id === 'SegmentedControl.Root'
        ) {
          checkFieldControl(element, id);
        } else if (isToggleRootId(id)) checkToggle(element, id);
      },
    };
  },
});
