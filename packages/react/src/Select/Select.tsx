import {
  SelectContent as CoreSelectContent,
  SelectGroup as CoreSelectGroup,
  SelectIcon as CoreSelectIcon,
  SelectItem as CoreSelectItem,
  SelectItemIndicator as CoreSelectItemIndicator,
  SelectItemText as CoreSelectItemText,
  SelectLabel as CoreSelectLabel,
  SelectRoot as CoreSelectRoot,
  SelectSeparator as CoreSelectSeparator,
  SelectTrigger as CoreSelectTrigger,
  SelectValue as CoreSelectValue,
  SelectViewport as CoreSelectViewport,
  type SelectContentProps as CoreSelectContentProps,
  type SelectGroupProps as CoreSelectGroupProps,
  type SelectIconProps as CoreSelectIconProps,
  type SelectItemIndicatorProps as CoreSelectItemIndicatorProps,
  type SelectItemProps as CoreSelectItemProps,
  type SelectItemTextProps as CoreSelectItemTextProps,
  type SelectLabelProps as CoreSelectLabelProps,
  type SelectRootProps as CoreSelectRootProps,
  type SelectSeparatorProps as CoreSelectSeparatorProps,
  type SelectTriggerProps as CoreSelectTriggerProps,
  type SelectValueProps as CoreSelectValueProps,
  type SelectViewportProps as CoreSelectViewportProps,
} from '@panux-ui/core/select';
import { forwardRef } from 'react';
import { cx } from '../styles/cx';
import { knownAxisValue } from '../styles/controlHook';
import { ToggleCheckGlyph, ToggleChevronGlyph } from '../styles/toggleGlyphs';
import {
  SELECT_DEFAULTS,
  selectContent,
  selectGroup,
  selectIcon,
  selectItem,
  selectItemIndicator,
  selectItemText,
  selectLabel,
  selectSeparator,
  selectTriggerRecipe,
  selectValue,
  selectViewport,
} from './Select.css';

export type SelectRootProps = CoreSelectRootProps;

