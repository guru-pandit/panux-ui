'use client';

import {
  cloneElement,
  forwardRef,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  RadioGroup,
  RadioInput,
  RadioItem,
  RadioLabel,
  useRadioGroupContext,
  type RadioGroupProps,
  type RadioItemProps,
} from '../RadioGroup/RadioGroup';
import { resolveStreamedChild } from '../Slot/streamedChild';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import { warnOnce } from '../warn/warn';

const START_VARIABLE = '--panux-segmented-control-indicator-start';
const SIZE_VARIABLE = '--panux-segmented-control-indicator-size';

/**
 * Places the indicator over the checked item. Reads the geometry (never in
 * render) and writes two CSS variables and the `data-measured` attribute
 * through the DOM, so a resize costs no React render. With no checked item, or
 * an item that has no box (hidden), the variables and the attribute are removed
 * so the styled layer falls back to its static fill.
 */
function placeIndicator(
  root: HTMLElement,
  indicator: HTMLElement,
  orientation: 'horizontal' | 'vertical',
): void {
  const checked = root.querySelector<HTMLElement>('[data-checked]');
  const rootRect = root.getBoundingClientRect();
  const itemRect = checked?.getBoundingClientRect();
  const size = itemRect ? (orientation === 'vertical' ? itemRect.height : itemRect.width) : 0;
  if (!itemRect || size <= 0) {
    indicator.removeAttribute('data-measured');
    indicator.style.removeProperty(START_VARIABLE);
    indicator.style.removeProperty(SIZE_VARIABLE);
    return;
  }
  let start: number;
  if (orientation === 'vertical') {
    start = itemRect.top - rootRect.top - root.clientTop;
  } else if (getComputedStyle(root).direction === 'rtl') {
    // The inline-start edge is the right one: measure from it, never from the physical left.
    const endBorder = root.offsetWidth - root.clientWidth - root.clientLeft;
    start = rootRect.right - itemRect.right - endBorder;
  } else {
    start = itemRect.left - rootRect.left - root.clientLeft;
  }
  indicator.style.setProperty(START_VARIABLE, `${start}px`);
  indicator.style.setProperty(SIZE_VARIABLE, `${size}px`);
  indicator.setAttribute('data-measured', '');
}

type SegmentedControlIndicatorProps = Omit<ComponentPropsWithoutRef<'span'>, 'children'>;

/**
 * The sliding highlight behind the checked item: an `aria-hidden` `<span>` the
 * Root renders by itself, so consumers never write it, and which measures
 * against its parent, the Root (a child's layout effect runs before the
 * parent's ref is attached, so the parent element is read from the DOM). After mount (a layout
 * effect, nothing runs on the server) and again on every resize of the Root or
 * the checked item and when web fonts finish loading, it measures the checked
 * item against the Root from the inline-start edge (the Root's computed
 * direction decides which physical edge that is; the block edge is used when
 * the orientation is vertical) and writes `--panux-segmented-control-indicator-start`
 * and `--panux-segmented-control-indicator-size` through the CSSOM, then sets
 * `data-measured`. Until it has measured, `data-measured` is absent and the
 * styled layer shows its static fill on the checked item instead.
 */
const SegmentedControlIndicator = forwardRef<HTMLSpanElement, SegmentedControlIndicatorProps>(
  function SegmentedControlIndicator(rest, ref) {
    const group = useRadioGroupContext('SegmentedControlIndicator');
    const own = useRef<HTMLSpanElement | null>(null);
    const merged = useMergedRefs<HTMLSpanElement>(ref, own);
    const orientation = group.orientation;

    // The latest measuring closure. It is assigned in a layout effect (never in render) that runs before the effects below read it.
    const measure = useRef<() => void>(() => undefined);
    useLayoutEffect(() => {
      measure.current = () => {
        const root = own.current?.parentElement;
        if (root && own.current) placeIndicator(root, own.current, orientation);
      };
    });

    const observer = useRef<ResizeObserver | null>(null);
    const observed = useRef<Element | null>(null);

    useLayoutEffect(() => {
      let alive = true;
      const remeasure = () => {
        if (alive) measure.current();
      };
      if (typeof ResizeObserver !== 'undefined') {
        observer.current = new ResizeObserver(remeasure);
        if (own.current?.parentElement) observer.current.observe(own.current.parentElement);
      }
      // A web font changes the item widths after the first paint.
      const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
      void fonts?.ready?.then(remeasure);
      fonts?.addEventListener?.('loadingdone', remeasure);
      return () => {
        alive = false;
        observer.current?.disconnect();
        observer.current = null;
        observed.current = null;
        fonts?.removeEventListener?.('loadingdone', remeasure);
      };
    }, []);

    // After every render: the checked item or the orientation may have changed, and a layout read here costs no state.
    useLayoutEffect(() => {
      measure.current();
      const checked = own.current?.parentElement?.querySelector('[data-checked]') ?? null;
      if (observer.current && checked !== observed.current) {
        if (observed.current) observer.current.unobserve(observed.current);
        if (checked) observer.current.observe(checked);
        observed.current = checked;
      }
    });

    return <span ref={merged} {...rest} aria-hidden="true" data-panux-segmented-control-indicator="" />;
  },
);

