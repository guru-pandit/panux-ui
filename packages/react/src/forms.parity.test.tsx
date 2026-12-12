import {
  CheckboxControl as CoreCheckboxControl,
  CheckboxGroup as CoreCheckboxGroup,
  CheckboxInput as CoreCheckboxInput,
  CheckboxRoot as CoreCheckboxRoot,
} from '@panux-ui/core/checkbox';
import {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  type FieldFormSeam,
  type FieldHandle,
} from '@panux-ui/core/field';
import {
  getFieldControlAria,
  getFieldStateProps,
  joinIds,
  type FieldStateOptions,
} from '@panux-ui/core/field-state';
import {
  RadioControl as CoreRadioControl,
  RadioGroup as CoreRadioGroup,
  RadioInput as CoreRadioInput,
  RadioItem as CoreRadioItem,
} from '@panux-ui/core/radio-group';
import {
  SwitchControl as CoreSwitchControl,
  SwitchInput as CoreSwitchInput,
  SwitchRoot as CoreSwitchRoot,
  SwitchThumb as CoreSwitchThumb,
} from '@panux-ui/core/switch';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import {
  CheckboxControl as ReactCheckboxControl,
  CheckboxGroup as ReactCheckboxGroup,
  CheckboxIndicator as ReactCheckboxIndicator,
  CheckboxInput as ReactCheckboxInput,
  CheckboxRoot as ReactCheckboxRoot,
} from './Checkbox/Checkbox';
import { FieldRoot as ReactFieldRoot } from './Field/Field';
import { FieldsetLegend, FieldsetRoot } from './Fieldset/Fieldset';
import { FormRoot as ReactFormRoot } from './Form/Form';
import { Input } from './Input/Input';
import { SegmentedControl } from './SegmentedControl/SegmentedControl';
import {
  SelectContent,
  SelectIcon,
  SelectItem,
  SelectItemText,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from './Select/Select';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from './Slider/Slider';
import { NativeSelect } from './NativeSelect/NativeSelect';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
} from './NumberInput/NumberInput';
import {
  RadioControl as ReactRadioControl,
  RadioGroup as ReactRadioGroup,
  RadioIndicator as ReactRadioIndicator,
  RadioInput as ReactRadioInput,
  RadioItem as ReactRadioItem,
} from './Radio/Radio';
import {
  SwitchControl as ReactSwitchControl,
  SwitchInput as ReactSwitchInput,
  SwitchRoot as ReactSwitchRoot,
  SwitchThumb as ReactSwitchThumb,
} from './Switch/Switch';
import { Textarea } from './Textarea/Textarea';
import { coreElementsRendered } from './test-utils';

/**
 * Forms parity harness (.claude/context/testing-strategy.md, "Forms guards").
 *
 * Every Forms control (Input, Textarea, and any later one) is the same thing under
 * the styling: core's `FieldControl`. This file runs ONE state matrix against every
 * registered control and asserts, per row, that what the control puts on the page
 * is exactly what core's `getFieldStateProps` and `getFieldControlAria` produce for
 * the state that row describes: the `data-*` set (no more, no less), `aria-invalid`,
 * the `aria-describedby` tokens, the native `disabled`, `required` and `readOnly`
 * attributes, `validity.customError` mirroring the validator message, and the value.
 * A second block asserts that a control given its state as props is identical to the
 * same control inside a Field that carries the state.
 *
 * REGISTERING A CONTROL (Steps 6 and 8 do exactly this, in one place): add an entry
 * to `subjects` below, keyed by the react directory name, whose `render(props)`
 * renders the control the way a consumer would:
 *
 *   Input: { render: (props) => <Input {...props} /> },
 *
 * `props` carries only native props (`disabled`, `required`, `readOnly`, `invalid`,
 * `value`, `defaultValue`, `onValueChange`, `aria-label`, `data-testid`); the
 * control must forward them to its element. Nothing else changes: the rows, the
 * pair block and the completeness guard pick the new entry up.
 *
 * COMPLETENESS GUARD: the Forms controls are the react directories whose source
 * renders `FieldControl` (scanned under src/<Dir>/*.tsx). Each must be a key of
 * `subjects`, and every key except the core reference must be such a directory. A
 * directory that renders `FieldControl` with no entry, a stale entry, a state
 * missing from the matrix and a subject that ran fewer rows than the matrix are all
 * red. Until a react control exists the matrix runs against core's `FieldControl`
 * itself, the `reference` subject, so the rows are real today.
 */

type ControlElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * A select and a range input have no native `readOnly`: they say so through `aria-readonly` (the emulation). A read-only select
 * also carries no native `required` (`required` and `aria-required` say it); a range input keeps it. The matrix keeps one expectation
 * per state and reads the select's flags through these two helpers.
 */
const readOnlyOf = (element: ControlElement): boolean =>
  element instanceof HTMLSelectElement || (element instanceof HTMLInputElement && element.type === 'range')
    ? element.getAttribute('aria-readonly') === 'true'
    : element.readOnly;
const requiredOf = (element: ControlElement): boolean => element.required;
const expectedRequired = (element: ControlElement, native: { required: boolean; readOnly: boolean }): boolean =>
  element instanceof HTMLSelectElement && native.readOnly ? false : native.required;

interface ControlProps {
  disabled?: boolean;
  required?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  'aria-label'?: string;
  'data-testid'?: string;
  name?: string;
}

interface Subject {
  /** Renders the control under test, forwarding the native props it is given. */
  render: (props: ControlProps) => ReactElement;
  /** Set only on the core `FieldControl` reference row set, which has no react directory. */
  reference?: boolean;
}

/**
 * Every Forms control under test. The key is the react directory name
 * (`src/<Key>/`); the single exception is the core reference, whose key is
 * REFERENCE_KEY. Input (Step 6) and Textarea (Step 8) are registered.
 */
const REFERENCE_KEY = 'core FieldControl';
const subjects: Record<string, Subject> = {
  [REFERENCE_KEY]: { reference: true, render: (props) => <FieldControl {...props} /> },
  Input: { render: (props) => <Input {...props} /> },
  Textarea: { render: (props) => <Textarea {...props} /> },
  // The options carry every value the matrix types or asserts ('abc', 'bad', 'edited', 'x').
  NativeSelect: {
    render: ({ value, defaultValue, ...props }) => (
      <NativeSelect
        {...props}
        {...(value !== undefined ? { value } : {})}
        {...(defaultValue !== undefined ? { defaultValue } : {})}
      >
        <option value="abc">abc</option>
        <option value="bad">bad</option>
        <option value="edited">edited</option>
        <option value="x">x</option>
      </NativeSelect>
    ),
  },
};

/** What a row expects: the state core's helpers are asked about, and what the control must show. */
interface Expectation {
  /** Input of `getFieldStateProps`: the data-* set must equal exactly the flags that are on. */
  state: FieldStateOptions;
  /** The native attributes, always set. */
  native: { disabled: boolean; required: boolean; readOnly: boolean };
  /** Which registered parts the control's `aria-describedby` must list, in this order. */
  describedBy: Array<'description' | 'error'>;
  value?: string;
  /** The validator message mirrored into the browser's own validity. */
  message?: string;
}

interface Scenario {
  ui: ReactElement;
  expectation: Expectation;
  /** Drives the control after mount (a change event, a blur) and lets promises settle. */
  drive?: (element: ControlElement) => Promise<void> | void;
  /** Extra checks and cleanup that only this scenario needs. */
  finish?: (element: ControlElement) => Promise<void> | void;
}

type ScenarioFactory = (ctl: Subject['render']) => Scenario;

const ARIA_LABEL = 'probe';
const withTestId = (props: ControlProps): ControlProps => ({
  'aria-label': ARIA_LABEL,
  'data-testid': 'control',
  ...props,
});

const NONE = { disabled: false, required: false, readOnly: false };
const noop = () => {};

async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

/**
 * The state matrix. The names are pinned by REQUIRED_STATES in the completeness
 * guard, so a state cannot be dropped or renamed without the guard noticing.
 */
