import { Slot } from '@panux-ui/core/slot';
import { warnOnce } from '@panux-ui/core/warn';
import {
  Children,
  cloneElement,
  forwardRef,
  useId,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx } from '../styles/cx';
import { wireChildren } from '../styles/wireChildren';
import {
  progressIndicatorStyle,
  progressLabelStyle,
  progressRootRecipe,
  progressTrackStyle,
  progressValueTextStyle,
} from './Progress.css';

export type ProgressRootProps = ComponentPropsWithoutRef<'div'> & {
  /**
   * The current value, from min to max. A number is clamped into that range. Null or
   * omitted means the amount is unknown: the bar is indeterminate and carries no
   * aria-valuenow. A value that is not a finite number, or a min that is not below max,
   * also renders indeterminate and logs one development warning.
   */
  value?: number | null;
  /**
   * The value that is zero percent.
   * @default 0
   */
  min?: number;
  /**
   * The value that is one hundred percent. It must be greater than min.
   * @default 100
   */
  max?: number;
  /**
   * Builds the text assistive technology reads (aria-valuetext) and the text shown by a
   * Progress.ValueText with no children. It receives the clamped value and the range.
   * The default is the rounded percentage, for example "40%"; it reads no locale, so
   * pass a function to localise it. It is not called while the bar is indeterminate.
   */
  getValueText?: (value: number, range: { min: number; max: number }) => string;
  /**
   * Bar thickness: sm (0.25rem), md (0.5rem) or lg (0.75rem). The variable
   * --panux-progress-height overrides it.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Indicator colour. Neutral uses the muted text colour and warning the darker warning
   * text step, so the fill keeps 3:1 against the track and the page.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /**
   * Corner radius of the track and the indicator.
   * @default 'full'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * Render onto the single child instead of Progress.Root's own div. The child owns its
   * children, so Progress.Label and Progress.ValueText are not wired for you and no
   * naming warning is logged: name the child with aria-label or aria-labelledby.
   */
  asChild?: boolean;
};

export type ProgressTrackProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Progress.Track's own div element. */
  asChild?: boolean;
};

export type ProgressIndicatorProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Progress.Indicator's own div element. */
  asChild?: boolean;
};

export type ProgressLabelProps = ComponentPropsWithoutRef<'span'> & {
  /** Render onto the single child instead of Progress.Label's own span element. */
  asChild?: boolean;
};

export type ProgressValueTextProps = ComponentPropsWithoutRef<'span'> & {
  /** Render onto the single child instead of Progress.ValueText's own span element. */
  asChild?: boolean;
};

const defaultValueText = (fraction: number): string => `${Math.round(fraction * 100)}%`;

const hasChildren = (node: ReactNode): boolean => Children.toArray(node).length > 0;

interface Wiring {
  labelId: string;
  valueText: string | null;
  found: { label: boolean };
}

// Clones the direct Progress.Label and Progress.ValueText elements (through the shared one-level walk):
// the Label receives an id unless it has one (the Root then names the bar by it) and an empty ValueText
// receives the computed text. Anything else is returned untouched, so a part nested deeper is simply
// not wired (Progress:unnamed then explains it).
function wire(children: ReactNode, wiring: Wiring): ReactNode {
  return wireChildren(children, (child) => {
    if (child.type === ProgressLabel) {
      // Only the first direct Label names the bar; a later one is left as the consumer wrote it.
      if (wiring.found.label) return child;
      wiring.found.label = true;
      const element = child as ReactElement<{ id?: string }>;
      if (element.props.id !== undefined) {
        wiring.labelId = element.props.id;
        return element;
      }
      return cloneElement(element, { id: wiring.labelId });
    }
    if (child.type === ProgressValueText) {
      const element = child as ReactElement<{ children?: ReactNode }>;
      if (wiring.valueText === null || hasChildren(element.props.children)) return element;
      return cloneElement(element, undefined, wiring.valueText);
    }
    return child;
  });
}

// The public unions in ProgressRootProps are hand-declared, not derived via RecipeVariants
// of the recipe (see Progress.css.ts): every derived shape breaks react-docgen-typescript.
/**
 * A progress bar: a div with role progressbar that shows how far a task has got, or, with no
 * value, that it is running. Use it as Progress.Root, with Progress.Track holding a
 * Progress.Indicator, and optionally Progress.Label and Progress.ValueText as direct children
 * of the Root, in any order.
 *
 * The bar always carries aria-valuemin and aria-valuemax; aria-valuenow and aria-valuetext are
 * present only while the value is known. It needs a name: pass aria-label or aria-labelledby, or
 * put a Progress.Label directly inside the Root, which the Root then uses (it gives the label an
 * id and points aria-labelledby at it; an id or aria-labelledby of your own wins). A part nested
 * deeper, in a wrapper element, is not found. A Progress.ValueText with no children shows the
 * value text. An unnamed bar and a value that is out of range each log one development warning.
 *
 * Progress is presentational: the one hook is useId, there is no state, no effect and no context,
 * so no client directive is needed and a Server Component can render it, including with asChild.
 * A part used outside a Root degrades to the default look and does not throw. The component-tier
 * CSS variables are listed below; the Root sets --panux-progress-value inline as a unitless 0 to 1
 * fraction, which the Indicator turns into its inline-size, so it fills from the inline-start
 * edge in either text direction.
 *
 * @dataAttribute data-indeterminate Present, with an empty value, when the value is unknown (null, omitted or invalid).
 * @dataAttribute data-complete Present, with an empty value, when the value has reached max.
 * @cssVariable --panux-progress-track-bg The background of the track.
 * @cssVariable --panux-progress-indicator-bg The fill of the indicator, set by colorScheme.
 * @cssVariable --panux-progress-height The thickness of the track, set by size.
 * @cssVariable --panux-progress-radius The corner radius of the track and the indicator, set by radius.
 * @cssVariable --panux-progress-gap The space between the label row and the track.
 * @cssVariable --panux-progress-font-size The text size of the label and the value text.
 * @cssVariable --panux-progress-value The filled fraction, a unitless number from 0 to 1, written inline by the Root.
 */
