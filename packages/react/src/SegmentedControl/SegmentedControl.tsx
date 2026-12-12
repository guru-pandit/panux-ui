import {
  SegmentedControlItem as CoreSegmentedControlItem,
  SegmentedControlRoot as CoreSegmentedControlRoot,
  type SegmentedControlItemProps as CoreSegmentedControlItemProps,
  type SegmentedControlRootProps as CoreSegmentedControlRootProps,
} from '@panux-ui/core/segmented-control';
import { forwardRef } from 'react';
import { cx } from '../styles/cx';
import { segmentedControlItem, segmentedControlRecipe } from './SegmentedControl.css';

export type SegmentedControlRootProps = CoreSegmentedControlRootProps & {
  /**
   * The look of the track and of the sliding block. Solid is the subtle surface with a block
   * filled in the scheme color and its readable mark. Outline is the page canvas with a block
   * that is a light tint of the scheme color, drawn with a scheme-colored edge and the default
   * text color.
   * @default 'solid'
   */
  variant?: 'solid' | 'outline';
  /**
   * The strip height, the text size and so the segment width. The height follows the density, and
   * every segment keeps the minimum target size whatever the step.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius of the strip, read from the radius tokens. The block and the segments take the
   * same radius less the padding, so the corners stay concentric.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * The color of the block, of the focus ring and of the block edge. An invalid group is always the
   * danger edge whatever the scheme. For a custom color set the --panux-segmented-control-accent
   * variable (and --panux-segmented-control-indicator-fg for the text on it).
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
};
export type SegmentedControlItemProps = CoreSegmentedControlItemProps;

/**
 * A single-choice control drawn as joined segments, built on the headless segmented control from
 * @panux-ui/core: a div with role radiogroup that holds one SegmentedControl.Item per choice, and a
 * block that slides under the checked one. The state is value, defaultValue (none when omitted: no
 * segment is selected for you) and onValueChange, controlled or uncontrolled, and an uncontrolled
 * control returns to its default when its form resets. Every segment holds a real native radio, so
 * the value submits with the form under name, the group is one tab stop, the arrow keys move and
 * select, and a disabled segment is skipped. Inside a Field the group is the Field's control: the
 * Field label names it, and the description, the error and the validation attach to it.
 *
 * Use it for one choice among a few short options that are all visible at once (a view, a unit, a
 * period). Several independent on and off choices are toggle buttons, and a switch between panels
 * of content is tabs. Give the group an accessible name through Field.Label or aria-label. An
 * icon-only segment needs aria-label on its SegmentedControl.Item.
 *
 * It is server-safe: the styled parts render the headless parts and add only classes. The block is
 * placed after mount by two custom properties the headless layer writes, and until then the checked
 * segment paints its own fill, so the server HTML is already right and nothing shifts. A wide Root
 * (give it a width through className) shares the width equally between its segments; a vertical one
 * stacks them. There are no style props: change the look through variant, size, radius and
 * colorScheme, or through the CSS variables below, set on the Root.
 *
 * @example
 * <SegmentedControl.Root name="view" defaultValue="list" aria-label="View">
 *   <SegmentedControl.Item value="list">List</SegmentedControl.Item>
 *   <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
 * </SegmentedControl.Root>
 *
 * @dataAttribute data-orientation Always present: horizontal or vertical.
 * @dataAttribute data-invalid Present, with an empty value, when the group is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the group is required.
 * @dataAttribute data-disabled Present, with an empty value, when the group is disabled, from its own prop, the Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the group is read-only.
 * @dataAttribute data-measured Present, with an empty value, on the internal sliding block (the aria-hidden span inside the Root) once its position and size have been measured after mount; absent in the server HTML and while the group has no checked segment, when the checked segment paints its own fill.
 * @cssVariable --panux-segmented-control-bg The track fill.
 * @cssVariable --panux-segmented-control-border-color The track edge color.
 * @cssVariable --panux-segmented-control-radius The corner radius of the track.
 * @cssVariable --panux-segmented-control-height The minimum height of a horizontal strip.
 * @cssVariable --panux-segmented-control-padding The space between the track edge and the segments, which the block sits in.
 * @cssVariable --panux-segmented-control-gap The space between two segments.
 * @cssVariable --panux-segmented-control-font-size The text size of the segments.
 * @cssVariable --panux-segmented-control-accent The block edge, the focus ring, and the block fill of the solid look.
 * @cssVariable --panux-segmented-control-indicator-bg The fill of the sliding block.
 * @cssVariable --panux-segmented-control-indicator-fg The text color of the checked segment.
 * @cssVariable --panux-segmented-control-item-fg The text color of an unchecked segment.
 * @keyboard Tab => Moves focus into the group, to the selected segment or the first one.
 * @keyboard ArrowRight => Selects and focuses the next segment in reading order, wrapping at the end (native browser behavior).
 * @keyboard ArrowLeft => Selects and focuses the previous segment in reading order, wrapping at the start (native browser behavior).
 * @keyboard ArrowDown => Selects and focuses the next segment, wrapping at the end (native browser behavior).
 * @keyboard ArrowUp => Selects and focuses the previous segment, wrapping at the start (native browser behavior).
 * @keyboard Space => Selects the focused segment.
 * @keyboard Shift+Tab => Moves focus out of the group to the previous focusable element (native browser behavior).
 */
export const SegmentedControlRoot = forwardRef<HTMLDivElement, SegmentedControlRootProps>(
  function SegmentedControlRoot({ variant, size, radius, colorScheme, className, ...rest }, ref) {
    return (
      <CoreSegmentedControlRoot
        ref={ref}
        {...rest}
        className={cx(segmentedControlRecipe({ variant, size, radius, colorScheme }), className)}
      />
    );
  },
);

/**
 * One segment: a span that holds a native radio, visually hidden but laid over the whole segment so
 * a click anywhere selects it, and the label that carries children (text, an icon, or both). It must
 * be inside SegmentedControl.Root, otherwise it throws, and its value is required and unique in the
 * group. A segment that is only an icon needs aria-label, which names the radio; a segment with no
 * text and no aria-label warns in development. The segment is never under the minimum target size.
 *
 * @dataAttribute data-checked Present, with an empty value, while this segment is selected.
 * @dataAttribute data-disabled Present, with an empty value, when the segment is disabled, from its own prop, the group, the Field or a disabled Fieldset.
 * @dataAttribute data-invalid Present, with an empty value, when the group is invalid.
 * @dataAttribute data-readonly Present, with an empty value, when the group is read-only.
 */
export const SegmentedControlItem = forwardRef<HTMLSpanElement, SegmentedControlItemProps>(
  function SegmentedControlItem({ className, ...rest }, ref) {
    return (
      <CoreSegmentedControlItem ref={ref} {...rest} className={cx(segmentedControlItem, className)} />
    );
  },
);

// The compound namespace, so the parts read as SegmentedControl.Root and SegmentedControl.Item. A
// plain object, not a component, and deliberately a line comment so the props-table generator gives
// it no entry. The sliding indicator is internal and not a part.
export const SegmentedControl = {
  Root: SegmentedControlRoot,
  Item: SegmentedControlItem,
};