export type SelectTriggerProps = CoreSelectTriggerProps & {
  /**
   * Surface treatment of the trigger. Outline is a transparent field with a border. Subtle fills
   * the field with the tint of its colorScheme (a faint accent tint by default) and keeps the
   * border.
   * @default 'outline'
   */
  variant?: 'outline' | 'subtle';
  /**
   * Trigger height, inline padding and type size. The height reads the density-aware control
   * height token and never falls under the minimum target size. The list that opens follows the
   * size: its rows, text and padding take the same step.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius of the trigger, read from the radius tokens. The list follows it (a full radius
   * gives the list the large step, since a pill list would clip its rows).
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * The color of the focus ring, of the hover and open edge, of the highlight mark on the
   * highlighted row, and of the fills of the subtle variant and of the highlighted row. It changes
   * nothing else: an invalid select is always the danger color (its edge, its thicker edge and
   * its focus ring), whatever the scheme. For a custom color set the --panux-select-accent
   * variable on the trigger (and on the list, which is mounted elsewhere in the document).
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
};
export type SelectValueProps = CoreSelectValueProps;
export type SelectIconProps = CoreSelectIconProps;
export type SelectContentProps = CoreSelectContentProps;
export type SelectViewportProps = CoreSelectViewportProps;
export type SelectItemProps = CoreSelectItemProps;
export type SelectItemTextProps = CoreSelectItemTextProps;
export type SelectItemIndicatorProps = CoreSelectItemIndicatorProps;
export type SelectGroupProps = CoreSelectGroupProps;
export type SelectLabelProps = CoreSelectLabelProps;
export type SelectSeparatorProps = CoreSelectSeparatorProps;

/**
 * Owns the state of one custom (non native) select and renders no element of its own, built on the
 * headless select from @panux-ui/core: it provides the value, the open state and the form wiring to
 * Select.Trigger and Select.Content, and renders the hidden native select that carries the value
 * with the form. Because it renders no element, it takes no ref and no DOM props: that is the one
 * documented exception to the ref and DOM props rule. The value is a string ('' is nothing selected)
 * through value, defaultValue and onValueChange, controlled or uncontrolled, and the open state is
 * controlled or uncontrolled the same way through open, defaultOpen and onOpenChange. An
 * uncontrolled select returns to its default when its form resets. The hidden select is rendered
 * by the server with the current value, so a form has it from first paint, and it is what carries
 * name, form, autoComplete, required and the native validity; a browser autofill changes it and the
 * select follows.
 *
 * Use it when the list needs more than a native option can draw (groups with labels, a check on the
 * chosen row, a list that follows the design system, a size or a scheme). For a plain choice on a
 * small screen, NativeSelect is lighter and opens the platform picker. Inside a Field the trigger is
 * the Field's control: the label names it and the description, the error and the validation attach
 * to it. The look is set on Select.Trigger (variant, size, radius, colorScheme) and the list follows.
 * It is server-safe: the styled parts render the headless parts and add only classes.
 *
 * @example
 * <Select.Root name="fruit" defaultValue="apple">
 *   <Select.Trigger aria-label="Fruit">
 *     <Select.Value placeholder="Pick a fruit" />
 *     <Select.Icon />
 *   </Select.Trigger>
 *   <Select.Content>
 *     <Select.Viewport>
 *       <Select.Item value="apple">
 *         <Select.ItemText>Apple</Select.ItemText>
 *         <Select.ItemIndicator />
 *       </Select.Item>
 *     </Select.Viewport>
 *   </Select.Content>
 * </Select.Root>
 */
export function SelectRoot(props: SelectRootProps) {
  return <CoreSelectRoot {...props} />;
}

/**
 * The button that shows the selected value and opens the list: a button with role combobox,
 * carrying the look axes (variant, size, radius, colorScheme) and the token-driven control box. It
 * must be inside Select.Root, otherwise it throws. Focus stays on it while the list is open, and
 * aria-activedescendant names the highlighted row (written after hydration, as aria-controls is). A
 * mouse or pen opens the list on press and a touch on tap. Name it with Field.Label or an
 * aria-label: the shown value is not a name. Inside a Field it registers with the Field, and a
 * blocked form submit focuses it. Read-only keeps it closed while the value still submits. It has
 * no default children: put Select.Value and Select.Icon inside it. With asChild, pass a button.
 *
 * @keyboard Enter => Opens the list with the selected item highlighted; while open, selects the highlighted item and closes.
 * @keyboard Space => Same as Enter, except that it joins the search while a typeahead search is under way.
 * @keyboard ArrowDown => Opens the list; while open, highlights the next enabled item.
 * @keyboard ArrowUp => Opens the list; while open, highlights the previous enabled item.
 * @keyboard Alt+ArrowDown => Same as ArrowDown.
 * @keyboard Alt+ArrowUp => While open, selects the highlighted item and closes.
 * @keyboard Home => Opens the list on the first enabled item; while open, highlights it.
 * @keyboard End => Opens the list on the last enabled item; while open, highlights it.
 * @keyboard PageDown => While open, moves the highlight 10 enabled items down.
 * @keyboard PageUp => While open, moves the highlight 10 enabled items up.
 * @keyboard Escape => Closes the list without changing the value (the topmost layer only).
 * @keyboard Tab => Closes the list without choosing the highlighted item and moves focus on.
 * @keyboard Shift+Tab => Closes the list without choosing the highlighted item and moves focus to the previous focusable element.
 * @keyboard Typeahead => Typing a printable character opens the list on the first item whose text starts with what was typed; while open, it moves the highlight there.
 * @dataAttribute data-state Always present: open while the list is open, otherwise closed.
 * @dataAttribute data-placeholder Present, with an empty value, while nothing is selected.
 * @dataAttribute data-invalid Present, with an empty value, when the select is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the select is required.
 * @dataAttribute data-disabled Present, with an empty value, when the select is disabled, from its own prop, the Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the select is read-only.
 * @cssVariable --panux-select-bg The background color of the trigger.
 * @cssVariable --panux-select-fg The text color of the trigger.
 * @cssVariable --panux-select-placeholder The color of the placeholder text.
 * @cssVariable --panux-select-border-color The resting edge color.
 * @cssVariable --panux-select-radius The corner radius of the trigger.
 * @cssVariable --panux-select-height The trigger height (the minimum target size still applies).
 * @cssVariable --panux-select-padding-inline The inline padding of the trigger.
 * @cssVariable --panux-select-font-size The text size (never under 16px on a coarse pointer). The list follows the trigger size through its own copy of this variable.
 * @cssVariable --panux-select-accent The focus ring, hover edge, open edge and highlight mark color, set by colorScheme. The list has its own copy, set from the trigger scheme.
 * @cssVariable --panux-select-indicator-color The color of the chevron.
 */
export const SelectTrigger = forwardRef<HTMLButtonElement, SelectTriggerProps>(
  function SelectTrigger({ variant, size, radius, colorScheme, className, ...rest }, ref) {
    return (
      <CoreSelectTrigger
        ref={ref}
        {...rest}
        // The reserved internal hook (`data-panux-*`, never part of the documented contract): the kind and
        // the resolved axes. A Field reads it for the label geometry, and the portaled list copies it so
        // it follows the trigger's size, scheme and radius. Each value is a known recipe key or the
        // default, so a loose value cannot add a token. It is Select's own, so it is spread after `rest`.
        data-panux-control={[
          'select',
          knownAxisValue(selectTriggerRecipe.classNames.variants.variant, variant, SELECT_DEFAULTS.variant),
          knownAxisValue(selectTriggerRecipe.classNames.variants.size, size, SELECT_DEFAULTS.size),
          knownAxisValue(
            selectTriggerRecipe.classNames.variants.colorScheme,
            colorScheme,
            SELECT_DEFAULTS.colorScheme,
          ),
          `radius-${knownAxisValue(selectTriggerRecipe.classNames.variants.radius, radius, SELECT_DEFAULTS.radius)}`,
        ].join(' ')}
        className={cx(selectTriggerRecipe({ variant, size, radius, colorScheme }), className)}
      />
    );
  },
);

/**
 * The text of the selected item, or the placeholder while nothing is selected, shown muted. It must
 * be inside Select.Root, otherwise it throws. It is a span that takes the free width of the trigger
 * and truncates a long text with an ellipsis. The text is read from the mounted items, so it
 * appears after hydration: the server HTML has no item to read. children replace the text and are
 * the server-correct path (render the label you already know). With asChild, the child receives the
 * text when it has no children of its own.
 *
 * @dataAttribute data-placeholder Present, with an empty value, while nothing is selected.
 */
export const SelectValue = forwardRef<HTMLSpanElement, SelectValueProps>(function SelectValue(
  { className, ...rest },
  ref,
) {
  return <CoreSelectValue ref={ref} {...rest} className={cx(selectValue, className)} />;
});

/**
 * The decorative mark inside the trigger, drawn as a private chevron glyph unless you pass
 * children: an aria-hidden span, one rem square, at the inline end, in the --panux-select-indicator-color
 * color. The default chevron turns over while the list is open. It must be inside Select.Root,
 * otherwise it throws.
 */
export const SelectIcon = forwardRef<HTMLSpanElement, SelectIconProps>(function SelectIcon(
  { className, children, asChild, ...rest },
  ref,
) {
  return (
    <CoreSelectIcon ref={ref} {...rest} asChild={asChild} className={cx(selectIcon, className)}>
      {asChild ? children : (children ?? <ToggleChevronGlyph />)}
    </CoreSelectIcon>
  );
});

/**
 * The positioned panel that holds the list, drawn as a hairline-framed tray on the popover layer
 * with the medium shadow. It must be inside Select.Root, otherwise it throws. It is mounted after
 * hydration into a portal (the trigger's nearest .panux-ui-theme, else the body), stays mounted
 * while closed (hidden and inert), opens under the trigger (gap sideOffset), flips and shifts at
 * the viewport edge, follows the trigger while the page scrolls, and is at least as wide as the
 * trigger (exactly as wide with matchTriggerWidth). Its height is the smaller of maxHeight (by
 * default eight and a half rows, so a half row hints at more) and the room the viewport has. It
 * follows the trigger's size, color scheme and radius, appears with a short fade (none under reduced
 * motion), and holds a Select.Viewport.
 *
 * @dataAttribute data-state Always present: open while the list is open, otherwise closed.
 * @dataAttribute data-side Which side of the trigger the list is on after any flip: bottom or top.
 * @dataAttribute data-align The alignment along the trigger edge: start, center or end.
 * @cssVariable --panux-select-content-bg The fill of the list.
 * @cssVariable --panux-select-content-border-color The edge color of the list.
 * @cssVariable --panux-select-content-radius The corner radius of the list.
 * @cssVariable --panux-select-content-shadow The shadow of the list.
 * @cssVariable --panux-select-content-padding The space between the list edge and its rows, which the scrollbar sits outside of.
 * @cssVariable --panux-select-content-max-height The tallest the list grows before it scrolls (written by the maxHeight prop; the available height still caps it).
 * @cssVariable --panux-select-trigger-width Read only, written by the positioning layer: the width of the trigger.
 * @cssVariable --panux-select-available-height Read only, written by the positioning layer: the room between the trigger and the viewport edge.
 * @cssVariable --panux-select-available-width Read only, written by the positioning layer: the room between the trigger and the viewport side.
 */
export const SelectContent = forwardRef<HTMLDivElement, SelectContentProps>(function SelectContent(
  { className, ...rest },
  ref,
) {
  return <CoreSelectContent ref={ref} {...rest} className={cx(selectContent, className)} />;
});

/**
 * The scrolling listbox that holds the rows: a div with role listbox, named by the surrounding
 * Field.Label unless you pass aria-label or aria-labelledby. It must be inside Select.Root,
 * otherwise it throws. It is the only element of the list that scrolls, carries the list padding,
 * and stops a wheel scroll from chaining to the page. The highlighted row is brought into view by
 * setting this element's scrollTop, never scrollIntoView, so the page does not scroll.
 */
export const SelectViewport = forwardRef<HTMLDivElement, SelectViewportProps>(function SelectViewport(
  { className, ...rest },
  ref,
) {
  return <CoreSelectViewport ref={ref} {...rest} className={cx(selectViewport, className)} />;
});

/**
 * One choice: a div with role option that selects its value when it is clicked or when the keyboard
 * picks it. It must be inside Select.Root, otherwise it throws. The value is required, unique and
 * not the empty string. A row is never under the minimum target size (44px on a coarse pointer).
 * The highlighted row is drawn with the scheme tint and an inset ring in the scheme color, so it is
 * visible without the tint (hovering a row with a mouse highlights it). The selected row is heavier
 * and shows the check from Select.ItemIndicator. A disabled row is muted and skipped by the keyboard.
 *
 * @dataAttribute data-highlighted Present, with an empty value, while the keyboard or the pointer is on the row.
 * @dataAttribute data-selected Present, with an empty value, while the row is the selected one.
 * @dataAttribute data-disabled Present, with an empty value, when the row is disabled, from its own prop, its group or the select.
 * @cssVariable --panux-select-item-height The minimum height of a row (the minimum target size still applies).
 * @cssVariable --panux-select-item-padding-inline The inline padding of a row.
 * @cssVariable --panux-select-item-highlight-bg The fill of the highlighted row.
 * @cssVariable --panux-select-item-highlight-fg The text color of the highlighted row.
 * @cssVariable --panux-select-item-indicator-color The color of the check on the selected row.
 */
export const SelectItem = forwardRef<HTMLDivElement, SelectItemProps>(function SelectItem(
  { className, ...rest },
  ref,
) {
  return <CoreSelectItem ref={ref} {...rest} className={cx(selectItem, className)} />;
});

/**
 * The text of a row and the source of its textValue (what typeahead matches and Select.Value
 * shows). It must be inside Select.Item, otherwise it throws. It takes the free width of the row and
 * truncates a long text with an ellipsis.
 */
export const SelectItemText = forwardRef<HTMLSpanElement, SelectItemTextProps>(
  function SelectItemText({ className, ...rest }, ref) {
    return <CoreSelectItemText ref={ref} {...rest} className={cx(selectItemText, className)} />;
  },
);

/**
 * The mark of the selected row, drawn as a private check glyph unless you pass children: an
 * aria-hidden span, one rem square, at the inline end of the row, rendered only while the row is
 * selected. It must be inside Select.Item, otherwise it throws.
 */
export const SelectItemIndicator = forwardRef<HTMLSpanElement, SelectItemIndicatorProps>(
  function SelectItemIndicator({ className, children, asChild, ...rest }, ref) {
    return (
      <CoreSelectItemIndicator
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(selectItemIndicator, className)}
      >
        {asChild ? children : (children ?? <ToggleCheckGlyph />)}
      </CoreSelectItemIndicator>
    );
  },
);

