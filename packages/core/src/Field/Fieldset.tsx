import {
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  type ComponentPropsWithoutRef,
  type Ref,
} from 'react';
import { joinIds } from '../fieldState/fieldState';
import { Slot } from '../Slot/Slot';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import {
  FieldsetContext,
  GROUP_STATE_KEYS,
  liftOwned,
  useCounter,
  useRequiredFieldsetContext,
  type FieldsetInternalContextValue,
} from './FieldContext';

/** The two attributes a group part carries: a group is not an input, so it has no required, read-only or validating state. */
function groupState(invalid: boolean, disabled: boolean) {
  return {
    'data-invalid': invalid ? '' : undefined,
    'data-disabled': disabled ? '' : undefined,
  } as const;
}

export interface FieldsetRootProps extends ComponentPropsWithoutRef<'fieldset'> {
  /**
   * Disables every control inside, through context and, for a native
   * `<fieldset>`, through the browser too. A Fieldset inside a disabled
   * Fieldset is disabled as well. The controls inside the first legend are
   * exempt, as in HTML.
   */
  disabled?: boolean;
  /** Marks the group invalid: `data-invalid` on the group, and `Fieldset.Error` renders. There is no `aria-invalid` on a group. */
  invalid?: boolean;
  /**
   * Render the single child element in place of the `<fieldset>`. The group
   * state still reaches the controls through context, but the child gets no
   * implicit group role from a legend: give it `role="group"`. A
   * `Fieldset.Legend` still names the group, through `aria-labelledby` that
   * appears after hydration.
   */
  asChild?: boolean;
}

/**
 * A group of related fields. It renders a `<fieldset>` (or its single child
 * with `asChild`), so the legend names the group natively, and it carries
 * `data-disabled` and `data-invalid` (exactly these two; no `aria-invalid`: a
 * group is not an input). Its `aria-describedby` lists the consumer's ids, then
 * the description, then the error. When the group is not a native
 * `<fieldset>` with a native `<legend>` (an `asChild` root, or a legend
 * rendered through `asChild` as another element), it also gets
 * `aria-labelledby` pointing at the legend, which appears after hydration like
 * the description's link. Its `disabled` (its own OR the surrounding
 * Fieldset's) and `invalid` reach the parts and the Fields inside through
 * context, including with `asChild`. With `asChild`, the data attributes the
 * group owns are Fieldset's, not the child's, and the child's own
 * `aria-describedby` and `aria-labelledby` are kept in front of the group's.
 */
export const FieldsetRoot = forwardRef<HTMLFieldSetElement, FieldsetRootProps>(
  function FieldsetRoot(
    {
      disabled: disabledProp,
      invalid: invalidProp,
      asChild,
      children,
      'aria-describedby': describedByProp,
      'aria-labelledby': labelledByProp,
      ...rest
    },
    ref,
  ) {
    const baseId = useId();
    const outer = useContext(FieldsetContext);
    const [hasDescription, registerDescription] = useCounter();
    const [hasError, registerError] = useCounter();
    const [hasLegend, registerAnyLegend] = useCounter();
    const [hasForeignLegend, registerForeignLegend] = useCounter();
    const disabled = Boolean(disabledProp || outer?.disabled);
    const invalid = Boolean(invalidProp);

    const registerLegend = useCallback(
      (native: boolean) => {
        const unregisterAny = registerAnyLegend();
        const unregisterForeign = native ? undefined : registerForeignLegend();
        return () => {
          unregisterAny();
          unregisterForeign?.();
        };
      },
      [registerAnyLegend, registerForeignLegend],
    );

    const value = useMemo<FieldsetInternalContextValue>(
      () => ({
        ids: {
          legend: `${baseId}-legend`,
          description: `${baseId}-description`,
          error: `${baseId}-error`,
        },
        disabled,
        invalid,
        registerDescription,
        registerError,
        registerLegend,
      }),
      [baseId, disabled, invalid, registerDescription, registerError, registerLegend],
    );

    // A native fieldset names itself from its first native legend; anything else needs the explicit reference.
    const nameFromLegend = hasLegend && (asChild || hasForeignLegend);
    const owned = asChild
      ? liftOwned(children, ['aria-describedby', 'aria-labelledby', ...GROUP_STATE_KEYS])
      : { children, lifted: {} as Record<string, unknown> };
    const liftedDescribedBy = owned.lifted['aria-describedby'];
    const liftedLabelledBy = owned.lifted['aria-labelledby'];

    const Comp = asChild ? Slot : 'fieldset';
    return (
      <FieldsetContext.Provider value={value}>
        <Comp
          ref={ref}
          {...rest}
          {...groupState(invalid, disabled)}
          aria-describedby={joinIds(
            typeof liftedDescribedBy === 'string' ? liftedDescribedBy : undefined,
            describedByProp,
            hasDescription && value.ids.description,
            hasError && value.ids.error,
          )}
          aria-labelledby={joinIds(
            typeof liftedLabelledBy === 'string' ? liftedLabelledBy : undefined,
            labelledByProp,
            nameFromLegend && value.ids.legend,
          )}
          disabled={asChild ? undefined : disabled}
        >
          {owned.children}
        </Comp>
      </FieldsetContext.Provider>
    );
  },
);

