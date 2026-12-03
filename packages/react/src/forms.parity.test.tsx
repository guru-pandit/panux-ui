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
import { act, fireEvent, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { FieldRoot as ReactFieldRoot } from './Field/Field';
import { FieldsetLegend, FieldsetRoot } from './Fieldset/Fieldset';
import { FormRoot as ReactFormRoot } from './Form/Form';
import { Input } from './Input/Input';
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

type ControlElement = HTMLInputElement | HTMLTextAreaElement;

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
    expect(element.required, 'required').toBe(native.required);
    expect(element.readOnly, 'readOnly').toBe(native.readOnly);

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
    required: element.required,
    readOnly: element.readOnly,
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
describe.each(Object.entries(subjects))('Forms parity: placement invariance: %s', (_name, subject) => {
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
        dataNames(
          render(<FieldRoot {...flags} data-testid="plain" />).getByTestId('plain'),
        ),
      );
    });
  });
});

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
          if (element) queueMicrotask(() => mutate(element));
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
