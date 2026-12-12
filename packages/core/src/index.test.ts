import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import {
  ActionButton,
  announce,
  clamp,
  createNumberFormatter,
  getNumberSymbols,
  gridPrecision,
  roundToPrecision,
  NumberInput,
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
  parseNumber,
  precisionOf,
  snapToStep,
  SegmentedControl,
  SegmentedControlItem,
  SegmentedControlRoot,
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
  Slider,
  SliderRange,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  useSliderContext,
  CheckboxControl,
  CheckboxGroup,
  CheckboxIndicator,
  CheckboxInput,
  CheckboxLabel,
  CheckboxRoot,
  composeValidators,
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
  formDataToObject,
  FormRoot,
  getButtonStateProps,
  getFieldControlAria,
  getFieldStateProps,
  getLayers,
  invariant,
  isTopLayer,
  issuesToErrors,
  joinIds,
  Portal,
  pushLayer,
  RadioControl,
  RadioGroup,
  RadioIndicator,
  RadioInput,
  RadioItem,
  RadioLabel,
  resolveFieldMessage,
  schemaFormValidator,
  schemaValidator,
  shouldBlockClick,
  Slot,
  SwitchControl,
  SwitchInput,
  SwitchLabel,
  SwitchRoot,
  SwitchThumb,
  useAction,
  useCheckboxContext,
  useCheckboxGroupContext,
  useControllableState,
  useDismissable,
  useFieldContext,
  useFieldsetContext,
  useFocusTrap,
  useFormContext,
  useId,
  useMergedRefs,
  useNumberInputContext,
  useRadioGroupContext,
  useRadioItemContext,
  useScrollLock,
  useSwitchContext,
  VisuallyHidden,
  warnOnce,
} from './index';

describe('@panux-ui/core barrel', () => {
  it('re-exports every primitive and hook', () => {
    expect(typeof Slot).toBe('object'); // forwardRef component
    expect(typeof Portal).toBe('function');
    expect(typeof VisuallyHidden).toBe('object'); // forwardRef component
    expect(typeof ActionButton).toBe('object'); // forwardRef component
    expect(typeof getButtonStateProps).toBe('function');
    for (const part of [FieldRoot, FieldLabel, FieldDescription, FieldError, FieldControl, FieldsetRoot, FieldsetDescription, FieldsetError, FieldsetLegend]) {
      expect(typeof part).toBe('object'); // forwardRef components
    }
    for (const part of [
      CheckboxRoot,
      CheckboxInput,
      CheckboxControl,
      CheckboxIndicator,
      CheckboxLabel,
      CheckboxGroup,
      RadioGroup,
      RadioItem,
      RadioInput,
      RadioControl,
      RadioIndicator,
      RadioLabel,
      SwitchRoot,
      SwitchInput,
      SwitchControl,
      SwitchThumb,
      SwitchLabel,
      NumberInputRoot,
      NumberInputInput,
      NumberInputIncrement,
      NumberInputDecrement,
      SliderRoot,
      SliderTrack,
      SliderRange,
      SliderThumb,
      SegmentedControlRoot,
      SegmentedControlItem,
      SelectTrigger,
      SelectValue,
      SelectIcon,
      SelectContent,
      SelectViewport,
      SelectItem,
      SelectItemText,
      SelectItemIndicator,
      SelectGroup,
      SelectLabel,
      SelectSeparator,
    ]) {
      expect(typeof part).toBe('object'); // forwardRef components
    }
    expect(typeof SelectRoot).toBe('function'); // Select.Root renders no element, so it has no ref and is a plain function component
    for (const hook of [useCheckboxContext, useCheckboxGroupContext, useRadioGroupContext, useRadioItemContext, useSwitchContext, useNumberInputContext, useSliderContext, useSelectContext]) {
      expect(typeof hook).toBe('function');
    }
    expect(Object.keys(NumberInput)).toEqual(['Root', 'Input', 'Increment', 'Decrement']);
    expect(Object.keys(Slider)).toEqual(['Root', 'Track', 'Range', 'Thumb']);
    expect(Object.keys(SegmentedControl)).toEqual(['Root', 'Item']);
    expect(Object.keys(Select)).toEqual(['Root', 'Trigger', 'Value', 'Icon', 'Content', 'Viewport', 'Item', 'ItemText', 'ItemIndicator', 'Group', 'Label', 'Separator']);
    expect(typeof FormRoot).toBe('object'); // forwardRef component
    expect(typeof useFormContext).toBe('function');
    expect(typeof FieldFormContext).toBe('object');
    expect(typeof useFieldContext).toBe('function');
    expect(typeof useFieldsetContext).toBe('function');
    expect(typeof getFieldStateProps).toBe('function');
    expect(typeof getFieldControlAria).toBe('function');
    expect(typeof joinIds).toBe('function');
    expect(typeof resolveFieldMessage).toBe('function');
    expect(typeof shouldBlockClick).toBe('function');
    expect(typeof announce).toBe('function');
    for (const helper of [clamp, createNumberFormatter, getNumberSymbols, gridPrecision, parseNumber, precisionOf, roundToPrecision, snapToStep]) {
      expect(typeof helper).toBe('function');
    }
    expect(typeof schemaValidator).toBe('function');
    expect(typeof composeValidators).toBe('function');
    expect(typeof schemaFormValidator).toBe('function');
    expect(typeof issuesToErrors).toBe('function');
    expect(typeof formDataToObject).toBe('function');
    expect(typeof pushLayer).toBe('function');
    expect(typeof isTopLayer).toBe('function');
    expect(typeof getLayers).toBe('function');
    expect(typeof useAction).toBe('function');
    expect(typeof useControllableState).toBe('function');
    expect(typeof useDismissable).toBe('function');
    expect(typeof useFocusTrap).toBe('function');
    expect(typeof useMergedRefs).toBe('function');
    expect(typeof useScrollLock).toBe('function');
    expect(typeof useId).toBe('function');
    expect(typeof invariant).toBe('function');
    expect(typeof warnOnce).toBe('function');
  });
});

