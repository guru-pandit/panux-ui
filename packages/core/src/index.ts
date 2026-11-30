/**
 * @panux-ui/core — headless primitives, hooks, and context.
 *
 * See .claude/context/architecture.md §Layers — every styled component in
 * @panux-ui/react is built on these.
 */
export { Slot, type SlotProps } from './Slot/Slot';
export { Portal, type PortalProps } from './Portal/Portal';
export {
  VisuallyHidden,
  visuallyHiddenStyle,
  type VisuallyHiddenProps,
} from './VisuallyHidden/VisuallyHidden';

export { ActionButton, type ActionButtonProps } from './ActionButton/ActionButton';

export {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  FieldsetDescription,
  FieldsetError,
  FieldsetLegend,
  FieldsetRoot,
  useFieldContext,
  useFieldsetContext,
} from './Field/Field';
export type {
  FieldContextValue,
  FieldControlProps,
  FieldDescriptionProps,
  FieldErrorProps,
  FieldFormSeam,
  FieldHandle,
  FieldLabelProps,
  FieldRootProps,
  FieldsetContextValue,
  FieldsetDescriptionProps,
  FieldsetErrorProps,
  FieldsetLegendProps,
  FieldsetRootProps,
  FieldValidator,
  FieldValidatorContext,
  ValidateOn,
} from './Field/Field';

export {
  getFieldControlAria,
  getFieldStateProps,
  joinIds,
  resolveFieldMessage,
} from './fieldState/fieldState';
export type {
  FieldControlAria,
  FieldControlAriaOptions,
  FieldMessageSources,
  FieldStateOptions,
  FieldStateProps,
  ResolvedFieldMessage,
} from './fieldState/fieldState';

export { getButtonStateProps, shouldBlockClick } from './buttonState/buttonState';
export type { ButtonState, ButtonStateOptions, ButtonStateProps } from './buttonState/buttonState';

export { announce } from './announce/announce';
export type { AnnounceOptions } from './announce/announce';

export { getLayers, isTopLayer, pushLayer } from './layerStack/layerStack';
export type { Layer } from './layerStack/layerStack';

export { useAction } from './useAction/useAction';
export type {
  ActionResult,
  ActionState,
  UseActionOptions,
  UseActionReturn,
} from './useAction/useAction';
export { useControllableState } from './useControllableState/useControllableState';
export type { UseControllableStateProps } from './useControllableState/useControllableState';
export { useDismissable } from './useDismissable/useDismissable';
export type { UseDismissableOptions } from './useDismissable/useDismissable';
export { useFocusTrap } from './useFocusTrap/useFocusTrap';
export type { UseFocusTrapOptions } from './useFocusTrap/useFocusTrap';
export { useScrollLock } from './useScrollLock/useScrollLock';
export type { UseScrollLockOptions } from './useScrollLock/useScrollLock';
export { useMergedRefs } from './useMergedRefs/useMergedRefs';

/** Re-exported for a consistent import surface alongside this package's other hooks. */
export { useId } from 'react';

export { composeValidators, schemaValidator } from './validation/validation';
export type {
  SchemaValidator,
  SchemaValidatorContext,
  SchemaValidatorOptions,
  StandardSchemaIssue,
  StandardSchemaResult,
  StandardSchemaV1Like,
  ValidatorContext,
  ValidatorResult,
} from './validation/validation';

export { invariant, warnOnce } from './warn/warn';
