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
  useFieldCompositeControl,
  useFieldContext,
  useFieldsetContext,
} from './Field/Field';
export type {
  FieldCompositeControl,
  FieldCompositeControlOptions,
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
  CheckboxControl,
  CheckboxGroup,
  CheckboxIndicator,
  CheckboxInput,
  CheckboxLabel,
  CheckboxRoot,
  useCheckboxContext,
  useCheckboxGroupContext,
} from './Checkbox/Checkbox';
export type {
  CheckboxContextValue,
  CheckboxControlProps,
  CheckboxGroupContextValue,
  CheckboxGroupProps,
  CheckboxIndicatorProps,
  CheckboxInputProps,
  CheckboxLabelProps,
  CheckboxRootProps,
} from './Checkbox/Checkbox';

export {
  RadioControl,
  RadioGroup,
  RadioIndicator,
  RadioInput,
  RadioItem,
  RadioLabel,
  useRadioGroupContext,
  useRadioItemContext,
} from './RadioGroup/RadioGroup';
export type {
  RadioControlProps,
  RadioGroupContextValue,
  RadioGroupProps,
  RadioIndicatorProps,
  RadioInputProps,
  RadioItemContextValue,
  RadioItemProps,
  RadioLabelProps,
} from './RadioGroup/RadioGroup';

export {
  SwitchControl,
  SwitchInput,
  SwitchLabel,
  SwitchRoot,
  SwitchThumb,
  useSwitchContext,
} from './Switch/Switch';
export type {
  SwitchContextValue,
  SwitchControlProps,
  SwitchInputProps,
  SwitchLabelProps,
  SwitchRootProps,
  SwitchThumbProps,
} from './Switch/Switch';

export { FormRoot, useFormContext } from './Form/Form';
export type {
  FormActionProps,
  FormContextValue,
  FormOnActionProps,
  FormRootProps,
} from './Form/Form';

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

export {
  clamp,
  createNumberFormatter,
  getNumberSymbols,
  gridPrecision,
  MAX_NUMBER_TEXT_LENGTH,
  parseNumber,
  precisionOf,
  roundToPrecision,
  snapToStep,
} from './number/number';
export type { NumberSuffix, NumberSymbols } from './number/number';

export {
  NumberInput,
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
  useNumberInputContext,
} from './NumberInput/NumberInput';
export type {
  NumberInputContextValue,
  NumberInputInputProps,
  NumberInputRootProps,
  NumberInputStepperProps,
} from './NumberInput/NumberInput';

export {
  Slider,
  SliderRange,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  useSliderContext,
} from './Slider/Slider';
export type {
  SliderContextValue,
  SliderOrientation,
  SliderRangeProps,
  SliderRootProps,
  SliderThumbProps,
  SliderTrackProps,
} from './Slider/Slider';

export {
  SegmentedControl,
  SegmentedControlItem,
  SegmentedControlRoot,
} from './SegmentedControl/SegmentedControl';
export type {
  SegmentedControlItemProps,
  SegmentedControlRootProps,
} from './SegmentedControl/SegmentedControl';

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectRoot,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectViewport,
  useSelectContext,
} from './Select/Select';
export type {
  SelectContentProps,
  SelectContextValue,
  SelectGroupProps,
  SelectIconProps,
  SelectItemIndicatorProps,
  SelectItemProps,
  SelectItemTextProps,
  SelectLabelProps,
  SelectRootProps,
  SelectSeparatorProps,
  SelectTriggerProps,
  SelectValueProps,
  SelectViewportProps,
} from './Select/Select';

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

export {
  composeValidators,
  formDataToObject,
  issuesToErrors,
  schemaFormValidator,
  schemaValidator,
} from './validation/validation';
export type {
  FormDataObject,
  FormDataToObjectOptions,
  FormErrors,
  FormValidator,
  IssuesToErrorsOptions,
  SchemaFormValidator,
  SchemaFormValidatorOptions,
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