export interface FieldsetLegendProps extends ComponentPropsWithoutRef<'legend'> {
  /** Render the single child element in place of the `<legend>`. */
  asChild?: boolean;
}

/**
 * The name of the group. It renders a `<legend>` and must be rendered inside
 * `Fieldset.Root`, otherwise it throws. Like the browser's own first legend
 * child it is exempt from the group's `disabled`: Fields rendered inside it
 * see the group as enabled. HTML exempts only the first `<legend>` child of the
 * fieldset, which is all this part can know, so render one legend per group.
 * With `asChild` the exemption applies only when the child is itself a
 * `<legend>`; any other element is not exempt, as in the browser. Its `id` is
 * the group's, a consumer `id` is replaced, and the data attributes it carries
 * are Fieldset's own.
 */
export const FieldsetLegend = forwardRef<HTMLLegendElement, FieldsetLegendProps>(
  function FieldsetLegend({ asChild, children, ...rest }, ref) {
    const fieldset = useRequiredFieldsetContext('Fieldset.Legend');
    const own = useRef<HTMLElement | null>(null);
    const merged = useMergedRefs<HTMLLegendElement>(ref, own as Ref<HTMLLegendElement>);
    const { registerLegend } = fieldset;
    useLayoutEffect(
      () => (own.current ? registerLegend(own.current.tagName === 'LEGEND') : undefined),
      [registerLegend, asChild],
    );

    const exempts = !asChild || (isValidElement(children) && children.type === 'legend');
    const exempt = useMemo<FieldsetInternalContextValue>(
      () => ({ ...fieldset, disabled: false }),
      [fieldset],
    );
    const owned = asChild
      ? liftOwned(children, ['id', ...GROUP_STATE_KEYS])
      : { children };
    const Comp = asChild ? Slot : 'legend';
    return (
      <FieldsetContext.Provider value={exempts ? exempt : fieldset}>
        <Comp
          ref={merged}
          {...rest}
          {...groupState(fieldset.invalid, fieldset.disabled)}
          id={fieldset.ids.legend}
        >
          {owned.children}
        </Comp>
      </FieldsetContext.Provider>
    );
  },
);

export interface FieldsetDescriptionProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * Help text for the group, referenced by the group's `aria-describedby`. It
 * renders a `<div>` and must be rendered inside `Fieldset.Root`, otherwise it
 * throws. Its `id` is the group's, a consumer `id` is replaced.
 */
export const FieldsetDescription = forwardRef<HTMLDivElement, FieldsetDescriptionProps>(
  function FieldsetDescription({ asChild, children, ...rest }, ref) {
    const fieldset = useRequiredFieldsetContext('Fieldset.Description');
    const { registerDescription } = fieldset;
    useLayoutEffect(() => registerDescription(), [registerDescription]);
    const owned = asChild
      ? liftOwned(children, ['id', ...GROUP_STATE_KEYS])
      : { children };
    const Comp = asChild ? Slot : 'div';
    return (
      <Comp
        ref={ref}
        {...rest}
        {...groupState(fieldset.invalid, fieldset.disabled)}
        id={fieldset.ids.description}
      >
        {owned.children}
      </Comp>
    );
  },
);

export interface FieldsetErrorProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * The error message of the group. It renders its children only while the
 * group is `invalid`, and nothing otherwise, and it must be rendered inside
 * `Fieldset.Root`, otherwise it throws. It is not a live region. Its `id` is
 * the group's, a consumer `id` is replaced.
 */
export const FieldsetError = forwardRef<HTMLDivElement, FieldsetErrorProps>(function FieldsetError(
  { asChild, children, ...rest },
  ref,
) {
  const fieldset = useRequiredFieldsetContext('Fieldset.Error');
  const { registerError } = fieldset;
  const show = fieldset.invalid;
  useLayoutEffect(() => (show ? registerError() : undefined), [show, registerError]);
  if (!show) return null;
  const owned = asChild ? liftOwned(children, ['id', ...GROUP_STATE_KEYS]) : { children };
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      ref={ref}
      {...rest}
      {...groupState(fieldset.invalid, fieldset.disabled)}
      id={fieldset.ids.error}
    >
      {owned.children}
    </Comp>
  );
});
