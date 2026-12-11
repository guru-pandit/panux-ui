import {
  SliderRange as CoreSliderRange,
  SliderRoot as CoreSliderRoot,
  SliderThumb as CoreSliderThumb,
  SliderTrack as CoreSliderTrack,
  type SliderRangeProps as CoreSliderRangeProps,
  type SliderRootProps as CoreSliderRootProps,
  type SliderThumbProps as CoreSliderThumbProps,
  type SliderTrackProps as CoreSliderTrackProps,
} from '@panux-ui/core/slider';
import { forwardRef } from 'react';
import { cx } from '../styles/cx';
import { sliderRange, sliderRecipe, sliderThumb, sliderTrack } from './Slider.css';

export type SliderRootProps = CoreSliderRootProps & {
  /**
   * Thumb and track size. The thumb is 1, 1.25 or 1.5 rem square and the track 4, 6 or 8 px thick;
   * the press area never falls under the minimum target size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius of the track, read from the radius tokens. The thumb takes half of it, so it stays
   * a square-ish rounded rectangle.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * The color of the range, the thumb and the focus ring. An invalid slider is always the danger
   * color, whatever the scheme. For a custom color set the --panux-slider-accent variable, which moves
   * all three together.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
};
export type SliderTrackProps = CoreSliderTrackProps;
export type SliderRangeProps = CoreSliderRangeProps;
export type SliderThumbProps = CoreSliderThumbProps;

/**
 * Owns the state of one slider and holds its parts, built on the headless slider from
 * @panux-ui/core: a control that picks a number, or a range of two, by dragging a thumb along a
 * track or by keyboard. It renders a div that holds Slider.Track (with Slider.Range inside it) and
 * one or two Slider.Thumb parts. The value is a number array, controlled with value and
 * onValueChange or uncontrolled with defaultValue, and an uncontrolled slider returns to its default
 * when its form resets. onValueCommit fires once when a drag ends or a key changes a value. With two
 * values the Root is a group and the two thumbs never cross; each thumb then needs its own
 * aria-label. Inside a Field a single thumb is the Field's control: the label, the description, the
 * error and the validation attach to it.
 *
 * Each thumb is a real, visually hidden range input, so the keyboard, form submission and screen
 * readers work natively; the styled bar, fill and thumb follow its value. It is server-safe: the
 * styled parts render the headless parts and add only classes, and the position of each part is an
 * inline custom property written by the headless layer. The look axes (size, radius, colorScheme)
 * are props of Slider.Root and reach the other parts through inherited CSS variables. There is no
 * variant: a slider has one look.
 *
 * Make a vertical slider with orientation="vertical"; its length is the --panux-slider-length
 * variable (12rem by default). The component-tier CSS variables are --panux-slider-track-size,
 * -track-bg, -track-border-color, -range-bg, -thumb-size, -thumb-bg, -thumb-border-color, -radius,
 * -accent and -length; set them on the Root. See Slider.css.ts.
 *
 * @example
 * <Slider.Root defaultValue={[40]} aria-label="Volume">
 *   <Slider.Track>
 *     <Slider.Range />
 *   </Slider.Track>
 *   <Slider.Thumb aria-label="Volume" />
 * </Slider.Root>
 *
 * @dataAttribute data-orientation The direction the value grows in, horizontal or vertical.
 * @dataAttribute data-dragging Present, with an empty value, while a pointer drag is in progress.
 * @dataAttribute data-invalid Present, with an empty value, when the slider is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the slider is required, from its own required prop or from the surrounding Field.
 * @dataAttribute data-disabled Present, with an empty value, when the slider is disabled, from its own disabled prop, the surrounding Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the slider is read-only, from its own readOnly prop or from the surrounding Field.
 * @cssVariable --panux-slider-track-size The thickness of the track.
 * @cssVariable --panux-slider-track-bg The track background color.
 * @cssVariable --panux-slider-track-border-color The track edge color.
 * @cssVariable --panux-slider-range-bg The fill color of the range.
 * @cssVariable --panux-slider-thumb-size The edge length of the square thumb.
 * @cssVariable --panux-slider-thumb-bg The thumb fill color.
 * @cssVariable --panux-slider-thumb-border-color The thumb edge color.
 * @cssVariable --panux-slider-radius The corner radius of the track (the thumb takes half).
 * @cssVariable --panux-slider-accent The focus ring color and the default for the range and thumb fill, set by colorScheme.
 * @cssVariable --panux-slider-length The length of a vertical slider.
 */
export const SliderRoot = forwardRef<HTMLDivElement, SliderRootProps>(function SliderRoot(
  { size, radius, colorScheme, className, ...rest },
  ref,
) {
  return (
    <CoreSliderRoot
      ref={ref}
      {...rest}
      className={cx(sliderRecipe({ size, radius, colorScheme }), className)}
    />
  );
});

/**
 * The bar the thumbs travel along, and the pointer surface: a press on it moves the nearest thumb
 * to that point and starts a drag. Its press area is as tall as the minimum target size (as wide
 * when vertical) even though the bar is thin, and it keeps the page scroll on the other axis
 * (touch-action pan-y, pan-x when vertical). Put Slider.Range inside it. It must be inside
 * Slider.Root, otherwise it throws.
 *
 * @dataAttribute data-orientation The direction the value grows in, horizontal or vertical.
 */
export const SliderTrack = forwardRef<HTMLDivElement, SliderTrackProps>(function SliderTrack(
  { className, ...rest },
  ref,
) {
  return <CoreSliderTrack ref={ref} {...rest} className={cx(sliderTrack, className)} />;
});

/**
 * The filled part of the track: from the start of the track to the thumb for one value, between
 * the two thumbs for a range. It never animates: it follows the pointer at once. It must be inside
 * Slider.Root, otherwise it throws.
 *
 * @dataAttribute data-orientation The direction the value grows in, horizontal or vertical.
 */
export const SliderRange = forwardRef<HTMLDivElement, SliderRangeProps>(function SliderRange(
  { className, ...rest },
  ref,
) {
  return <CoreSliderRange ref={ref} {...rest} className={cx(sliderRange, className)} />;
});

/**
 * One thumb: a square-ish rounded rectangle that holds a visually hidden native range input, which
 * is the slider for the keyboard and assistive technology. The first Slider.Thumb is the first
 * value and the second is the second. aria-label, aria-labelledby, aria-describedby and id go on the
 * input; every other prop and the ref go on the thumb element. The element is positioned, centred on
 * its value so that a thumb at the minimum or the maximum sits flush with the track ends, and it
 * never animates its position. The focus ring shows when the input inside has focus. It must be
 * inside Slider.Root, otherwise it throws.
 *
 * The arrow keys work in a vertical slider as well: Right and Left follow the reading direction, so
 * the native input never moves itself. In a range, Home and End stop at the neighbouring thumb.
 *
 * @keyboard ArrowRight => Increases the value by step (decreases it in an RTL context: arrows follow the visual direction; also works in a vertical slider).
 * @keyboard ArrowLeft => Decreases the value by step (increases it in an RTL context; also works in a vertical slider).
 * @keyboard ArrowUp => Increases the value by step.
 * @keyboard ArrowDown => Decreases the value by step.
 * @keyboard PageUp => Increases the value by largeStep.
 * @keyboard PageDown => Decreases the value by largeStep.
 * @keyboard Home => Sets the value to min, or to the other thumb's value plus minStepsBetweenThumbs for the upper thumb of a range.
 * @keyboard End => Sets the value to max, or to the other thumb's value minus minStepsBetweenThumbs for the lower thumb of a range.
 * @keyboard Tab => Moves focus to the next thumb or out of the slider (native browser behavior).
 * @dataAttribute data-orientation The direction the value grows in, horizontal or vertical.
 * @dataAttribute data-dragging Present, with an empty value, while this thumb is being dragged.
 * @dataAttribute data-invalid Present, with an empty value, when the slider is invalid.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the slider is required.
 * @dataAttribute data-disabled Present, with an empty value, when the slider is disabled.
 * @dataAttribute data-readonly Present, with an empty value, when the slider is read-only.
 */
export const SliderThumb = forwardRef<HTMLDivElement, SliderThumbProps>(function SliderThumb(
  { className, ...rest },
  ref,
) {
  return <CoreSliderThumb ref={ref} {...rest} className={cx(sliderThumb, className)} />;
});

// The compound namespace, so the parts read as Slider.Root, Slider.Track, Slider.Range and
// Slider.Thumb. A plain object, not a component, and deliberately a line comment so the props-table
// generator gives it no entry.
export const Slider = {
  Root: SliderRoot,
  Track: SliderTrack,
  Range: SliderRange,
  Thumb: SliderThumb,
};