const SCENARIOS: Record<string, ScenarioFactory> = {
  default: (ctl) => ({
    ui: ctl(withTestId({})),
    expectation: { state: {}, native: NONE, describedBy: [] },
  }),
  disabled: (ctl) => ({
    ui: ctl(withTestId({ disabled: true })),
    expectation: {
      state: { disabled: true },
      native: { ...NONE, disabled: true },
      describedBy: [],
    },
  }),
  'read-only': (ctl) => ({
    ui: ctl(withTestId({ readOnly: true })),
    expectation: {
      state: { readOnly: true },
      native: { ...NONE, readOnly: true },
      describedBy: [],
    },
  }),
  required: (ctl) => ({
    ui: ctl(withTestId({ required: true })),
    expectation: {
      state: { required: true },
      native: { ...NONE, required: true },
      describedBy: [],
    },
  }),
  invalid: (ctl) => ({
    ui: ctl(withTestId({ invalid: true })),
    expectation: { state: { invalid: true }, native: NONE, describedBy: [] },
  }),
  validating: (ctl) => {
    let resolveRun: (value: string | null) => void = noop;
    const pending = new Promise<string | null>((resolve) => {
      resolveRun = resolve;
    });
    return {
      ui: (
        <FieldRoot validate={() => pending} validateOn="change">
          <FieldLabel>Name</FieldLabel>
          {ctl(withTestId({}))}
        </FieldRoot>
      ),
      drive: (element) => {
        fireEvent.change(element, { target: { value: 'x' } });
      },
      expectation: { state: { validating: true }, native: NONE, describedBy: [] },
      finish: async () => {
        resolveRun(null);
        await settle();
      },
    };
  },
  'invalid (validator message)': (ctl) => ({
    ui: (
      <FieldRoot validate={() => 'Not allowed'} validateOn="change">
        <FieldLabel>Name</FieldLabel>
        {ctl(withTestId({}))}
        <FieldError data-testid="error" />
      </FieldRoot>
    ),
    drive: async (element) => {
      fireEvent.change(element, { target: { value: 'bad' } });
      await settle();
    },
    expectation: {
      state: { invalid: true },
      native: NONE,
      describedBy: ['error'],
      value: 'bad',
      message: 'Not allowed',
    },
  }),
  'inside Field': (ctl) => ({
    ui: (
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <FieldDescription data-testid="description">Help</FieldDescription>
        {ctl(withTestId({}))}
      </FieldRoot>
    ),
    expectation: { state: {}, native: NONE, describedBy: ['description'] },
  }),
  'inside Field (state from the Field)': (ctl) => ({
    ui: (
      <FieldRoot required readOnly disabled>
        <FieldLabel>Name</FieldLabel>
        {ctl(withTestId({}))}
      </FieldRoot>
    ),
    expectation: {
      state: { required: true, readOnly: true, disabled: true },
      native: { disabled: true, required: true, readOnly: true },
      describedBy: [],
    },
  }),
  'inside Field (invalid, with description and error)': (ctl) => ({
    ui: (
      <FieldRoot invalid>
        <FieldLabel>Name</FieldLabel>
        <FieldDescription data-testid="description">Help</FieldDescription>
        <FieldError data-testid="error">Required</FieldError>
        {ctl(withTestId({}))}
      </FieldRoot>
    ),
    expectation: {
      state: { invalid: true },
      native: NONE,
      describedBy: ['description', 'error'],
      message: 'Required',
    },
  }),
  'inside Fieldset': (ctl) => ({
    ui: (
      <FieldsetRoot>
        <FieldsetLegend>Group</FieldsetLegend>
        {ctl(withTestId({}))}
      </FieldsetRoot>
    ),
    expectation: { state: {}, native: NONE, describedBy: [] },
  }),
  'inside disabled Fieldset': (ctl) => ({
    ui: (
      <FieldsetRoot disabled>
        <FieldsetLegend>Group</FieldsetLegend>
        {ctl(withTestId({}))}
      </FieldsetRoot>
    ),
    expectation: {
      state: { disabled: true },
      native: { ...NONE, disabled: true },
      describedBy: [],
    },
  }),
  'inside a nested Fieldset of a disabled Fieldset': (ctl) => ({
    ui: (
      <FieldsetRoot disabled>
        <FieldsetLegend>Outer</FieldsetLegend>
        <FieldsetRoot>
          <FieldsetLegend>Inner</FieldsetLegend>
          {ctl(withTestId({}))}
        </FieldsetRoot>
      </FieldsetRoot>
    ),
    expectation: {
      state: { disabled: true },
      native: { ...NONE, disabled: true },
      describedBy: [],
    },
  }),
  'inside the first legend of a disabled Fieldset': (ctl) => ({
    ui: (
      <FieldsetRoot disabled>
        <FieldsetLegend>{ctl(withTestId({}))}</FieldsetLegend>
      </FieldsetRoot>
    ),
    expectation: { state: {}, native: NONE, describedBy: [] },
  }),
  'controlled value': (ctl) => ({
    ui: ctl(withTestId({ value: 'abc', onValueChange: noop })),
    expectation: { state: {}, native: NONE, describedBy: [], value: 'abc' },
  }),
  'uncontrolled value': (ctl) => ({
    ui: ctl(withTestId({ defaultValue: 'abc' })),
    expectation: { state: {}, native: NONE, describedBy: [], value: 'abc' },
  }),
  'inside a FieldFormContext provider': (ctl) => {
    const registered: unknown[] = [];
    const seam: FieldFormSeam = {
      announcementsSuppressed: false,
      formElement: () => null,
      notify() {},
      register(handle) {
        registered.push(handle);
        return () => {};
      },
    };
    return {
      ui: (
        <FieldFormContext.Provider value={seam}>
          <FieldRoot>
            <FieldLabel>Name</FieldLabel>
            {ctl(withTestId({ name: 'name' }))}
          </FieldRoot>
        </FieldFormContext.Provider>
      ),
      expectation: { state: {}, native: NONE, describedBy: [] },
      finish: () => {
        expect(registered, 'the control registers exactly once with the form').toHaveLength(1);
      },
    };
  },
  // F1b-1: a Form pushes a message through the handle; the control must look exactly like an
  // engine error (core computes the attributes) and mirror the text into its native validity.
  'inside a Form seam with an external message': (ctl) => {
    const handles: FieldHandle[] = [];
    return {
      ui: externalMessageUi(ctl, handles),
      drive: async () => {
        act(() => handles.at(-1)!.setExternalMessage('Taken'));
        await settle();
      },
      expectation: {
        state: { invalid: true },
        native: NONE,
        describedBy: ['error'],
        message: 'Taken',
      },
    };
  },
  'inside a Form seam with an external message cleared after a change': (ctl) => {
    const handles: FieldHandle[] = [];
    return {
      ui: externalMessageUi(ctl, handles),
      drive: async (element) => {
        act(() => handles.at(-1)!.setExternalMessage('Taken'));
        await settle();
        fireEvent.change(element, { target: { value: 'edited' } });
        await settle();
      },
      expectation: { state: {}, native: NONE, describedBy: [], value: 'edited' },
    };
  },
  // F1b-4: the real react Form.Root (not a stand-in seam) pushes its validator message after a real
  // submit event; the control must look exactly as it does for an engine error.
  'inside a real Form.Root with a validate message': (ctl) => ({
    ui: realFormUi(ctl),
    drive: async (element) => {
      fireEvent.submit(element.closest('form')!);
      await settle();
    },
    expectation: {
      state: { invalid: true },
      native: NONE,
      describedBy: ['error'],
      message: 'Taken',
    },
  }),
  'inside a real Form.Root with a validate message cleared after a change': (ctl) => ({
    ui: realFormUi(ctl),
    drive: async (element) => {
      fireEvent.submit(element.closest('form')!);
      await settle();
      fireEvent.change(element, { target: { value: 'edited' } });
      await settle();
    },
    expectation: { state: {}, native: NONE, describedBy: [], value: 'edited' },
  }),
};

/** A control with a Field.Error inside the real react Form.Root, whose validator names the control. */
function realFormUi(ctl: Subject['render']): ReactElement {
  return (
    <ReactFormRoot onAction={() => {}} validate={() => ({ name: 'Taken' })}>
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <FieldError data-testid="error" />
        {ctl(withTestId({ name: 'name' }))}
      </FieldRoot>
    </ReactFormRoot>
  );
}

/** A control with a Field.Error inside a stand-in Form seam; `handles` collects the registered handles. */
function externalMessageUi(ctl: Subject['render'], handles: FieldHandle[]): ReactElement {
  const seam: FieldFormSeam = {
    announcementsSuppressed: false,
    formElement: () => null,
    notify() {},
    register(handle) {
      handles.push(handle);
      return () => {};
    },
  };
  return (
    <FieldFormContext.Provider value={seam}>
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <FieldError data-testid="error" />
        {ctl(withTestId({ name: 'name' }))}
      </FieldRoot>
    </FieldFormContext.Provider>
  );
}

/** The states the matrix must cover (the plan's list). SCENARIOS must have exactly these keys. */
const REQUIRED_STATES = [
  'default',
  'disabled',
  'read-only',
  'required',
  'invalid',
  'validating',
  'invalid (validator message)',
  'inside Field',
  'inside Field (state from the Field)',
  'inside Field (invalid, with description and error)',
  'inside Fieldset',
  'inside disabled Fieldset',
  'inside a nested Fieldset of a disabled Fieldset',
  'inside the first legend of a disabled Fieldset',
  'controlled value',
  'uncontrolled value',
  'inside a FieldFormContext provider',
  'inside a Form seam with an external message',
  'inside a Form seam with an external message cleared after a change',
  'inside a real Form.Root with a validate message',
  'inside a real Form.Root with a validate message cleared after a change',
];

// `data-panux-*` is the reserved internal namespace (the `data-panux-control` hook a Field reads):
// never state, never part of the documented five-attribute contract, so the set check skips it.
const dataNames = (element: Element): string[] =>
  Array.from(element.attributes)
    .map((attribute) => attribute.name)
    .filter(
      (name) =>
        name.startsWith('data-') && name !== 'data-testid' && !name.startsWith('data-panux-'),
    )
    .sort();

const tokens = (element: Element): string[] =>
  (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);

/** Renders one scenario for one subject and asserts every row check; throws on the first mismatch. */
async function checkRow(subject: Subject, make: ScenarioFactory): Promise<void> {
  const scenario = make(subject.render);
  const view = render(scenario.ui);
  try {
    const element = screen.getByTestId('control') as ControlElement;
    await scenario.drive?.(element);
    const { state, native, describedBy, value, message } = scenario.expectation;

    // data-* set: exactly the flags that are on, as core computes them.
    const expectedData = Object.entries(getFieldStateProps(state))
      .filter(([, attribute]) => attribute !== undefined)
      .map(([name]) => name)
      .sort();
    expect(dataNames(element), 'data-* attributes').toEqual(expectedData);
    for (const name of expectedData) expect(element.getAttribute(name), name).toBe('');

    // aria-invalid and aria-describedby, from getFieldControlAria with the ids of the parts on the page.
    const ids = describedBy.map((part) => {
      const partElement = screen.getByTestId(part);
      expect(partElement.id, `${part} has an id`).not.toBe('');
      return partElement.id;
    });
    const aria = getFieldControlAria({ invalid: state.invalid, describedBy: joinIds(...ids) });
    expect(element.getAttribute('aria-invalid'), 'aria-invalid').toBe(
      aria['aria-invalid'] ? 'true' : null,
    );
    expect(tokens(element), 'aria-describedby').toEqual(ids);
    expect(element.getAttribute('aria-describedby'), 'aria-describedby').toBe(
      aria['aria-describedby'] ?? null,
    );

    // The native attributes are always set, never only the data-* mirror.
    expect(element.disabled, 'disabled').toBe(native.disabled);
    expect(requiredOf(element), 'required').toBe(expectedRequired(element, native));
    expect(readOnlyOf(element), 'readOnly').toBe(native.readOnly);

    // The validator message is mirrored into the browser's own validity; nothing else is.
    expect(element.validity.customError, 'validity.customError').toBe(message !== undefined);
    if (message !== undefined) expect(element.validationMessage).toBe(message);

    if (value !== undefined) expect(element.value, 'value').toBe(value);
    await scenario.finish?.(element);
  } finally {
    view.unmount();
  }
}

/** What a control looks like to the page, minus its ids: the part of the contract that must not depend on the path. */
function snapshot(element: ControlElement) {
  return {
    data: dataNames(element),
    ariaInvalid: element.getAttribute('aria-invalid'),
    disabled: element.disabled,
    required: requiredOf(element),
    readOnly: readOnlyOf(element),
  };
}

type Flags = Pick<ControlProps, 'invalid' | 'required' | 'disabled' | 'readOnly'>;
const FLAG_SETS: Array<[string, Flags]> = [
  ['invalid', { invalid: true }],
  ['required', { required: true }],
  ['disabled', { disabled: true }],
  ['readOnly', { readOnly: true }],
  ['all four', { invalid: true, required: true, disabled: true, readOnly: true }],
];

/** Standalone with props vs inside a Field that carries the same flags: one attribute set. */
async function checkPair(subject: Subject, flags: Flags): Promise<void> {
  const standalone = render(subject.render(withTestId(flags)));
  const alone = snapshot(screen.getByTestId('control') as ControlElement);
  standalone.unmount();
  const inField = render(
    <FieldRoot {...flags}>
      <FieldLabel>Name</FieldLabel>
      {subject.render(withTestId({}))}
    </FieldRoot>,
  );
  const inside = snapshot(screen.getByTestId('control') as ControlElement);
  inField.unmount();
  expect(inside).toEqual(alone);
}

/** The rows that actually ran, recorded at collection time: `<subject> :: <state>`. */
const executed: string[] = [];

describe.each(Object.entries(subjects))('Forms parity: %s', (subjectName, subject) => {
  describe.each(Object.entries(SCENARIOS))('%s', (stateName, make) => {
    executed.push(`${subjectName} :: ${stateName}`);
    it('puts exactly the attributes core computes for this state on the control', async () => {
      await checkRow(subject, make);
    });
  });

  describe.each(FLAG_SETS)('standalone with props equals inside a Field: %s', (_label, flags) => {
    it('has the same data-*, aria-invalid and native attributes on both paths', async () => {
      await checkPair(subject, flags);
    });
  });
});

// ---------------------------------------------------------------------------
// Label placement invariance (F1 Step 7)
// ---------------------------------------------------------------------------

const PLACEMENTS = ['stacked', 'floating', 'inline', 'inside'] as const;

/** The control and the Field Root as the page sees them, in one Field placed with `labelPlacement`. */
function placed(subject: Subject, flags: Flags, labelPlacement: (typeof PLACEMENTS)[number]) {
  const view = render(
    <ReactFieldRoot labelPlacement={labelPlacement} data-testid="root" {...flags}>
      <FieldLabel>Name</FieldLabel>
      {subject.render(withTestId({}))}
    </ReactFieldRoot>,
  );
  const control = snapshot(screen.getByTestId('control') as ControlElement);
  const root = screen.getByTestId('root');
  const rootData = dataNames(root);
  view.unmount();
  return { control, rootData };
}

/**
 * The label placement is a layout choice made in CSS: it must not change a single
 * attribute of the control, and on the Field Root it adds `data-label-placement` and
 * nothing else. The rows are the empty and flagged states only: jsdom has no layout or
 * CSS engine, so it cannot judge `:placeholder-shown` or `:has`, and "filled" is therefore
 * proven in a real browser (PROGRESS, "F1 Step 7 evidence"), not here.
 */