export const ProgressRoot = forwardRef<HTMLDivElement, ProgressRootProps>(function ProgressRoot(
  {
    asChild,
    value,
    min = 0,
    max = 100,
    getValueText,
    size,
    colorScheme,
    radius,
    className,
    style,
    children,
    ...props
  },
  ref,
) {
  const labelId = `${useId()}-label`;

  const lo = Number.isFinite(min) ? min : 0;
  const hi = Number.isFinite(max) ? max : 100;
  const rangeValid = lo < hi && Number.isFinite(min) && Number.isFinite(max);
  const numeric = typeof value === 'number' && Number.isFinite(value);
  const determinate = numeric && rangeValid;
  const clamped = determinate ? Math.min(hi, Math.max(lo, value)) : 0;
  const fraction = determinate ? (clamped - lo) / (hi - lo) : 0;
  const valueText = determinate
    ? getValueText
      ? getValueText(clamped, { min: lo, max: hi })
      : defaultValueText(fraction)
    : null;

  if (process.env.NODE_ENV !== 'production' && value != null) {
    if (!numeric || !rangeValid || value < lo || value > hi) {
      warnOnce(
        'Progress:value-out-of-range',
        `Progress received value ${String(value)} with min ${String(min)} and max ${String(max)}. ` +
          'Pass a finite value between min and max, and a min below max: a value outside the range is ' +
          'clamped, and one that is not a finite number (or a range with min >= max) renders indeterminate.',
      );
    }
  }

  const wiring: Wiring = { labelId, valueText, found: { label: false } };
  const content = asChild ? children : wire(children, wiring);
  const named =
    Boolean(props['aria-label']) || Boolean(props['aria-labelledby']) || wiring.found.label;

  if (process.env.NODE_ENV !== 'production' && !asChild && !named) {
    warnOnce(
      'Progress:unnamed',
      'Progress.Root needs an accessible name: pass `aria-label` or `aria-labelledby`, or put a ' +
        '`Progress.Label` directly inside the Root (a label nested in another element is not found).',
    );
  }

  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      ref={ref}
      role="progressbar"
      aria-valuemin={lo}
      aria-valuemax={hi}
      aria-valuenow={determinate ? clamped : undefined}
      aria-valuetext={determinate ? (valueText ?? undefined) : undefined}
      aria-labelledby={wiring.found.label && !props['aria-label'] ? wiring.labelId : undefined}
      data-indeterminate={determinate ? undefined : ''}
      data-complete={determinate && clamped === hi ? '' : undefined}
      className={cx(progressRootRecipe({ size, colorScheme, radius }), className)}
      {...props}
      style={{ ...style, '--panux-progress-value': String(fraction) } as CSSProperties}
    >
      {content}
    </Comp>
  );
});

/**
 * The groove the indicator fills: a div that clips the Progress.Indicator to its rounded shape.
 * Put it inside Progress.Root, with one Progress.Indicator inside it. It is decorative.
 */
export const ProgressTrack = forwardRef<HTMLDivElement, ProgressTrackProps>(function ProgressTrack(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  return <Comp ref={ref} className={cx(progressTrackStyle, className)} {...props} />;
});

/**
 * The filled part of the track: a div whose inline-size is the value fraction, so it fills from
 * the inline-start edge. While the Root is indeterminate it becomes a sweeping segment instead
 * (a static, centred one under reduced motion). It is decorative: the value is carried by the
 * Root's ARIA attributes.
 */
export const ProgressIndicator = forwardRef<HTMLDivElement, ProgressIndicatorProps>(
  function ProgressIndicator({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'div';
    return <Comp ref={ref} className={cx(progressIndicatorStyle, className)} {...props} />;
  },
);

/**
 * The visible name of the bar: a span shown above the track at the inline-start side. As a
 * direct child of Progress.Root (or inside one Fragment) it receives an id and names the bar
 * through aria-labelledby; an id of your own is used as it is.
 */
export const ProgressLabel = forwardRef<HTMLSpanElement, ProgressLabelProps>(function ProgressLabel(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'span';
  return <Comp ref={ref} className={cx(progressLabelStyle, className)} {...props} />;
});

/**
 * The value as text: a span shown above the track at the inline-end side. With no children, as
 * a direct child of Progress.Root (or inside one Fragment), it shows the value text of the bar
 * (for example "40%") and shows nothing while the bar is indeterminate. Give it children to
 * show your own text. It is not read twice: the bar's aria-valuetext already carries the value.
 */
export const ProgressValueText = forwardRef<HTMLSpanElement, ProgressValueTextProps>(
  function ProgressValueText({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'span';
    return <Comp ref={ref} className={cx(progressValueTextStyle, className)} {...props} />;
  },
);

// The compound namespace, so the parts read as Progress.Root, Progress.Track and so on. A plain
// object, not a component. Deliberately a line comment, not a JSDoc block:
// react-docgen-typescript turns a documented export into a props-table entry.
export const Progress = {
  Root: ProgressRoot,
  Track: ProgressTrack,
  Indicator: ProgressIndicator,
  Label: ProgressLabel,
  ValueText: ProgressValueText,
};
