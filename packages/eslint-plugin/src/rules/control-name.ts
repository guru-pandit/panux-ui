import type { TSESTree } from '@typescript-eslint/utils';
import { isFormControlName } from '../utils/components';
import { formsImportTable, type FormsId } from '../utils/compounds';
import { createRule } from '../utils/createRule';
import {
  collectFieldRootContent,
  controlMayNameItself,
  isProvablyEmptyLabel,
} from '../utils/fieldTree';
import { intrinsicTag, walkJsxAncestors } from '../utils/jsx';
import { createPanuxImports } from '../utils/panuxImports';

type MessageIds = 'fieldWithoutLabel' | 'emptyFieldLabel';

/**
 * Reports an `Input` or `Textarea` inside a `Field.Root` that provably gives it
 * no accessible name, and stays silent whenever it cannot prove that from the one
 * file it is linting (policy OQ11).
 *
 * - fieldWithoutLabel: the control's nearest enclosing `Field.Root` in this file
 *   holds no `Field.Label` at all.
 * - emptyFieldLabel: every `Field.Label` it holds is provably empty (no children,
 *   whitespace or blank expressions only, or only `aria-hidden` elements such as
 *   the required indicator).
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
      components: ['input', 'textarea'],
      description:
        'Disallow an Input or Textarea inside a Field.Root that provably has no accessible name: no Field.Label, or only empty ones.',
    },
    messages: {
      fieldWithoutLabel:
        '{{name}} is inside a Field.Root that has no Field.Label, so it has no accessible name. Add a Field.Label with text, or an aria-label or aria-labelledby on the control. A placeholder is not a name.',
      emptyFieldLabel:
        '{{name}} is inside a Field.Root whose Field.Label has no text, so it has no accessible name. Give the Field.Label text, or add an aria-label or aria-labelledby on the control. The required indicator is hidden from assistive technology.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    const imports = createPanuxImports(sourceCode, formsImportTable);
    const resolve = (element: TSESTree.JSXElement): FormsId | undefined =>
      imports.resolveJsxName(element.openingElement.name);

    return {
      JSXElement(element) {
        const id = resolve(element);
        if (id === undefined || !isFormControlName(id)) return;
        if (controlMayNameItself(element)) return;

        const { ancestors } = walkJsxAncestors(element);
        // The nearest Root; a Root further out does not label a control in a nested one.
        const rootIndex = ancestors.findIndex((ancestor) => resolve(ancestor) === 'Field.Root');
        if (rootIndex === -1) return;
        const root = ancestors[rootIndex];
        if (!root) return;
        // A native `<label>` wrapped around the control names it (implicit association), whatever
        // the Root holds: `<Field.Root><label>Email <Input /></label></Field.Root>` is named.
        if (ancestors.slice(0, rootIndex).some((ancestor) => intrinsicTag(ancestor) === 'label')) return;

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
      },
    };
  },
});