describe.each(Object.entries(subjects))(
  'Forms parity: placement invariance: %s',
  (_name, subject) => {
    describe.each([['no flags', {} as Flags], ...FLAG_SETS])('%s', (_label, flags) => {
      it('has identical control attributes and Root state attributes in all four placements', () => {
        const [first, ...others] = PLACEMENTS.map((placement) => placed(subject, flags, placement));
        for (const other of others) {
          expect(other.control).toEqual(first!.control);
          expect(other.rootData).toEqual(first!.rootData);
        }
        // The Root's data attributes are the core state ones plus the placement, no more.
        expect(first!.rootData).toContain('data-label-placement');
        expect(first!.rootData.filter((name) => name !== 'data-label-placement')).toEqual(
          dataNames(render(<FieldRoot {...flags} data-testid="plain" />).getByTestId('plain')),
        );
      });
    });
  },
);

// ---------------------------------------------------------------------------
// Completeness guard
// ---------------------------------------------------------------------------

/** The react directories whose source renders `FieldControl` (from `@panux-ui/core/field`, whatever the alias). */
function controlDirectories(sources: Map<string, string[]>): string[] {
  return [...sources]
    .filter(([, texts]) =>
      texts.some((text) =>
        coreElementsRendered(text).some((element) => element.name === 'FieldControl'),
      ),
    )
    .map(([dir]) => dir)
    .sort();
}

/** What is wrong between the control directories, the registered subjects and the rows that ran. */
function guardProblems(
  directories: string[],
  registered: Record<string, Subject>,
  ranRows: string[],
  states: string[],
): string[] {
  const problems: string[] = [];
  const registeredDirs = Object.entries(registered)
    .filter(([, subject]) => !subject.reference)
    .map(([key]) => key);
  for (const dir of directories) {
    if (!registeredDirs.includes(dir))
      problems.push(`${dir} renders FieldControl but has no entry in the parity subjects table`);
  }
  for (const key of registeredDirs) {
    if (!directories.includes(key))
      problems.push(
        `${key} is registered but no src/${key} source renders FieldControl (stale entry)`,
      );
  }
  for (const key of Object.keys(registered)) {
    for (const state of states) {
      if (!ranRows.includes(`${key} :: ${state}`))
        problems.push(`${key} has no row for "${state}"`);
    }
  }
  return problems;
}