/**
 * A labelled set of rows: a div with role group, named by its Select.Label. It must be inside
 * Select.Root, otherwise it throws. disabled disables every row in it. It paints nothing itself.
 *
 * @dataAttribute data-disabled Present, with an empty value, when the group is disabled, from its own prop or the select.
 */
export const SelectGroup = forwardRef<HTMLDivElement, SelectGroupProps>(function SelectGroup(
  { className, ...rest },
  ref,
) {
  return <CoreSelectGroup ref={ref} {...rest} className={cx(selectGroup, className)} />;
});

/**
 * The heading of a group, drawn small, muted and in capitals, aligned with the row text. It must be
 * inside Select.Group, otherwise it throws. It is not a row: it cannot be highlighted or chosen.
 */
export const SelectLabel = forwardRef<HTMLDivElement, SelectLabelProps>(function SelectLabel(
  { className, ...rest },
  ref,
) {
  return <CoreSelectLabel ref={ref} {...rest} className={cx(selectLabel, className)} />;
});

/**
 * A rule between rows: an aria-hidden div drawn as a hairline border (so forced colors keep it).
 * It must be inside Select.Root, otherwise it throws. The separator role is not allowed inside a
 * listbox, so it is hidden from assistive technology.
 */
export const SelectSeparator = forwardRef<HTMLDivElement, SelectSeparatorProps>(
  function SelectSeparator({ className, ...rest }, ref) {
    return <CoreSelectSeparator ref={ref} {...rest} className={cx(selectSeparator, className)} />;
  },
);

// The compound namespace, so the parts read as Select.Root, Select.Trigger and so on. A plain
// object, not a component, and deliberately a line comment so the props-table generator gives it no
// entry.
export const Select = {
  Root: SelectRoot,
  Trigger: SelectTrigger,
  Value: SelectValue,
  Icon: SelectIcon,
  Content: SelectContent,
  Viewport: SelectViewport,
  Item: SelectItem,
  ItemText: SelectItemText,
  ItemIndicator: SelectItemIndicator,
  Group: SelectGroup,
  Label: SelectLabel,
  Separator: SelectSeparator,
};