/**
 * Bidirectional guard for the per-primitive subpath convention documented in
 * .claude/context/api-conventions.md §Package Export Conventions: every
 * primitive directory under src/ must have a matching `exports` subpath in
 * package.json, and every subpath in package.json must resolve back to a real
 * source file. Mirrors packages/react/src/index.test.ts.
 *
 * kebabCase is duplicated (deliberately, not imported) from tsup.config.ts's
 * own copy: that file is a build-time script, not part of the published
 * package, so the two can't share a module. This test independently
 * re-derives the names and fails if the exports map drifts from src/.
 */
function kebabCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

const srcDir = resolve(__dirname);

describe('package.json exports <-> src/ subpath convention', () => {
  const primitiveDirs = readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  const exportsMap = (pkg as { exports: Record<string, unknown> }).exports;

  it.each(primitiveDirs)('src/%s has a matching package.json exports subpath', (dir) => {
    expect(exportsMap).toHaveProperty(`./${kebabCase(dir)}`);
  });

  const subpathEntries = Object.entries(exportsMap).filter(
    ([key]) => key !== '.' && key !== './package.json',
  );

  it('has no subpath entries beyond the primitive directories (no orphans)', () => {
    const expected = primitiveDirs.map((dir) => `./${kebabCase(dir)}`).sort();
    const actual = subpathEntries.map(([key]) => key).sort();
    expect(actual).toEqual(expected);
  });

  it.each(subpathEntries)(
    'exports[%s] resolves to a real source file and nested import/require conditions with their own types',
    (subpath, value) => {
      const dir = primitiveDirs.find((d) => `./${kebabCase(d)}` === subpath);
      if (!dir) throw new Error(`no src/ directory maps to ${subpath}`);
      const sourceFile = ['.tsx', '.ts']
        .map((ext) => resolve(srcDir, dir, `${dir}${ext}`))
        .find((f) => existsSync(f));
      expect(sourceFile, `src/${dir}/${dir}.ts(x) does not exist`).toBeDefined();

      const name = subpath.replace('./', '');
      expect(value).toEqual({
        import: { types: `./dist/${name}.d.ts`, default: `./dist/${name}.js` },
        require: { types: `./dist/${name}.d.cts`, default: `./dist/${name}.cjs` },
      });
      expect(Object.keys(value as object)).toEqual(['import', 'require']);
    },
  );

  it('keeps the barrel and the package.json entry in the documented shape', () => {
    expect(exportsMap['.']).toEqual({
      import: { types: './dist/index.d.ts', default: './dist/index.js' },
      require: { types: './dist/index.d.cts', default: './dist/index.cjs' },
    });
    expect(exportsMap['./package.json']).toBe('./package.json');
  });
});