function readReactSources(): Map<string, string[]> {
  const srcDir = resolve(__dirname);
  const sources = new Map<string, string[]>();
  for (const dir of readdirSync(srcDir, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const texts: string[] = [];
    for (const file of readdirSync(resolve(srcDir, dir.name))) {
      if (!file.endsWith('.tsx') || /\.(test|stories|a11y\.test)\.tsx$/.test(file)) continue;
      texts.push(readFileSync(resolve(srcDir, dir.name, file), 'utf8'));
    }
    sources.set(dir.name, texts);
  }
  return sources;
}

describe('Forms parity: completeness guard', () => {
  it('pins the state matrix to the plan list', () => {
    expect(Object.keys(SCENARIOS).sort()).toEqual([...REQUIRED_STATES].sort());
  });

  // `executed` is filled while the describe blocks above are COLLECTED, so on the real tree this only proves that every
  // registered subject has a row for every required state (no `describe.each` dropped one); that a row really RAN is
  // proven on the fixtures below, where the rows are handed in. Run with `-t`, this test is not meaningful.
  it('has an entry for every react directory that renders FieldControl, no stale entry, and every subject has a row per state', () => {
    expect(
      guardProblems(controlDirectories(readReactSources()), subjects, executed, REQUIRED_STATES),
    ).toEqual([]);
  });

  describe('on fixtures', () => {
    const INPUT = `import { FieldControl } from '@panux-ui/core/field';\nexport const Input = (p) => <FieldControl {...p} />;\n`;
    const ALIASED = `import { FieldControl as Control } from '@panux-ui/core/field';\nexport const Textarea = (p) => <Control as="textarea" {...p} />;\n`;
    const LABEL_ONLY = `import { FieldLabel } from '@panux-ui/core/field';\nexport const Label = (p) => <FieldLabel {...p} />;\n`;
    const IMPORT_ONLY = `import { FieldControl } from '@panux-ui/core/field';\nexport const X = () => <input />;\n`;
    const LOCAL = `import { FieldControl } from './elsewhere';\nexport const X = (p) => <FieldControl {...p} />;\n`;
    const everyRow = (keys: string[]) =>
      keys.flatMap((key) => REQUIRED_STATES.map((state) => `${key} :: ${state}`));
    const reference: Record<string, Subject> = { [REFERENCE_KEY]: subjects[REFERENCE_KEY]! };
    const table = (...dirs: string[]): Record<string, Subject> => ({
      ...reference,
      ...Object.fromEntries(dirs.map((dir) => [dir, { render: subjects[REFERENCE_KEY]!.render }])),
    });

    it('finds a directory that renders FieldControl, through an alias, and ignores import-only, other parts and a local module', () => {
      expect(
        controlDirectories(
          new Map([
            ['Input', [INPUT]],
            ['Textarea', [ALIASED]],
            ['Label', [LABEL_ONLY]],
            ['Importer', [IMPORT_ONLY]],
            ['Local', [LOCAL]],
          ]),
        ),
      ).toEqual(['Input', 'Textarea']);
    });

    it('is green when every control directory is registered and ran every state', () => {
      const keys = [REFERENCE_KEY, 'Input'];
      expect(guardProblems(['Input'], table('Input'), everyRow(keys), REQUIRED_STATES)).toEqual([]);
    });

    it('goes red for a directory that renders FieldControl without an entry', () => {
      expect(guardProblems(['Input'], table(), everyRow([REFERENCE_KEY]), REQUIRED_STATES)).toEqual(
        ['Input renders FieldControl but has no entry in the parity subjects table'],
      );
    });

    it('goes red for a stale entry (registered, no source renders FieldControl)', () => {
      expect(
        guardProblems([], table('Gone'), everyRow([REFERENCE_KEY, 'Gone']), REQUIRED_STATES),
      ).toEqual(['Gone is registered but no src/Gone source renders FieldControl (stale entry)']);
    });

    it('goes red when a control lost its rows, or one state', () => {
      const lost = everyRow([REFERENCE_KEY]);
      expect(guardProblems(['Input'], table('Input'), lost, REQUIRED_STATES)).toEqual(
        REQUIRED_STATES.map((state) => `Input has no row for "${state}"`),
      );
      const oneMissing = everyRow([REFERENCE_KEY, 'Input']).filter(
        (row) => row !== 'Input :: validating',
      );
      expect(guardProblems(['Input'], table('Input'), oneMissing, REQUIRED_STATES)).toEqual([
        'Input has no row for "validating"',
      ]);
    });
  });
});

// ---------------------------------------------------------------------------
// The row assertions themselves go red on a broken control
// ---------------------------------------------------------------------------

describe('Forms parity: the row assertions catch a broken control', () => {
  /** A control that renders the real FieldControl but lets a test mutate the element afterwards. */
  const tamper =
    (mutate: (element: ControlElement) => void): Subject['render'] =>
    (props) => (
      <FieldControl
        {...props}
        ref={(element) => {
          if (element) queueMicrotask(() => mutate(element as ControlElement));
        }}
      />
    );

  it('red when a data-* attribute is dropped from the control', async () => {
    const broken: Subject = {
      render: tamper((element) => element.removeAttribute('data-readonly')),
    };
    await expect(checkRow(broken, SCENARIOS['read-only']!)).rejects.toThrow(/data-\* attributes/);
  });

  it('red when the control omits aria-invalid', async () => {
    const broken: Subject = {
      render: tamper((element) => element.removeAttribute('aria-invalid')),
    };
    await expect(checkRow(broken, SCENARIOS.invalid!)).rejects.toThrow(/aria-invalid/);
  });

  it('red when the control grows a data-* attribute core does not compute', async () => {
    const broken: Subject = { render: tamper((element) => element.setAttribute('data-extra', '')) };
    await expect(checkRow(broken, SCENARIOS.default!)).rejects.toThrow(/data-\* attributes/);
  });

  it('red when the control drops aria-describedby inside a Field', async () => {
    const broken: Subject = {
      render: tamper((element) => element.removeAttribute('aria-describedby')),
    };
    await expect(checkRow(broken, SCENARIOS['inside Field']!)).rejects.toThrow(/aria-describedby/);
  });

  it('checkPair is red for a control that ignores its own invalid prop and green for an untouched one', async () => {
    const untouched: Subject = {
      render: (props) => <FieldControl {...props} data-testid={props['data-testid']} />,
    };
    // A control that ignores its own `invalid` prop: standalone has no aria-invalid, in a Field it has.
    const ignoresInvalid: Subject = {
      render: ({ invalid: _invalid, ...props }) => <FieldControl {...props} />,
    };
    await expect(checkPair(ignoresInvalid, { invalid: true })).rejects.toThrow();
    await checkPair(untouched, { invalid: true });
  });

  it('green on the untouched reference (the checks are not vacuous the other way)', async () => {
    for (const [name, make] of Object.entries(SCENARIOS)) {
      try {
        await checkRow(subjects[REFERENCE_KEY]!, make);
      } catch (e) {
        throw new Error(name + ': ' + (e as Error).message);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Checkable controls (F2-3): Checkbox, Radio, Switch, and their groups
// ---------------------------------------------------------------------------
//
// The same idea as the matrix above for the controls whose state is `checked`, not `value`. Every
// checkable control is core's toggle parts under the styling: one native input that carries the
// Field state attributes. The CHECKABLE rows assert, per row, that the input puts exactly
// `getFieldStateProps(expected)` plus `data-checked` and `data-indeterminate` as presence attributes
// (and `data-state` for the Switch only) on the page, with `aria-invalid`, the `aria-describedby`
// tokens, the native `disabled`, `required`, `checked` and `indeterminate` properties and the
// validator value (D6: `el.value` when checked, the empty string when not) as core computes them.
//
// REGISTERING A CHECKABLE CONTROL (F2-4..6 do exactly this): add an entry to `checkableSubjects` below,
// keyed by the react directory name (`Checkbox`, `Radio`, `Switch`), and for the two groups an entry to
// `groupSubjects`. The completeness guard at the end of this section demands those entries the moment a
// react directory renders a core toggle part. Until then the rows run against core's own parts, the
// `core Checkbox`, `core Radio` and `core Switch` reference subjects, so they are real today.

type CheckableKind = 'checkbox' | 'radio' | 'switch';
type CheckedValue = boolean | 'indeterminate';

interface CheckableProps {
  checked?: CheckedValue;
  defaultChecked?: CheckedValue;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  required?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  name?: string;
  value?: string;
  'aria-label'?: string;
  'data-testid'?: string;
}

interface CheckableSubject {
  kind: CheckableKind;
  /** Renders ONE toggle the way a consumer would; the native input carries `data-testid="control"`. */
  render: (props: CheckableProps) => ReactElement;
  /** Set only on the core reference subjects, which have no react directory. */
  reference?: boolean;
}

/** A radio is a group of one item in this table: the group carries the group-level attributes. */
const RADIO_VALUE = 'a';

function coreCheckbox(props: CheckableProps): ReactElement {
  const { 'aria-label': label, 'data-testid': testId, ...root } = props;
  return (
    <CoreCheckboxRoot {...root}>
      <CoreCheckboxInput aria-label={label} data-testid={testId} />
      <CoreCheckboxControl />
    </CoreCheckboxRoot>
  );
}

function reactCheckbox(props: CheckableProps): ReactElement {
  const { 'aria-label': label, 'data-testid': testId, ...root } = props;
  return (
    <ReactCheckboxRoot {...root}>
      <ReactCheckboxInput aria-label={label} data-testid={testId} />
      <ReactCheckboxControl>
        <ReactCheckboxIndicator />
      </ReactCheckboxControl>
    </ReactCheckboxRoot>
  );
}

function reactRadio(props: CheckableProps): ReactElement {
  const {
    'aria-label': label,
    'data-testid': testId,
    checked,
    defaultChecked,
    onCheckedChange,
    disabled,
    required,
    readOnly,
    invalid,
    name,
    value = RADIO_VALUE,
  } = props;
  return (
    <ReactRadioGroup
      data-testid="group"
      name={name ?? 'radio'}
      disabled={disabled}
      required={required}
      readOnly={readOnly}
      invalid={invalid}
      value={checked === undefined ? undefined : checked === true ? value : ''}
      defaultValue={defaultChecked === undefined ? undefined : defaultChecked === true ? value : ''}
      onValueChange={onCheckedChange ? () => onCheckedChange(true) : undefined}
    >
      <ReactRadioItem value={value}>
        <ReactRadioInput aria-label={label} data-testid={testId} />
        <ReactRadioControl>
          <ReactRadioIndicator />
        </ReactRadioControl>
      </ReactRadioItem>
    </ReactRadioGroup>
  );
}

function coreSwitch(props: CheckableProps): ReactElement {
  const { 'aria-label': label, 'data-testid': testId, checked, defaultChecked, ...root } = props;
  return (
    <CoreSwitchRoot
      {...root}
      checked={checked === undefined ? undefined : checked === true}
      defaultChecked={defaultChecked === undefined ? undefined : defaultChecked === true}
    >
      <CoreSwitchInput aria-label={label} data-testid={testId} />
      <CoreSwitchControl>
        <CoreSwitchThumb />
      </CoreSwitchControl>
    </CoreSwitchRoot>
  );
}

function reactSwitch(props: CheckableProps): ReactElement {
  const { 'aria-label': label, 'data-testid': testId, checked, defaultChecked, ...root } = props;
  return (
    <ReactSwitchRoot
      {...root}
      checked={checked === undefined ? undefined : checked === true}
      defaultChecked={defaultChecked === undefined ? undefined : defaultChecked === true}
    >
      <ReactSwitchInput aria-label={label} data-testid={testId} />
      <ReactSwitchControl>
        <ReactSwitchThumb />
      </ReactSwitchControl>
    </ReactSwitchRoot>
  );
}

function coreRadio(props: CheckableProps): ReactElement {
  const {
    'aria-label': label,
    'data-testid': testId,
    checked,
    defaultChecked,
    onCheckedChange,
    disabled,
    required,
    readOnly,
    invalid,
    name,
    value = RADIO_VALUE,
  } = props;
  return (
    <CoreRadioGroup
      data-testid="group"
      name={name ?? 'radio'}
      disabled={disabled}
      required={required}
      readOnly={readOnly}
      invalid={invalid}
      value={checked === undefined ? undefined : checked === true ? value : ''}
      defaultValue={defaultChecked === undefined ? undefined : defaultChecked === true ? value : ''}
      onValueChange={onCheckedChange ? () => onCheckedChange(true) : undefined}
    >
      <CoreRadioItem value={value}>
        <CoreRadioInput aria-label={label} data-testid={testId} />
        <CoreRadioControl />
      </CoreRadioItem>
    </CoreRadioGroup>
  );
}

const REFERENCE_CHECKABLE: Record<string, CheckableSubject> = {
  'core Checkbox': { kind: 'checkbox', reference: true, render: coreCheckbox },
  'core Radio': { kind: 'radio', reference: true, render: coreRadio },
  'core Switch': { kind: 'switch', reference: true, render: coreSwitch },
};

/**
 * Every checkable control under test. The key is the react directory name (`src/<Key>/`) except the
 * core references. F2-4 registers `Checkbox`, F2-5 `Radio`, F2-6 `Switch`.
 */
const checkableSubjects: Record<string, CheckableSubject> = {
  ...REFERENCE_CHECKABLE,
  Checkbox: { kind: 'checkbox', render: reactCheckbox },
  Radio: { kind: 'radio', render: reactRadio },
  Switch: { kind: 'switch', render: reactSwitch },
};

interface CheckableExpectation {
  state: FieldStateOptions;
  checked: boolean;
  indeterminate: boolean;
  native: { disabled: boolean; required: boolean };
  describedBy: Array<'description' | 'error'>;
  /** `aria-readonly` on the element that carries it (the input; the radiogroup for a Radio). */
  ariaReadonly?: boolean;
  message?: string;
}

interface CheckableScenario {
  ui: ReactElement;
  expectation: CheckableExpectation;
  drive?: (element: HTMLInputElement) => Promise<void> | void;
  finish?: (element: HTMLInputElement) => Promise<void> | void;
}

/** The probe props every checkable row gives its control: an accessible name and the test id the matrix reads. */
const checkableProps = (props: CheckableProps): CheckableProps => ({
  'aria-label': ARIA_LABEL,
  'data-testid': 'control',
  ...props,
});

type CheckableFactory = (subject: CheckableSubject) => CheckableScenario;

const CHECKABLE_NONE = { disabled: false, required: false };
const UNCHECKED = { checked: false, indeterminate: false } as const;

interface CheckableRowDef {
  /** The kinds the row applies to; every kind when absent. */
  kinds?: CheckableKind[];
  make: CheckableFactory;
}

const click = (element: Element) => {
  fireEvent.click(element);
};

const CHECKABLE_SCENARIOS: Record<string, CheckableRowDef> = {
  unchecked: {
    make: ({ render: ctl }) => ({
      ui: ctl(checkableProps({})),
      expectation: { state: {}, ...UNCHECKED, native: CHECKABLE_NONE, describedBy: [] },
    }),
  },
  checked: {
    make: ({ render: ctl }) => ({
      ui: ctl(checkableProps({ defaultChecked: true })),
      expectation: {
        state: {},
        checked: true,
        indeterminate: false,
        native: CHECKABLE_NONE,
        describedBy: [],
      },
    }),
  },
  indeterminate: {
    kinds: ['checkbox'],
    make: ({ render: ctl }) => ({
      ui: ctl(checkableProps({ checked: 'indeterminate', onCheckedChange: noop })),
      expectation: {
        state: {},
        checked: false,
        indeterminate: true,
        native: CHECKABLE_NONE,
        describedBy: [],
      },
    }),
  },
  disabled: {
    make: ({ render: ctl }) => ({
      ui: ctl(checkableProps({ disabled: true })),
      expectation: {
        state: { disabled: true },
        ...UNCHECKED,
        native: { ...CHECKABLE_NONE, disabled: true },
        describedBy: [],
      },
    }),
  },
  'read-only': {
    make: ({ render: ctl }) => ({
      ui: ctl(checkableProps({ readOnly: true })),
      expectation: {
        state: { readOnly: true },
        ...UNCHECKED,
        native: CHECKABLE_NONE,
        describedBy: [],
        ariaReadonly: true,
      },
    }),
  },
  required: {
    make: ({ render: ctl }) => ({
      ui: ctl(checkableProps({ required: true })),
      expectation: {
        state: { required: true },
        ...UNCHECKED,
        native: { ...CHECKABLE_NONE, required: true },
        describedBy: [],
      },
    }),
  },
  invalid: {
    make: ({ render: ctl }) => ({
      ui: ctl(checkableProps({ invalid: true })),
      expectation: {
        state: { invalid: true },
        ...UNCHECKED,
        native: CHECKABLE_NONE,
        describedBy: [],
      },
    }),
  },
  'inside Field': {
    make: ({ render: ctl }) => ({
      ui: (
        <FieldRoot>
          <FieldLabel>Name</FieldLabel>
          <FieldDescription data-testid="description">Help</FieldDescription>
          {ctl(checkableProps({}))}
        </FieldRoot>
      ),
      expectation: {
        state: {},
        ...UNCHECKED,
        native: CHECKABLE_NONE,
        describedBy: ['description'],
      },
    }),
  },
  // A read-only control never keeps a native `required`, so the Field's required flag shows as data-required only.
  'inside Field (state from the Field)': {
    make: ({ render: ctl }) => ({
      ui: (
        <FieldRoot required readOnly disabled>
          <FieldLabel>Name</FieldLabel>
          {ctl(checkableProps({}))}
        </FieldRoot>
      ),
      expectation: {
        state: { required: true, readOnly: true, disabled: true },
        ...UNCHECKED,
        native: { disabled: true, required: false },
        describedBy: [],
        ariaReadonly: true,
      },
    }),
  },
  'inside Field (invalid, with description and error)': {
    make: ({ render: ctl }) => ({
      ui: (
        <FieldRoot invalid>
          <FieldLabel>Name</FieldLabel>
          <FieldDescription data-testid="description">Help</FieldDescription>
          <FieldError data-testid="error">Required</FieldError>
          {ctl(checkableProps({}))}
        </FieldRoot>
      ),
      expectation: {
        state: { invalid: true },
        ...UNCHECKED,
        native: CHECKABLE_NONE,
        describedBy: ['description', 'error'],
        message: 'Required',
      },
    }),
  },
  'inside Fieldset': {
    make: ({ render: ctl }) => ({
      ui: (
        <FieldsetRoot>
          <FieldsetLegend>Group</FieldsetLegend>
          {ctl(checkableProps({}))}
        </FieldsetRoot>
      ),
      expectation: { state: {}, ...UNCHECKED, native: CHECKABLE_NONE, describedBy: [] },
    }),
  },
  'inside disabled Fieldset': {
    make: ({ render: ctl }) => ({
      ui: (
        <FieldsetRoot disabled>
          <FieldsetLegend>Group</FieldsetLegend>
          {ctl(checkableProps({}))}
        </FieldsetRoot>
      ),
      expectation: {
        state: { disabled: true },
        ...UNCHECKED,
        native: { ...CHECKABLE_NONE, disabled: true },
        describedBy: [],
      },
    }),
  },
  'inside the first legend of a disabled Fieldset': {
    make: ({ render: ctl }) => ({
      ui: (
        <FieldsetRoot disabled>
          <FieldsetLegend>{ctl(checkableProps({}))}</FieldsetLegend>
        </FieldsetRoot>
      ),
      expectation: { state: {}, ...UNCHECKED, native: CHECKABLE_NONE, describedBy: [] },
    }),
  },
  // Controlled: the consumer owns `checked`; a click reports true and the displayed state does not move.
  controlled: {
    make: ({ render: ctl }) => {
      const seen: boolean[] = [];
      return {
        ui: ctl(
          checkableProps({ checked: false, onCheckedChange: (checked) => seen.push(checked) }),
        ),
        drive: (element) => click(element),
        expectation: { state: {}, ...UNCHECKED, native: CHECKABLE_NONE, describedBy: [] },
        finish: () => {
          expect(seen, 'onCheckedChange is called once with a boolean').toEqual([true]);
        },
      };
    },
  },
  // Uncontrolled: a click flips the state and the data-checked presence attribute follows.
  uncontrolled: {
    make: ({ render: ctl }) => ({
      ui: ctl(checkableProps({})),
      drive: (element) => click(element),
      expectation: {
        state: {},
        checked: true,
        indeterminate: false,
        native: CHECKABLE_NONE,
        describedBy: [],
      },
    }),
  },
  'inside a FieldFormContext provider': {
    make: ({ render: ctl }) => {
      const registered: unknown[] = [];
      const seam: FieldFormSeam = {
        announcementsSuppressed: false,
        formElement: () => null,
        notify() {},
        register(handle) {
          registered.push(handle);
          return () => {};
        },
      };
      return {
        ui: (
          <FieldFormContext.Provider value={seam}>
            <FieldRoot>
              <FieldLabel>Name</FieldLabel>
              {ctl(checkableProps({ name: 'name' }))}
            </FieldRoot>
          </FieldFormContext.Provider>
        ),
        expectation: { state: {}, ...UNCHECKED, native: CHECKABLE_NONE, describedBy: [] },
        finish: () => {
          expect(registered, 'the control registers exactly once with the form').toHaveLength(1);
        },
      };
    },
  },
  // D6: the validator sees `el.value` when the control is checked and the empty string when it is not.
  'validator value': {
    make: ({ kind, render: ctl }) => {
      const seen: string[] = [];
      return {
        ui: (
          <FieldRoot
            validate={(value) => {
              seen.push(value);
              return null;
            }}
            validateOn="change"
          >
            <FieldLabel>Name</FieldLabel>
            {ctl(checkableProps({ value: 'yes', name: 'n' }))}
          </FieldRoot>
        ),
        drive: async (element) => {
          click(element);
          await settle();
          // A radio cannot be unchecked by clicking it again.
          if (kind !== 'radio') {
            click(element);
            await settle();
          }
        },
        expectation: {
          state: {},
          checked: kind === 'radio',
          indeterminate: false,
          native: CHECKABLE_NONE,
          describedBy: [],
        },
        finish: () => {
          expect(seen, 'the validator value').toEqual(kind === 'radio' ? ['yes'] : ['yes', '']);
        },
      };
    },
  },
  // D6: a toggle has no meaningful blur moment, so a change commits validation even under validateOn="blur".
  'change commits validation under validateOn blur': {
    make: ({ render: ctl }) => {
      const seen: string[] = [];
      return {
        ui: (
          <FieldRoot
            validate={(value) => {
              seen.push(value);
              return null;
            }}
            validateOn="blur"
          >
            <FieldLabel>Name</FieldLabel>
            {ctl(checkableProps({ value: 'yes', name: 'n' }))}
          </FieldRoot>
        ),
        drive: async (element) => {
          expect(seen, 'nothing validated before the change').toEqual([]);
          click(element);
          await settle();
        },
        expectation: {
          state: {},
          checked: true,
          indeterminate: false,
          native: CHECKABLE_NONE,
          describedBy: [],
        },
        finish: () => {
          expect(seen, 'the change validated although no blur happened').toEqual(['yes']);
        },
      };
    },
  },
  // The Field label names a single toggle through `for` (a group is named by aria-labelledby, below).
  'inside Field: the Field label names the input': {
    kinds: ['checkbox', 'switch'],
    make: ({ render: ctl }) => ({
      ui: (
        <FieldRoot>
          <FieldLabel>Accept the terms</FieldLabel>
          {ctl({ 'data-testid': 'control' })}
        </FieldRoot>
      ),
      expectation: { state: {}, ...UNCHECKED, native: CHECKABLE_NONE, describedBy: [] },
      finish: (element) => {
        expect(screen.getByLabelText('Accept the terms')).toBe(element);
      },
    }),
  },
};

/** The states the checkable matrix must cover. CHECKABLE_SCENARIOS must have exactly these keys. */
const REQUIRED_CHECKABLE_STATES = [
  'unchecked',
  'checked',
  'indeterminate',
  'disabled',
  'read-only',
  'required',
  'invalid',
  'inside Field',
  'inside Field (state from the Field)',
  'inside Field (invalid, with description and error)',
  'inside Fieldset',
  'inside disabled Fieldset',
  'inside the first legend of a disabled Fieldset',
  'controlled',
  'uncontrolled',
  'inside a FieldFormContext provider',
  'validator value',
  'change commits validation under validateOn blur',
  'inside Field: the Field label names the input',
];

/** The rows a subject of this kind must run: every state whose `kinds` includes the kind (or has none). */
function rowsFor(kind: CheckableKind, scenarios: Record<string, CheckableRowDef>): string[] {
  return Object.entries(scenarios)
    .filter(([, def]) => !def.kinds || def.kinds.includes(kind))
    .map(([name]) => name);
}

/** The element that carries `aria-invalid`, `aria-describedby` and `aria-readonly`: the input, or a radio's group. */
const ariaOwner = (kind: CheckableKind, input: HTMLInputElement): HTMLElement =>
  kind === 'radio' ? screen.getByTestId('group') : input;

/** Renders one checkable scenario for one subject and asserts every row check; throws on the first mismatch. */
async function checkCheckableRow(subject: CheckableSubject, def: CheckableRowDef): Promise<void> {
  const scenario = def.make(subject);
  const view = render(scenario.ui);
  try {
    const element = screen.getByTestId('control') as HTMLInputElement;
    await scenario.drive?.(element);
    const { state, checked, indeterminate, native, describedBy, ariaReadonly, message } =
      scenario.expectation;

    // data-* set: the five Field flags core computes, plus data-checked, data-indeterminate and (Switch) data-state.
    const expectedData = [
      ...Object.entries(getFieldStateProps(state))
        .filter(([, attribute]) => attribute !== undefined)
        .map(([name]) => name),
      ...(checked ? ['data-checked'] : []),
      ...(indeterminate ? ['data-indeterminate'] : []),
      ...(subject.kind === 'switch' ? ['data-state'] : []),
    ].sort();
    expect(dataNames(element), 'data-* attributes').toEqual(expectedData);
    for (const name of expectedData) {
      // Presence attributes: the empty string, never "true" or "false". Only data-state carries a word.
      expect(element.getAttribute(name), name).toBe(name === 'data-state' ? 'idle' : '');
    }

    // aria-invalid and aria-describedby, from getFieldControlAria with the ids of the parts on the page.
    const owner = ariaOwner(subject.kind, element);
    const ids = describedBy.map((part) => {
      const partElement = screen.getByTestId(part);
      expect(partElement.id, `${part} has an id`).not.toBe('');
      return partElement.id;
    });
    const aria = getFieldControlAria({ invalid: state.invalid, describedBy: joinIds(...ids) });
    expect(owner.getAttribute('aria-invalid'), 'aria-invalid').toBe(
      aria['aria-invalid'] ? 'true' : null,
    );
    expect(tokens(owner), 'aria-describedby').toEqual(ids);
    expect(owner.getAttribute('aria-describedby'), 'aria-describedby').toBe(
      aria['aria-describedby'] ?? null,
    );
    expect(owner.getAttribute('aria-readonly'), 'aria-readonly').toBe(ariaReadonly ? 'true' : null);

    // The native properties are always set, never only the data-* mirror.
    expect(element.disabled, 'disabled').toBe(native.disabled);
    expect(element.required, 'required').toBe(native.required);
    expect(element.checked, 'checked').toBe(checked);
    expect(element.indeterminate, 'indeterminate').toBe(indeterminate);

    // The error message is mirrored into the browser's own validity; nothing else is.
    expect(element.validity.customError, 'validity.customError').toBe(message !== undefined);
    if (message !== undefined) expect(element.validationMessage).toBe(message);

    await scenario.finish?.(element);
  } finally {
    view.unmount();
  }
}

/** The checkable rows that actually ran, recorded at collection time: `<subject> :: <state>`. */
const executedCheckable: string[] = [];

describe.each(Object.entries(checkableSubjects))(
  'Forms parity (checkable): %s',
  (subjectName, subject) => {
    describe.each(
      Object.entries(CHECKABLE_SCENARIOS).filter(
        ([, def]) => !def.kinds || def.kinds.includes(subject.kind),
      ),
    )('%s', (stateName, def) => {
      executedCheckable.push(`${subjectName} :: ${stateName}`);
      it('puts exactly the attributes core computes for this state on the input', async () => {
        await checkCheckableRow(subject, def);
      });
    });
  },
);

// ---------------------------------------------------------------------------
// Composite group subject: Checkbox.Group and Radio.Group
// ---------------------------------------------------------------------------

interface GroupProps {
  value?: string[];
  defaultValue?: string[];
  invalid?: boolean;
  disabled?: boolean;
  name?: string;
}

interface GroupSubject {
  kind: 'checkbox' | 'radio';
  /** Renders a group of two items, `a` and `b`; the group carries `data-testid="group"`, each input `input-<value>`. */
  render: (props: GroupProps) => ReactElement;
  reference?: boolean;
}

function coreCheckboxGroup(props: GroupProps): ReactElement {
  return (
    <CoreCheckboxGroup data-testid="group" name="g" {...props}>
      {['a', 'b'].map((value) => (
        <CoreCheckboxRoot key={value} value={value}>
          <CoreCheckboxInput aria-label={value} data-testid={`input-${value}`} />
          <CoreCheckboxControl />
        </CoreCheckboxRoot>
      ))}
    </CoreCheckboxGroup>
  );
}

function reactCheckboxGroup(props: GroupProps): ReactElement {
  return (
    <ReactCheckboxGroup data-testid="group" name="g" {...props}>
      {['a', 'b'].map((value) => (
        <ReactCheckboxRoot key={value} value={value}>
          <ReactCheckboxInput aria-label={value} data-testid={`input-${value}`} />
          <ReactCheckboxControl>
            <ReactCheckboxIndicator />
          </ReactCheckboxControl>
        </ReactCheckboxRoot>
      ))}
    </ReactCheckboxGroup>
  );
}

function coreRadioGroup(props: GroupProps): ReactElement {
  const { value, defaultValue, ...rest } = props;
  return (
    <CoreRadioGroup
      data-testid="group"
      name="g"
      value={value === undefined ? undefined : (value[0] ?? '')}
      defaultValue={defaultValue === undefined ? undefined : (defaultValue[0] ?? '')}
      {...rest}
    >
      {['a', 'b'].map((item) => (
        <CoreRadioItem key={item} value={item}>
          <CoreRadioInput aria-label={item} data-testid={`input-${item}`} />
          <CoreRadioControl />
        </CoreRadioItem>
      ))}
    </CoreRadioGroup>
  );
}

function reactRadioGroup(props: GroupProps): ReactElement {
  const { value, defaultValue, ...rest } = props;
  return (
    <ReactRadioGroup
      data-testid="group"
      name="g"
      value={value === undefined ? undefined : (value[0] ?? '')}
      defaultValue={defaultValue === undefined ? undefined : (defaultValue[0] ?? '')}
      {...rest}
    >
      {['a', 'b'].map((item) => (
        <ReactRadioItem key={item} value={item}>
          <ReactRadioInput aria-label={item} data-testid={`input-${item}`} />
          <ReactRadioControl>
            <ReactRadioIndicator />
          </ReactRadioControl>
        </ReactRadioItem>
      ))}
    </ReactRadioGroup>
  );
}

const groupSubjects: Record<string, GroupSubject> = {
  Checkbox: { kind: 'checkbox', render: reactCheckboxGroup },
  Radio: { kind: 'radio', render: reactRadioGroup },
  'core Checkbox.Group': { kind: 'checkbox', reference: true, render: coreCheckboxGroup },
  'core Radio.Group': { kind: 'radio', reference: true, render: coreRadioGroup },
};

interface GroupScenario {
  ui: ReactElement;
  drive?: () => Promise<void> | void;
  check: () => Promise<void> | void;
}

const groupEl = () => screen.getByTestId('group');
// The Segmented Control builds its native radios itself (they take no test id), so they are found by value inside the group.
const groupItem = (value: string) =>
  (screen.queryByTestId(`input-${value}`) ??
    screen.getByTestId('group').querySelector(`input[value="${value}"]`)!) as HTMLInputElement;

const GROUP_SCENARIOS: Record<string, (subject: GroupSubject) => GroupScenario> = {
  // Group-level data-invalid and aria-describedby live on the group, the one control the Field registers.
  'group inside Field (invalid, with description and error)': ({ kind, render: ctl }) => ({
    ui: (
      <FieldRoot invalid>
        <FieldLabel>Colours</FieldLabel>
        <FieldDescription data-testid="description">Pick</FieldDescription>
        <FieldError data-testid="error">Pick one</FieldError>
        {ctl({})}
      </FieldRoot>
    ),
    check: () => {
      const group = groupEl();
      expect(group.getAttribute('data-invalid'), 'data-invalid').toBe('');
      expect(
        dataNames(group).filter((name) => name !== 'data-orientation'),
        'group data-* attributes',
      ).toEqual(['data-invalid']);
      expect(tokens(group), 'group aria-describedby').toEqual([
        screen.getByTestId('description').id,
        screen.getByTestId('error').id,
      ]);
      // role=group has no aria-invalid in its allowed set; the radiogroup does.
      expect(group.getAttribute('aria-invalid'), 'group aria-invalid').toBe(
        kind === 'radio' ? 'true' : null,
      );
    },
  }),
  // The group is named by aria-labelledby pointing at the Field label (labelMode labelledby), never by a `for`.
  'group named by the Field label (labelledby)': ({ kind, render: ctl }) => ({
    ui: (
      <FieldRoot>
        <FieldLabel data-testid="label">Colours</FieldLabel>
        {ctl({})}
      </FieldRoot>
    ),
    check: () => {
      const group = groupEl();
      expect(group.getAttribute('aria-labelledby'), 'aria-labelledby').toBe(
        screen.getByTestId('label').id,
      );
      expect(screen.getByTestId('label').hasAttribute('for'), 'no dangling for').toBe(false);
      expect(screen.getByRole(kind === 'radio' ? 'radiogroup' : 'group', { name: 'Colours' })).toBe(
        group,
      );
    },
  }),
  // D5: the group's values reach the validator context (and D6: a change commits under validateOn blur).
  'group values reach the validator context, and a change commits under validateOn blur': ({
    kind,
    render: ctl,
  }) => {
    const seen: Array<[string, readonly string[] | undefined]> = [];
    return {
      ui: (
        <FieldRoot
          validate={(value, context) => {
            seen.push([value, context.values]);
            return null;
          }}
          validateOn="blur"
        >
          <FieldLabel>Colours</FieldLabel>
          {ctl({})}
        </FieldRoot>
      ),
      drive: async () => {
        expect(seen, 'nothing validated before the change').toEqual([]);
        click(groupItem('a'));
        await settle();
        if (kind === 'checkbox') {
          click(groupItem('b'));
          await settle();
        }
      },
      check: () => {
        // A Checkbox.Group offers every checked value in `context.values` (its `value` is the first); a
        // Radio.Group has one selected value and offers no list.
        expect(seen).toEqual(
          kind === 'checkbox'
            ? [
                ['a', ['a']],
                ['a', ['a', 'b']],
              ]
            : [['a', undefined]],
        );
      },
    };
  },
  // The group's own state flows to every item input as the same attributes a single toggle has.
  'group state reaches every item': ({ render: ctl }) => ({
    ui: ctl({ disabled: true, defaultValue: ['a'] }),
    check: () => {
      for (const value of ['a', 'b']) {
        expect(groupItem(value).disabled, `${value} disabled`).toBe(true);
        expect(groupItem(value).hasAttribute('data-disabled'), `${value} data-disabled`).toBe(true);
      }
      expect(groupItem('a').checked).toBe(true);
      expect(groupItem('a').hasAttribute('data-checked')).toBe(true);
      expect(groupItem('b').hasAttribute('data-checked')).toBe(false);
    },
  }),
};

const REQUIRED_GROUP_STATES = [
  'group inside Field (invalid, with description and error)',
  'group named by the Field label (labelledby)',
  'group values reach the validator context, and a change commits under validateOn blur',
  'group state reaches every item',
];

async function checkGroupRow(
  subject: GroupSubject,
  make: (subject: GroupSubject) => GroupScenario,
): Promise<void> {
  const scenario = make(subject);
  const view = render(scenario.ui);
  try {
    await scenario.drive?.();
    await scenario.check();
  } finally {
    view.unmount();
  }
}

const executedGroups: string[] = [];

describe.each(Object.entries(groupSubjects))('Forms parity (group): %s', (subjectName, subject) => {
  describe.each(Object.entries(GROUP_SCENARIOS))('%s', (stateName, make) => {
    executedGroups.push(`${subjectName} :: ${stateName}`);
    it('puts the group-level attributes where core puts them', async () => {
      await checkGroupRow(subject, make);
    });
  });
});

// ---------------------------------------------------------------------------
// Completeness guard for the toggles
// ---------------------------------------------------------------------------

/**
 * The core exports a react directory renders to be a toggle: every part of `@panux-ui/core/checkbox`,
 * `radio-group` and `switch`. The scan is on rendered JSX elements, resolving an `as` alias, exactly like
 * the FieldControl scan above, so an import alone never counts.
 */
const CORE_TOGGLE_ELEMENTS = new Set([
  'CheckboxRoot',
  'CheckboxInput',
  'CheckboxControl',
  'CheckboxIndicator',
  'CheckboxLabel',
  'CheckboxGroup',
  'RadioGroup',
  'RadioItem',
  'RadioInput',
  'RadioControl',
  'RadioIndicator',
  'RadioLabel',
  'SwitchRoot',
  'SwitchInput',
  'SwitchControl',
  'SwitchThumb',
  'SwitchLabel',
]);

/** The directories whose source renders a group part (`CheckboxGroup`, `RadioGroup`): they also need a group subject. */
const CORE_GROUP_ELEMENTS = new Set(['CheckboxGroup', 'RadioGroup']);

/** The react directories whose source renders one of the given core toggle elements. */
function toggleDirectories(
  sources: Map<string, string[]>,
  names: ReadonlySet<string> = CORE_TOGGLE_ELEMENTS,
): string[] {
  return [...sources]
    .filter(([, texts]) =>
      texts.some((text) => coreElementsRendered(text).some((element) => names.has(element.name))),
    )
    .map(([dir]) => dir)
    .sort();
}

interface RegisteredToggle {
  reference?: boolean;
  kind: CheckableKind;
}

/** What is wrong between the toggle directories, the registered subjects and the rows that ran. */
function toggleGuardProblems(
  directories: string[],
  groupDirectories: string[],
  checkable: Record<string, RegisteredToggle>,
  groups: Record<string, { reference?: boolean }>,
  ranCheckable: string[],
  ranGroups: string[],
): string[] {
  const problems: string[] = [];
  const registered = Object.entries(checkable)
    .filter(([, subject]) => !subject.reference)
    .map(([key]) => key);
  for (const dir of directories) {
    if (!registered.includes(dir))
      problems.push(
        `${dir} renders a core toggle part but has no entry in the checkable subjects table`,
      );
  }
  for (const key of registered) {
    if (!directories.includes(key))
      problems.push(
        `${key} is registered but no src/${key} source renders a core toggle part (stale entry)`,
      );
  }
  const registeredGroups = Object.entries(groups)
    .filter(([, subject]) => !subject.reference)
    .map(([key]) => key);
  for (const dir of groupDirectories) {
    if (!registeredGroups.includes(dir))
      problems.push(
        `${dir} renders a core group part but has no entry in the group subjects table`,
      );
  }
  for (const key of registeredGroups) {
    if (!groupDirectories.includes(key))
      problems.push(
        `${key} is registered as a group but no src/${key} source renders a core group part (stale entry)`,
      );
  }
  for (const [key, subject] of Object.entries(checkable)) {
    for (const state of rowsFor(subject.kind, CHECKABLE_SCENARIOS)) {
      if (!ranCheckable.includes(`${key} :: ${state}`))
        problems.push(`${key} has no row for "${state}"`);
    }
  }
  for (const key of Object.keys(groups)) {
    for (const state of REQUIRED_GROUP_STATES) {
      if (!ranGroups.includes(`${key} :: ${state}`))
        problems.push(`${key} has no group row for "${state}"`);
    }
  }
  return problems;
}

describe('Forms parity (checkable): completeness guard', () => {
  it('pins the checkable and group state matrices to the plan list', () => {
    expect(Object.keys(CHECKABLE_SCENARIOS).sort()).toEqual([...REQUIRED_CHECKABLE_STATES].sort());
    expect(Object.keys(GROUP_SCENARIOS).sort()).toEqual([...REQUIRED_GROUP_STATES].sort());
  });

  it('applies the indeterminate row to the Checkbox only and the label-for row to the single toggles only', () => {
    expect(rowsFor('checkbox', CHECKABLE_SCENARIOS)).toContain('indeterminate');
    expect(rowsFor('radio', CHECKABLE_SCENARIOS)).not.toContain('indeterminate');
    expect(rowsFor('switch', CHECKABLE_SCENARIOS)).not.toContain('indeterminate');
    expect(rowsFor('radio', CHECKABLE_SCENARIOS)).not.toContain(
      'inside Field: the Field label names the input',
    );
    expect(rowsFor('switch', CHECKABLE_SCENARIOS)).toContain(
      'inside Field: the Field label names the input',
    );
  });

  // On the real tree this is the live guard: it demands a `Checkbox`, `Radio` and `Switch` entry in the tables
  // the moment F2-4..6 add a react directory that renders a core toggle part, and the group entries when it
  // renders a group part. Today no such directory exists, so it proves the references ran every row.
  it('has an entry for every react directory that renders a core toggle part, no stale entry, and every subject has a row per state', () => {
    const sources = readReactSources();
    expect(
      toggleGuardProblems(
        toggleDirectories(sources),
        toggleDirectories(sources, CORE_GROUP_ELEMENTS),
        checkableSubjects,
        groupSubjects,
        executedCheckable,
        executedGroups,
      ),
    ).toEqual([]);
  });

  describe('on fixtures', () => {
    const CHECKBOX = `import { CheckboxRoot, CheckboxInput as Input } from '@panux-ui/core/checkbox';\nexport const Checkbox = (p) => <CheckboxRoot {...p}><Input /></CheckboxRoot>;\n`;
    const GROUPED = `import { CheckboxGroup } from '@panux-ui/core/checkbox';\nexport const G = (p) => <CheckboxGroup {...p} />;\n`;
    const SWITCH_NS = `import * as Switch from '@panux-ui/core/switch';\nexport const S = (p) => <Switch.SwitchRoot {...p} />;\n`;
    const IMPORT_ONLY = `import { CheckboxRoot } from '@panux-ui/core/checkbox';\nexport const X = () => <input />;\n`;
    const LOCAL = `import { CheckboxRoot } from './elsewhere';\nexport const X = (p) => <CheckboxRoot {...p} />;\n`;
    const FIELD_ONLY = `import { FieldControl } from '@panux-ui/core/field';\nexport const X = (p) => <FieldControl {...p} />;\n`;

    const everyCheckable = (keys: Record<string, CheckableKind>) =>
      Object.entries(keys).flatMap(([key, kind]) =>
        rowsFor(kind, CHECKABLE_SCENARIOS).map((state) => `${key} :: ${state}`),
      );
    const everyGroup = (keys: string[]) =>
      keys.flatMap((key) => REQUIRED_GROUP_STATES.map((state) => `${key} :: ${state}`));
    const refs = (): Record<string, RegisteredToggle> => ({
      'core Checkbox': { reference: true, kind: 'checkbox' },
    });
    const refGroups = (): Record<string, { reference?: boolean }> => ({
      'core Checkbox.Group': { reference: true },
    });

    it('finds a directory that renders a core toggle part (through an alias and a namespace import) and ignores import-only, a local module and Field parts', () => {
      expect(
        toggleDirectories(
          new Map([
            ['Checkbox', [CHECKBOX]],
            ['Switch', [SWITCH_NS]],
            ['Importer', [IMPORT_ONLY]],
            ['Local', [LOCAL]],
            ['Input', [FIELD_ONLY]],
          ]),
        ),
      ).toEqual(['Checkbox', 'Switch']);
      expect(
        toggleDirectories(new Map([['Checkbox', [CHECKBOX, GROUPED]]]), CORE_GROUP_ELEMENTS),
      ).toEqual(['Checkbox']);
      expect(toggleDirectories(new Map([['Checkbox', [CHECKBOX]]]), CORE_GROUP_ELEMENTS)).toEqual(
        [],
      );
    });

    it('is green when every toggle directory is registered and its subjects ran every row', () => {
      const checkable = { ...refs(), Checkbox: { kind: 'checkbox' as const } };
      const groups = { ...refGroups(), Checkbox: {} };
      expect(
        toggleGuardProblems(
          ['Checkbox'],
          ['Checkbox'],
          checkable,
          groups,
          everyCheckable({ 'core Checkbox': 'checkbox', Checkbox: 'checkbox' }),
          everyGroup(['core Checkbox.Group', 'Checkbox']),
        ),
      ).toEqual([]);
    });

    it('goes red for a directory that renders a toggle part without an entry, and for a group part without a group entry', () => {
      expect(
        toggleGuardProblems(
          ['Checkbox'],
          [],
          refs(),
          refGroups(),
          everyCheckable({ 'core Checkbox': 'checkbox' }),
          everyGroup(['core Checkbox.Group']),
        ),
      ).toEqual([
        'Checkbox renders a core toggle part but has no entry in the checkable subjects table',
      ]);
      const checkable = { ...refs(), Checkbox: { kind: 'checkbox' as const } };
      expect(
        toggleGuardProblems(
          ['Checkbox'],
          ['Checkbox'],
          checkable,
          refGroups(),
          everyCheckable({ 'core Checkbox': 'checkbox', Checkbox: 'checkbox' }),
          everyGroup(['core Checkbox.Group']),
        ),
      ).toEqual([
        'Checkbox renders a core group part but has no entry in the group subjects table',
      ]);
    });

    it('goes red for a stale entry (registered, no source renders a toggle part)', () => {
      const checkable = { ...refs(), Gone: { kind: 'switch' as const } };
      expect(
        toggleGuardProblems(
          [],
          [],
          checkable,
          refGroups(),
          everyCheckable({ 'core Checkbox': 'checkbox', Gone: 'switch' }),
          everyGroup(['core Checkbox.Group']),
        ),
      ).toEqual([
        'Gone is registered but no src/Gone source renders a core toggle part (stale entry)',
      ]);
      const groups = { ...refGroups(), Gone: {} };
      expect(
        toggleGuardProblems(
          [],
          [],
          refs(),
          groups,
          everyCheckable({ 'core Checkbox': 'checkbox' }),
          everyGroup(['core Checkbox.Group', 'Gone']),
        ),
      ).toEqual([
        'Gone is registered as a group but no src/Gone source renders a core group part (stale entry)',
      ]);
    });

    it('goes red when a subject lost a row, and honours the kinds (a Switch owes no indeterminate row)', () => {
      const lost = everyCheckable({ 'core Checkbox': 'checkbox' }).filter(
        (row) => row !== 'core Checkbox :: indeterminate',
      );
      expect(
        toggleGuardProblems([], [], refs(), refGroups(), lost, everyGroup(['core Checkbox.Group'])),
      ).toEqual(['core Checkbox has no row for "indeterminate"']);
      expect(
        toggleGuardProblems(
          [],
          [],
          { 'core Switch': { reference: true, kind: 'switch' } },
          {},
          everyCheckable({ 'core Switch': 'switch' }),
          [],
        ),
      ).toEqual([]);
    });

    it('goes red when a group subject lost a row', () => {
      const rows = everyGroup(['core Checkbox.Group']).filter(
        (row) => !row.includes('named by the Field label'),
      );
      expect(
        toggleGuardProblems(
          [],
          [],
          refs(),
          refGroups(),
          everyCheckable({ 'core Checkbox': 'checkbox' }),
          rows,
        ),
      ).toEqual([
        'core Checkbox.Group has no group row for "group named by the Field label (labelledby)"',
      ]);
    });
  });
});

// ---------------------------------------------------------------------------
// The checkable row assertions go red on a broken toggle
// ---------------------------------------------------------------------------

describe('Forms parity (checkable): the row assertions catch a broken toggle', () => {
  /** The core checkbox, with the input mutated after mount. */
  const tamper = (mutate: (element: HTMLInputElement) => void): CheckableSubject => ({
    kind: 'checkbox',
    render: (props) => {
      const { 'aria-label': label, 'data-testid': testId, ...root } = props;
      return (
        <CoreCheckboxRoot {...root}>
          <CoreCheckboxInput
            aria-label={label}
            data-testid={testId}
            ref={(element) => {
              if (element) queueMicrotask(() => mutate(element));
            }}
          />
        </CoreCheckboxRoot>
      );
    },
  });

  it('red when data-checked is dropped from a checked input', async () => {
    const broken = tamper((element) => element.removeAttribute('data-checked'));
    await expect(checkCheckableRow(broken, CHECKABLE_SCENARIOS.checked!)).rejects.toThrow(
      /data-\* attributes/,
    );
  });

  it('red when data-checked is written as "true" (it is a presence attribute)', async () => {
    const broken = tamper((element) => element.setAttribute('data-checked', 'true'));
    await expect(checkCheckableRow(broken, CHECKABLE_SCENARIOS.checked!)).rejects.toThrow(
      /data-checked/,
    );
  });

  it('red when data-indeterminate is dropped from a mixed input', async () => {
    const broken = tamper((element) => element.removeAttribute('data-indeterminate'));
    await expect(checkCheckableRow(broken, CHECKABLE_SCENARIOS.indeterminate!)).rejects.toThrow(
      /data-\* attributes/,
    );
  });

  it('red when the Checkbox grows a data-state (reserved for the Switch lifecycle)', async () => {
    const broken = tamper((element) => element.setAttribute('data-state', 'idle'));
    await expect(checkCheckableRow(broken, CHECKABLE_SCENARIOS.unchecked!)).rejects.toThrow(
      /data-\* attributes/,
    );
  });

  it('red when the native indeterminate property is lost', async () => {
    const broken = tamper((element) => {
      element.indeterminate = false;
    });
    await expect(checkCheckableRow(broken, CHECKABLE_SCENARIOS.indeterminate!)).rejects.toThrow(
      /indeterminate/,
    );
  });

  it('red when aria-invalid is dropped, and when aria-describedby is dropped inside a Field', async () => {
    const noInvalid = tamper((element) => element.removeAttribute('aria-invalid'));
    await expect(checkCheckableRow(noInvalid, CHECKABLE_SCENARIOS.invalid!)).rejects.toThrow(
      /aria-invalid/,
    );
    const noDescribed = tamper((element) => element.removeAttribute('aria-describedby'));
    await expect(
      checkCheckableRow(noDescribed, CHECKABLE_SCENARIOS['inside Field']!),
    ).rejects.toThrow(/aria-describedby/);
  });

  it('red when a read-only input loses aria-readonly', async () => {
    const broken = tamper((element) => element.removeAttribute('aria-readonly'));
    await expect(checkCheckableRow(broken, CHECKABLE_SCENARIOS['read-only']!)).rejects.toThrow(
      /aria-readonly/,
    );
  });

  it('red when a Switch loses its data-state', async () => {
    const sw: CheckableSubject = {
      kind: 'switch',
      render: (props) => {
        const { 'aria-label': label, 'data-testid': testId, ...root } = props;
        return (
          <CoreSwitchRoot
            {...root}
            checked={root.checked === undefined ? undefined : root.checked === true}
            defaultChecked={
              root.defaultChecked === undefined ? undefined : root.defaultChecked === true
            }
          >
            <CoreSwitchInput
              aria-label={label}
              data-testid={testId}
              ref={(element) => {
                if (element) queueMicrotask(() => element.removeAttribute('data-state'));
              }}
            />
          </CoreSwitchRoot>
        );
      },
    };
    await expect(checkCheckableRow(sw, CHECKABLE_SCENARIOS.unchecked!)).rejects.toThrow(
      /data-\* attributes/,
    );
  });

  it('green on every untouched reference row (the checks are not vacuous the other way)', async () => {
    for (const [subjectName, subject] of Object.entries(REFERENCE_CHECKABLE)) {
      for (const [name, def] of Object.entries(CHECKABLE_SCENARIOS)) {
        if (def.kinds && !def.kinds.includes(subject.kind)) continue;
        try {
          await checkCheckableRow(subject, def);
        } catch (e) {
          throw new Error(`${subjectName} :: ${name}: ${(e as Error).message}`);
        }
      }
    }
  });
});

// ---------------------------------------------------------------------------
// F3 completeness (F3-5): Native Select, Number Input, Slider (PENDING until F3-6..8)
// ---------------------------------------------------------------------------
//
// The react components do not exist yet, so no row here imports them. Two routes, one guard:
// - `NativeSelect` renders core's `FieldControl as="select"`, so the control guard above ALREADY demands a
//   `subjects` entry the moment its directory exists; this guard names it too (a clear message).
// - `NumberInput` and `Slider` register through `useFieldCompositeControl`, not `FieldControl`, so no source
//   scan finds them; they are listed in `F3_PARITY_DIRS`. When one exists it owes an entry in
//   `f3CompositeSubjects` (the F3 matrix: the Forms five `data-*` set, aria-invalid, aria-describedby tokens,
//   the native disabled/required/readonly state, validity.customError mirroring, inside Field, Fieldset and
//   a disabled Fieldset, controlled and uncontrolled, inside a FieldFormContext). The entry is added with
//   the component: NumberInput's is in (F3-7), the Slider's is in (F3-8).
const F3_PARITY_DIRS: Record<string, 'FieldControl' | 'composite'> = {
  NativeSelect: 'FieldControl',
  NumberInput: 'composite',
  Slider: 'composite',
};
function SliderSubject({
  'data-testid': testId,
  'aria-label': ariaLabel,
  name,
  disabled,
  required,
  readOnly,
  invalid,
}: ControlProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (testId) rootRef.current?.querySelector('input')?.setAttribute('data-testid', testId);
  });
  return (
    <SliderRoot ref={rootRef} {...{ disabled, required, readOnly, invalid }} name={name}>
      <SliderTrack>
        <SliderRange />
      </SliderTrack>
      <SliderThumb aria-label={ariaLabel} />
    </SliderRoot>
  );
}

/**
 * The composite subjects (F3-7: NumberInput; F3-8: Slider). The flags go on the Root (the
 * state owner), the test id and the name on the visible input, the element the matrix reads, as a
 * Field's control is the input. The steppers render too, so their disabled state follows the flags.
 */
const f3CompositeSubjects: Record<string, Subject | undefined> = {
  NumberInput: {
    render: ({
      'data-testid': testId,
      'aria-label': ariaLabel,
      name,
      disabled,
      required,
      readOnly,
      invalid,
    }) => (
      <NumberInputRoot {...{ disabled, required, readOnly, invalid }} name={name}>
        <NumberInputInput data-testid={testId} aria-label={ariaLabel} />
        <NumberInputDecrement />
        <NumberInputIncrement />
      </NumberInputRoot>
    ),
  },
  // The Slider's control is the hidden range input inside the Thumb, which takes no DOM props of its own
  // (the Thumb sends only aria-label, aria-labelledby, aria-describedby and id to it). The matrix finds the
  // control by test id, so `SliderSubject` stamps the id on that input from a layout effect (a plain attribute
  // React does not manage). The flags go on the Root; the single thumb is the Field's control.
  Slider: {
    render: (props) => <SliderSubject {...props} />,
  },
};

/** What is wrong between the F3 directories that exist (with sources), the control table and the composite table. */
function f3ParityProblems(
  existingDirs: string[],
  controlKeys: string[],
  compositeKeys: string[],
): string[] {
  const problems: string[] = [];
  for (const [dir, route] of Object.entries(F3_PARITY_DIRS)) {
    const exists = existingDirs.includes(dir);
    const registered = (route === 'FieldControl' ? controlKeys : compositeKeys).includes(dir);
    const table = route === 'FieldControl' ? 'subjects' : 'f3CompositeSubjects';
    if (exists && !registered) problems.push(`${dir} exists but has no entry in the ${table} table`);
    if (!exists && registered) problems.push(`${dir} is registered in ${table} but src/${dir} has no source (stale entry)`);
  }
  return problems;
}

describe.each(
  Object.entries(f3CompositeSubjects).filter((entry): entry is [string, Subject] => entry[1] !== undefined),
)('Forms parity (F3 composite): %s', (_name, subject) => {
  describe.each(FLAG_SETS)('standalone with props equals inside a Field: %s', (_label, flags) => {
    it('has the same data-*, aria-invalid and native attributes on both paths', async () => {
      await checkPair(subject, flags);
    });
  });

  describe.each([['no flags', {} as Flags], ...FLAG_SETS])('placement invariance: %s', (_label, flags) => {
    it('has identical control attributes and Root state attributes in all four placements', () => {
      const [first, ...others] = PLACEMENTS.map((placement) => placed(subject, flags, placement));
      for (const other of others) {
        expect(other.control).toEqual(first!.control);
        expect(other.rootData).toEqual(first!.rootData);
      }
      expect(first!.rootData).toContain('data-label-placement');
    });
  });
});

describe('Forms parity (F3): completeness guard', () => {
  it('has an entry for every existing NativeSelect, NumberInput and Slider directory, and no stale entry', () => {
    const sources = readReactSources();
    const existing = Object.keys(F3_PARITY_DIRS).filter((dir) => (sources.get(dir) ?? []).length > 0);
    expect(
      f3ParityProblems(existing, Object.keys(subjects), Object.keys(f3CompositeSubjects)),
    ).toEqual([]);
  });

  it('names the three F3 subjects and the route each takes', () => {
    expect(F3_PARITY_DIRS).toEqual({
      NativeSelect: 'FieldControl',
      NumberInput: 'composite',
      Slider: 'composite',
    });
  });

  it('goes red on fixtures: a directory without an entry, a stale entry, and green when registered', () => {
    expect(f3ParityProblems([], ['Input'], [])).toEqual([]);
    expect(f3ParityProblems(['NativeSelect', 'Slider'], [], [])).toEqual([
      'NativeSelect exists but has no entry in the subjects table',
      'Slider exists but has no entry in the f3CompositeSubjects table',
    ]);
    expect(f3ParityProblems(['NativeSelect', 'NumberInput'], ['NativeSelect'], ['NumberInput'])).toEqual(
      [],
    );
    expect(f3ParityProblems([], ['NativeSelect'], ['Slider'])).toEqual([
      'NativeSelect is registered in subjects but src/NativeSelect has no source (stale entry)',
      'Slider is registered in f3CompositeSubjects but src/Slider has no source (stale entry)',
    ]);
  });
});

// ---------------------------------------------------------------------------
// F4 completeness (F4-4): Segmented Control, Select (PENDING until F4-5 and F4-6)
// ---------------------------------------------------------------------------
//
// The react components do not exist yet, so no row here imports them. Neither renders `FieldControl` or a
// core toggle part directly (the Segmented Control renders core `SegmentedControlRoot` and `Item`, the
// Select core `SelectTrigger` and friends), so no source scan above finds them; they are named here, each
// with the route it takes, and the moment a directory exists it owes an entry:
// - `SegmentedControl` is a radiogroup, so it takes the GROUP matrix (`GROUP_SCENARIOS`: group-level
//   data-invalid and aria-describedby, named by the Field label through aria-labelledby, group values reach
//   the validator, group state reaches every item), in `f4GroupSubjects`, keyed by the directory name. The
//   subject renders two items `a` and `b` with `data-testid="group"` on the Root and `input-a`, `input-b`
//   on the native radios, exactly as `reactRadioGroup` does for the Radio.
// - `Select` registers through `useFieldCompositeControl`, so it takes the composite matrix (the Forms five
//   `data-*` set, aria-invalid, aria-describedby tokens, the native disabled/required/readonly state,
//   standalone equals inside a Field, placement invariance), in `f4CompositeSubjects`. Its control is the
//   Trigger button (`labelMode: 'for'`); the subject stamps the test id on it.
const F4_PARITY_DIRS: Record<string, 'group' | 'composite'> = {
  SegmentedControl: 'group',
  Select: 'composite',
};

/** The Segmented Control subject: two items `a` and `b`, the Root is the group, each native radio carries `input-<value>`. */
function reactSegmentedControl(props: GroupProps): ReactElement {
  const { value, defaultValue, ...rest } = props;
  return (
    <SegmentedControl.Root
      data-testid="group"
      name="g"
      value={value === undefined ? undefined : (value[0] ?? '')}
      defaultValue={defaultValue === undefined ? undefined : (defaultValue[0] ?? '')}
      {...rest}
    >
      {['a', 'b'].map((item) => (
        <SegmentedControl.Item key={item} value={item} aria-label={item}>
          {item}
        </SegmentedControl.Item>
      ))}
    </SegmentedControl.Root>
  );
}

/** The Segmented Control subject (the radio group matrix; the checked attribute set is the Radio's). */
const f4GroupSubjects: Record<string, GroupSubject> = {
  SegmentedControl: { kind: 'radio', render: reactSegmentedControl },
};

/**
 * The Select subject. The flags and the value go on the Root (the state owner); the test id, the name for the
 * accessibility tree and the Field wiring land on the Trigger, the element the matrix reads, as a Field's control
 * is the Trigger button (`labelMode: 'for'`). The hidden native select carries the form name.
 */
const f4CompositeSubjects: Record<string, Subject> = {
  Select: {
    render: ({
      'data-testid': testId,
      'aria-label': ariaLabel,
      name,
      disabled,
      required,
      readOnly,
      invalid,
      value,
      defaultValue,
      onValueChange,
    }) => (
      <SelectRoot {...{ disabled, required, readOnly, invalid, value, defaultValue, onValueChange }} name={name}>
        <SelectTrigger data-testid={testId} aria-label={ariaLabel}>
          <SelectValue placeholder="Pick" />
          <SelectIcon />
        </SelectTrigger>
        <SelectContent>
          <SelectViewport>
            <SelectItem value="a">
              <SelectItemText>A</SelectItemText>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectRoot>
    ),
  },
};

const executedF4Groups: string[] = [];
const executedF4Composites: string[] = [];

/** What is wrong between the F4 directories that exist (with sources), the two tables and the group rows that ran. */
function f4ParityProblems(
  existingDirs: string[],
  groupKeys: string[],
  compositeKeys: string[],
  ranGroups: string[],
  ranComposites: string[] = [],
): string[] {
  const problems: string[] = [];
  for (const [dir, route] of Object.entries(F4_PARITY_DIRS)) {
    const exists = existingDirs.includes(dir);
    const keys = route === 'group' ? groupKeys : compositeKeys;
    const table = route === 'group' ? 'f4GroupSubjects' : 'f4CompositeSubjects';
    if (exists && !keys.includes(dir)) problems.push(`${dir} exists but has no entry in the ${table} table`);
    if (!exists && keys.includes(dir))
      problems.push(`${dir} is registered in ${table} but src/${dir} has no source (stale entry)`);
  }
  for (const key of groupKeys) {
    for (const state of REQUIRED_GROUP_STATES) {
      if (!ranGroups.includes(`${key} :: ${state}`)) problems.push(`${key} has no group row for "${state}"`);
    }
  }
  for (const key of compositeKeys) {
    if (!ranComposites.some((row) => row.startsWith(`${key} :: `))) problems.push(`${key} ran 0 composite rows`);
  }
  return problems;
}

describe.each(Object.entries(f4GroupSubjects))('Forms parity (F4 group): %s', (subjectName, subject) => {
  describe.each(Object.entries(GROUP_SCENARIOS))('%s', (stateName, make) => {
    executedF4Groups.push(`${subjectName} :: ${stateName}`);
    it('puts the group-level attributes where core puts them', async () => {
      await checkGroupRow(subject, make);
    });
  });
});

describe.each(Object.entries(f4CompositeSubjects))('Forms parity (F4 composite): %s', (subjectName, subject) => {
  describe.each(FLAG_SETS)('standalone with props equals inside a Field: %s', (label, flags) => {
    it('has the same data-*, aria-invalid and native attributes on both paths', async () => {
      executedF4Composites.push(`${subjectName} :: pair :: ${label}`);
      await checkPair(subject, flags);
    });
  });

  describe.each([['no flags', {} as Flags], ...FLAG_SETS])('placement invariance: %s', (label, flags) => {
    it('has identical control attributes and Root state attributes in all four placements', () => {
      executedF4Composites.push(`${subjectName} :: placement :: ${label}`);
      const [first, ...others] = PLACEMENTS.map((placement) => placed(subject, flags, placement));
      for (const other of others) {
        expect(other.control).toEqual(first!.control);
        expect(other.rootData).toEqual(first!.rootData);
      }
    });
  });
});

describe('Forms parity (F4): completeness guard', () => {
  it('has an entry for every existing SegmentedControl and Select directory, a group row per state for the Segmented Control, and no stale entry', () => {
    const sources = readReactSources();
    const existing = Object.keys(F4_PARITY_DIRS).filter((dir) => (sources.get(dir) ?? []).length > 0);
    expect(
      f4ParityProblems(
        existing,
        Object.keys(f4GroupSubjects),
        Object.keys(f4CompositeSubjects),
        executedF4Groups,
        executedF4Composites,
      ),
    ).toEqual([]);
  });

  it('names the two F4 subjects and the route each takes, and the group route runs the same four states the Radio group does', () => {
    expect(F4_PARITY_DIRS).toEqual({ SegmentedControl: 'group', Select: 'composite' });
    expect(REQUIRED_GROUP_STATES).toHaveLength(4);
  });

  it('goes red on fixtures: a directory without an entry, a stale entry, a group without its rows, and green when registered', () => {
    const rows = (key: string) => REQUIRED_GROUP_STATES.map((state) => `${key} :: ${state}`);
    expect(f4ParityProblems([], [], [], [])).toEqual([]);
    expect(f4ParityProblems(['SegmentedControl', 'Select'], [], [], [])).toEqual([
      'SegmentedControl exists but has no entry in the f4GroupSubjects table',
      'Select exists but has no entry in the f4CompositeSubjects table',
    ]);
    expect(
      f4ParityProblems(['SegmentedControl', 'Select'], ['SegmentedControl'], ['Select'], rows('SegmentedControl'), ['Select :: pair :: x']),
    ).toEqual([]);
    expect(f4ParityProblems([], ['SegmentedControl'], ['Select'], rows('SegmentedControl'), ['Select :: pair :: x'])).toEqual([
      'SegmentedControl is registered in f4GroupSubjects but src/SegmentedControl has no source (stale entry)',
      'Select is registered in f4CompositeSubjects but src/Select has no source (stale entry)',
    ]);
    expect(
      f4ParityProblems(['SegmentedControl'], ['SegmentedControl'], [], rows('SegmentedControl').slice(1)),
    ).toEqual([`SegmentedControl has no group row for "${REQUIRED_GROUP_STATES[0]}"`]);
    // A composite subject that ran no rows is a failure, as for a group.
    expect(f4ParityProblems(['Select'], [], ['Select'], [], [])).toEqual(['Select ran 0 composite rows']);
    expect(f4ParityProblems(['Select'], [], ['Select'], [], ['Select :: pair :: x'])).toEqual([]);
    // The table keys are directory names: the Select sits in the composite table, never the group one.
    expect(f4ParityProblems(['Select'], ['Select'], [], rows('Select'))).toEqual([
      'Select exists but has no entry in the f4CompositeSubjects table',
    ]);
  });
});
