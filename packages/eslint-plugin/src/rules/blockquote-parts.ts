import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/createRule';
import { blockquoteImportTable, elementOf, partNameOf, type PartId } from '../utils/compounds';
import { asChildValue } from '../utils/attributes';
import { intrinsicTag, meaningfulChildren, walkJsxAncestors } from '../utils/jsx';
import { createPanuxImports } from '../utils/panuxImports';

type MessageIds = 'captionOutsideRoot' | 'asChildTagMismatch';

/**
 * Reports provable misuse of the Blockquote parts and stays silent whenever it
 * cannot prove the misuse from the one file it is linting (policy OQ11).
 *
 * Edge cases, all decided by that policy:
 *
 * - Fragments, conditional and logical expressions, arrays, type assertions and
 *   `.map` callbacks are transparent: a part in any of them is judged by the
 *   element they sit in.
 * - captionOutsideRoot: judged by the nearest enclosing JSX element. A
 *   lowercase element other than `figure`, or a Content or Caption without
 *   `asChild`, is reported even when it is returned from a helper, because a
 *   figcaption in such a parent is invalid whatever the caller does. A component
 *   this rule does not know is silent (it may render the Root). The single
 *   child of an `asChild` Root stands in for the figure. A Caption whose tree is
 *   held in a variable, passed as an argument or otherwise handed off with no
 *   enclosing element is silent.
 * - asChildTagMismatch: only for `asChild` or `asChild={true}` with exactly one
 *   JSX element child whose lowercase tag differs from the part's element. A
 *   capitalised, hyphenated or member-expression child is unknown and silent, and
 *   so is `asChild` when a spread after it may override it.
 * - Names are resolved through imports from `@panux-ui/react` and its subpaths
 *   (named, aliased, namespace); a non-Panux `Blockquote` is ignored.
 */
export const blockquoteParts = createRule<[], MessageIds>({
  name: 'blockquote-parts',
  meta: {
    type: 'problem',
    docs: {
      components: ['blockquote'],
      description:
        'Disallow provable misuse of Blockquote.Root, Blockquote.Content and Blockquote.Caption: a Caption that is not a child of a Root, and an asChild child whose tag does not match the part.',
    },
    messages: {
      captionOutsideRoot:
        '{{name}} renders a <figcaption>, which is only valid as a child of a <figure>. Make it a direct child of Blockquote.Root; its parent here is {{parent}}.',
      asChildTagMismatch:
        "{{name}} with asChild renders onto its child, so the child should be a <{{expected}}> to keep the part's semantics, but it is a <{{actual}}>.",
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    const imports = createPanuxImports(sourceCode, blockquoteImportTable);

    function partOf(element: TSESTree.JSXElement): PartId | undefined {
      return imports.resolveJsxName(element.openingElement.name);
    }

    function checkAsChild(element: TSESTree.JSXElement, id: PartId): void {
      if (asChildValue(element) !== true) return;
      const children = meaningfulChildren(element);
      const [only] = children;
      if (children.length !== 1 || only?.type !== AST_NODE_TYPES.JSXElement) return;
      const actual = intrinsicTag(only);
      const expected = elementOf(id);
      if (actual === undefined || actual === expected) return;
      context.report({
        node: only.openingElement.name,
        messageId: 'asChildTagMismatch',
        data: { name: sourceCode.getText(element.openingElement.name), expected, actual },
      });
    }

    function checkCaption(element: TSESTree.JSXElement): void {
      const { ancestors } = walkJsxAncestors(element);
      const parent = ancestors[0];
      if (!parent) return;

      const parentPart = partOf(parent);
      let parentLabel: string;
      if (parentPart) {
        if (partNameOf(parentPart) === 'Root') return;
        // Content and Caption: a figcaption inside either is never a child of a
        // figure, unless asChild swaps the element, which this rule cannot judge.
        if (asChildValue(parent) !== false) return;
        parentLabel = `<${elementOf(parentPart)}> (${sourceCode.getText(parent.openingElement.name)})`;
      } else {
        const tag = intrinsicTag(parent);
        // A component this rule does not know may render the Root itself.
        if (tag === undefined || tag === 'figure') return;
        // The single child of an asChild Root stands in for the figure; the Root
        // is reported for a wrong tag, so the Caption is not reported twice.
        const grand = parent.parent;
        if (grand?.type === AST_NODE_TYPES.JSXElement) {
          const grandPart = partOf(grand);
          if (grandPart && partNameOf(grandPart) === 'Root' && asChildValue(grand) === true) return;
        }
        parentLabel = `<${tag}>`;
      }

      context.report({
        node: element.openingElement.name,
        messageId: 'captionOutsideRoot',
        data: { name: sourceCode.getText(element.openingElement.name), parent: parentLabel },
      });
    }

    return {
      JSXElement(element) {
        const id = partOf(element);
        if (!id) return;
        checkAsChild(element, id);
        if (partNameOf(id) === 'Caption') checkCaption(element);
      },
    };
  },
});
