import type { TSESTree } from '@typescript-eslint/utils';
import { findAttribute, hasSpread, staticStringValue } from './attributes';
import {
  isToggleGroupId,
  isToggleId,
  isToggleInputId,
  isToggleLabelId,
  isToggleRootId,
  toggleCompoundOf,
  type ToggleGroupId,
  type ToggleRootId,
} from './compounds';
import { walkRendered, type FormsResolver } from './fieldTree';
import { intrinsicTag } from './jsx';

export interface ToggleLabelInfo {
  element: TSESTree.JSXElement;
  /** True when the label is certainly rendered whenever the toggle is (no conditional, loop or unknown component on the way). */
  certain: boolean;
}

/** What one toggle root (`Checkbox.Root`, `Radio.Item`, `Switch.Root`) provably holds. */
export interface ToggleContent {
  labels: ToggleLabelInfo[];
  inputs: TSESTree.JSXElement[];
  /**
   * True when something in the root may render a label or an input the rule
   * cannot see: a component the rules do not know, a child expression such as
   * `{children}` or a call, a spread child, or a spread, `children` or
   * `dangerouslySetInnerHTML` attribute on the root itself. A rule that needs
   * the full content stays silent when it is set.
   */
  opaque: boolean;
}

/** True when the root's children may come from somewhere the rule cannot read: a spread, `children` or raw HTML. */
export function hasHiddenChildren(root: TSESTree.JSXElement): boolean {
  return (
    hasSpread(root) ||
    findAttribute(root, 'children') !== undefined ||
    findAttribute(root, 'dangerouslySetInnerHTML') !== undefined
  );
}

/**
 * Collects the label and input parts of one toggle root. A nested root of any
 * toggle compound, a group and a part of another compound belong to a different
 * toggle and are not read. A `Field.Root` or `Fieldset.Root` inside the root
 * is not read either.
 */
export function collectToggleContent(
  root: TSESTree.JSXElement,
  resolve: FormsResolver,
): ToggleContent {
  const content: ToggleContent = { labels: [], inputs: [], opaque: hasHiddenChildren(root) };
  const rootId = resolve(root);
  const compound =
    rootId !== undefined && isToggleId(rootId) ? toggleCompoundOf(rootId) : undefined;

  const opaque = walkRendered(root, (element, certain) => {
    const id = resolve(element);
    if (id !== undefined && isToggleId(id)) {
      if (toggleCompoundOf(id) !== compound || isToggleRootId(id) || isToggleGroupId(id)) {
        return 'stop';
      }
      if (isToggleLabelId(id)) {
        content.labels.push({ element, certain });
        return 'stop';
      }
      if (isToggleInputId(id)) {
        content.inputs.push(element);
        return 'stop';
      }
      return 'descend';
    }
    if (id === 'Field.Root' || id === 'Fieldset.Root') return 'stop';
    if (id !== undefined) return 'uncertain';
    if (intrinsicTag(element) !== undefined) return 'descend';
    return 'opaque';
  });
  content.opaque ||= opaque;
  return content;
}

export interface GroupItemInfo {
  element: TSESTree.JSXElement;
  id: ToggleRootId;
  /** True when the item is certainly rendered whenever the group is. */
  certain: boolean;
}

/**
 * Collects the items (`Checkbox.Root` or `Radio.Item`) a group provably holds.
 * Items of a nested group belong to that group. A component the rules do not
 * know may render more items, so the walk reads its children but marks them
 * not certain; nothing it cannot see is ever counted.
 */
export function collectGroupItems(
  group: TSESTree.JSXElement,
  resolve: FormsResolver,
): GroupItemInfo[] {
  const items: GroupItemInfo[] = [];
  walkRendered(group, (element, certain) => {
    const id = resolve(element);
    if (id !== undefined && isToggleId(id)) {
      if (isToggleRootId(id)) {
        items.push({ element, id, certain });
        return 'stop';
      }
      if (isToggleGroupId(id)) return 'stop';
      return 'uncertain';
    }
    if (id === 'Field.Root') return 'stop';
    if (id === 'Fieldset.Root') return 'descend';
    if (id !== undefined) return 'uncertain';
    if (intrinsicTag(element) !== undefined) return 'descend';
    return 'uncertain';
  });
  return items;
}

/**
 * The value an item submits when it can be read from the file: a static string
 * `value` attribute, or `'on'` for a `Checkbox.Root` with no `value` and no
 * spread (the native default). Undefined when the value is not provable.
 */
export function staticItemValue(item: GroupItemInfo): string | undefined {
  if (hasSpread(item.element)) return undefined;
  const attribute = findAttribute(item.element, 'value');
  if (attribute === undefined) return item.id === 'Checkbox.Root' ? 'on' : undefined;
  return staticStringValue(attribute);
}

export type { ToggleGroupId };