export interface SegmentedControlRootProps extends RadioGroupProps {
  /**
   * The direction the items are laid out in, exposed as `data-orientation`. The
   * indicator measures along it. Arrow keys follow the browser's native radio
   * navigation in reading order.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical';
}

/**
 * A single-choice control drawn as joined segments. It renders the core
 * `RadioGroup` (a `<div role="radiogroup">`, so the value, `name`, form
 * participation, Field wiring, read-only and keyboard behaviour are that
 * component's, through one shared context) plus the internal sliding
 * indicator, which it adds by itself. The state is `value` / `defaultValue`
 * (empty: nothing selected) / `onValueChange`, controlled or uncontrolled.
 * Arrow keys move and select between the enabled items (the native radio
 * behaviour: they wrap, skip disabled items, and there is no Home or End). It
 * carries the Field attributes, `data-orientation`, `aria-invalid` and
 * `aria-readonly` of the group. With `asChild` the single child element is the
 * radiogroup instead of the `<div>`, and the indicator is added inside it.
 */
export const SegmentedControlRoot = forwardRef<HTMLDivElement, SegmentedControlRootProps>(
  function SegmentedControlRoot({ orientation = 'horizontal', asChild, children: given, ...rest }, ref) {
    // A child that a Server Component is still streaming in (a client navigation) is waited for: read as "not an element" it would be wrapped in a Fragment, which then takes the radiogroup role and the ref.
    const children = asChild ? resolveStreamedChild(given) : given;
    // With asChild the indicator goes INSIDE the child (the radiogroup element), so it still measures against its parent.
    // The cloneElement here and in Item, the technique of Slider.Root asChild: Slot only merges props and cannot add a child.
    const content =
      asChild && isValidElement(children) ? (
        cloneElement(
          children as ReactElement<{ children?: ReactNode }>,
          undefined,
          (children as ReactElement<{ children?: ReactNode }>).props.children,
          <SegmentedControlIndicator />,
        )
      ) : (
        <>
          {children}
          <SegmentedControlIndicator />
        </>
      );
    return (
      <RadioGroup ref={ref} {...rest} asChild={asChild} orientation={orientation}>
        {content}
      </RadioGroup>
    );
  },
);

export interface SegmentedControlItemProps extends Omit<RadioItemProps, 'children'> {
  /** The visible content of the segment: text, or an icon (then give `aria-label`). With `asChild` it is the single child element, whose own children are the content. */
  children?: ReactNode;
  /** The accessible name of an icon-only segment, set on the native radio. */
  'aria-label'?: string;
  /** The id of an element that names an icon-only segment, set on the native radio. */
  'aria-labelledby'?: string;
}

/**
 * One segment: a `<span>` holding a native radio (visually hidden by the
 * styled layer, never removed) and the label that carries `children`, so a
 * click anywhere on the segment selects it. It must be rendered inside
 * `SegmentedControl.Root`, otherwise it throws. `value` is required and unique.
 * It carries `data-checked` and `data-disabled`. With `asChild` the single child element is the segment instead of the `<span>`. A segment with no text and no
 * `aria-label` warns in development (`SegmentedControl:item-no-name`).
 */
export const SegmentedControlItem = forwardRef<HTMLSpanElement, SegmentedControlItemProps>(
  function SegmentedControlItem(
    { children: given, asChild, 'aria-label': ariaLabel, 'aria-labelledby': labelledBy, ...rest },
    ref,
  ) {
    const children = asChild ? resolveStreamedChild(given) : given;
    const inputRef = useRef<HTMLInputElement | null>(null);
    const labelRef = useRef<HTMLLabelElement | null>(null);

    useEffect(() => {
      if (process.env.NODE_ENV === 'production') return;
      const input = inputRef.current;
      const label = labelRef.current;
      if (!input || !label) return;
      if (input.getAttribute('aria-label')?.trim() || input.getAttribute('aria-labelledby')) return;
      if (label.textContent?.trim()) return;
      if (label.querySelector('img[alt]:not([alt=""]), svg[aria-label], svg title')) return;
      warnOnce(
        'SegmentedControl:item-no-name',
        'A SegmentedControl.Item has no text and no `aria-label`, so its radio has no accessible name. Give the item text, or `aria-label` for an icon-only item.',
      );
    }, [ariaLabel, labelledBy, children]);

    const input = <RadioInput ref={inputRef} aria-label={ariaLabel} aria-labelledby={labelledBy} />;
    // With asChild the child element becomes the segment's span and its own children are the label content.
    if (asChild && isValidElement(children)) {
      const child = children as ReactElement<{ children?: ReactNode }>;
      return (
        <RadioItem ref={ref} {...rest} asChild>
          {cloneElement(
            child,
            undefined,
            input,
            <RadioLabel ref={labelRef}>{child.props.children}</RadioLabel>,
          )}
        </RadioItem>
      );
    }
    return (
      <RadioItem ref={ref} {...rest}>
        {input}
        <RadioLabel ref={labelRef}>{children}</RadioLabel>
      </RadioItem>
    );
  },
);

// The compound namespace, so the parts read as SegmentedControl.Root and
// SegmentedControl.Item. A plain object, not a component. The indicator is internal.
export const SegmentedControl = {
  Root: SegmentedControlRoot,
  Item: SegmentedControlItem,
};
