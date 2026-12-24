import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * G5 pin (BQ-8 guard family, .claude/context/testing-strategy.md §RSC guard
 * family). The guard itself is the docs `next build`: it only proves the
 * library is Server Component safe if `BlockquoteDemos.tsx` really is a server
 * module that imports and renders an `asChild` component. Next 16 refuses a
 * hook import in a server module at import time and Flight refuses a non-null
 * `ref` at prerender, neither of which jsdom or react-dom/server can see. This
 * test fails if someone silences that proof by adding a directive back (the
 * easy "fix" for a red build) or by dropping the `asChild` demos.
 */
const source = readFileSync(join(__dirname, 'BlockquoteDemos.tsx'), 'utf8');

/** A directive is a standalone string statement; mentions inside comments do not match. */
const directive = /^\s*['"]use (client|server)['"];?\s*$/m;

describe('BlockquoteDemos.tsx stays a server module (the BQ-8 / D12 proof)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(source).not.toMatch(directive);
  });

  it('imports an asChild-capable component subpath and renders it with asChild', () => {
    expect(source).toMatch(/from '@panux-ui\/react\/blockquote'/);
    expect(source).toMatch(/<Blockquote\.Root asChild>/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(source).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(source).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(source).not.toMatch(/\sref=\{/);
  });
});

/**
 * BQ8-2 pin for Prose: `ProseDemos.tsx` is the end-to-end proof that
 * `<Prose asChild>` renders in a Server Component. Same reasoning as above.
 */
const proseSource = readFileSync(join(__dirname, 'ProseDemos.tsx'), 'utf8');

describe('ProseDemos.tsx stays a server module (the BQ8-2 proof for Prose)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(proseSource).not.toMatch(directive);
  });

  it('imports the prose subpath and renders it with asChild', () => {
    expect(proseSource).toMatch(/from '@panux-ui\/react\/prose'/);
    expect(proseSource).toMatch(/<Prose asChild>/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(proseSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(proseSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(proseSource).not.toMatch(/\sref=\{/);
  });
});

/**
 * G5 pin for Button: `ButtonServerDemos.tsx` is the end-to-end proof that a
 * `Button` with no `onAction` and no `state` (including `asChild`) renders in a
 * Server Component. Same reasoning as above.
 */
const buttonSource = readFileSync(join(__dirname, 'ButtonServerDemos.tsx'), 'utf8');

describe('ButtonServerDemos.tsx stays a server module (the G5 proof for Button)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(buttonSource).not.toMatch(directive);
  });

  it('imports the button subpath and renders it with asChild', () => {
    expect(buttonSource).toMatch(/from '@panux-ui\/react\/button'/);
    expect(buttonSource).toMatch(/<Button asChild/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(buttonSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(buttonSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(buttonSource).not.toMatch(/\sref=\{/);
  });

  it('never sets onAction or state, which would switch Button to its client form', () => {
    expect(buttonSource).not.toMatch(/\b(onAction|state)=/);
  });
});

/**
 * G5 pin for Input: `FormsServerDemos.tsx` is the end-to-end proof that an
 * `Input` (a server-safe wrapper over the client field control of
 * `@panux-ui/core/field`, reached as a client reference) renders in a Server
 * Component with native constraints only, including `asChild`. Same reasoning as above.
 */
const formsSource = readFileSync(join(__dirname, 'FormsServerDemos.tsx'), 'utf8');

describe('FormsServerDemos.tsx stays a server module (the G5 proof for Input)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(formsSource).not.toMatch(directive);
  });

  it('imports the input subpath and renders it with asChild', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/input'/);
    expect(formsSource).toMatch(/<Input asChild/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(formsSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(formsSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(formsSource).not.toMatch(/\sref=\{/);
  });

  it('uses native constraints only: no onValueChange and no core import, which need a client', () => {
    expect(formsSource).not.toMatch(/\bonValueChange\b/);
    expect(formsSource).not.toMatch(/@panux-ui\/core/);
    expect(formsSource).toMatch(/\brequired\b/);
  });
});

/**
 * G5 pin for Field: `FieldServerRenderedExample` in `FormsServerDemos.tsx` is the
 * end-to-end proof that `Field.Root`, `Field.Label`, `Field.Description` and an
 * `Input` render in a Server Component with native constraints only. Same file and
 * same reasoning as above: this test fails if the demo is dropped or turned into
 * client code.
 */
describe('FormsServerDemos.tsx also keeps the Field proof (G5 for Field)', () => {
  it('imports the field subpath and renders the Field parts', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/field'/);
    expect(formsSource).toMatch(/export function FieldServerRenderedExample\b/);
    expect(formsSource).toMatch(/<Field\.Root\b/);
    expect(formsSource).toMatch(/<Field\.Label>/);
    expect(formsSource).toMatch(/<Field\.Description>/);
  });

  it('passes no function prop to Field.Root (no validate, no onInvalidChange): those need a client', () => {
    expect(formsSource).not.toMatch(/\bvalidate=/);
    expect(formsSource).not.toMatch(/\bonInvalidChange\b/);
  });
});

/**
 * G5 pin for Textarea and Fieldset: `TextareaServerRenderedExample` and
 * `FieldsetServerRenderedExample` in `FormsServerDemos.tsx` are the end-to-end proof that
 * `Textarea` (with `asChild` too) and the `Fieldset` parts render in a Server Component
 * with native constraints only. Same file and same reasoning as above: this test fails if
 * a demo is dropped or turned into client code (the no-directive, no-hook and no-handler
 * checks above run over the whole file).
 */
describe('FormsServerDemos.tsx also keeps the Textarea and Fieldset proofs (G5)', () => {
  it('imports the textarea subpath and renders it, with asChild and inside a Field', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/textarea'/);
    expect(formsSource).toMatch(/export function TextareaServerRenderedExample\b/);
    expect(formsSource).toMatch(/<Textarea asChild/);
    expect(formsSource).toMatch(/<Textarea[^>]*\brows=\{3\}/s);
  });

  it('imports the fieldset subpath and renders the four-part tree', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/fieldset'/);
    expect(formsSource).toMatch(/export function FieldsetServerRenderedExample\b/);
    expect(formsSource).toMatch(/<Fieldset\.Root>/);
    expect(formsSource).toMatch(/<Fieldset\.Legend>/);
    expect(formsSource).toMatch(/<Fieldset\.Description>/);
  });
});

/**
 * G5 pin for the toggles: `CheckboxServerRenderedExample`, `RadioServerRenderedExample` and
 * `SwitchServerRenderedExample` in `FormsServerDemos.tsx` are the end-to-end proof that `Checkbox`
 * (with a group and `asChild`), `Radio` (a group, with `asChild`) and `Switch` (with `asChild`) render
 * in a Server Component with native constraints only (a handler such as `onAction` cannot cross, so
 * the lifecycle demos live in the client module). The no-directive, no-hook and no-handler checks
 * above run over the whole file.
 */
describe('FormsServerDemos.tsx also keeps the Checkbox, Radio and Switch proofs (G5)', () => {
  it('imports the checkbox subpath and renders a single checkbox, a group and an asChild root', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/checkbox'/);
    expect(formsSource).toMatch(/export function CheckboxServerRenderedExample\b/);
    expect(formsSource).toMatch(/<Checkbox\.Group\b/);
    expect(formsSource).toMatch(/<Checkbox\.Root asChild\b/);
  });

  it('imports the radio subpath and renders a group and an asChild group', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/radio'/);
    expect(formsSource).toMatch(/export function RadioServerRenderedExample\b/);
    expect(formsSource).toMatch(/<Radio\.Group\b/);
    expect(formsSource).toMatch(/<Radio\.Group asChild\b/);
  });

  it('imports the switch subpath and renders the root, with asChild', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/switch'/);
    expect(formsSource).toMatch(/export function SwitchServerRenderedExample\b/);
    expect(formsSource).toMatch(/<Switch\.Root\b/);
    expect(formsSource).toMatch(/<Switch\.Root asChild\b/);
  });
});

/**
 * G5 pin for the F3 controls: `NativeSelectServerRenderedExample`, `NumberInputServerRenderedExample`
 * and `SliderServerRenderedExample` in `FormsServerDemos.tsx` are the end-to-end proof that
 * `NativeSelect`, `NumberInput` and `Slider` render in a Server Component with native constraints only
 * (a handler such as `onValueChange` cannot cross, so the controlled and commit demos live in the
 * client modules). The no-directive, no-hook and no-handler checks above run over the whole file.
 */
describe('FormsServerDemos.tsx also keeps the NativeSelect, NumberInput and Slider proofs (G5)', () => {
  it('imports the native-select subpath and renders a select, a read-only one and an asChild one', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/native-select'/);
    expect(formsSource).toMatch(/export function NativeSelectServerRenderedExample\b/);
    expect(formsSource).toMatch(/<NativeSelect\b[^>]*\bplaceholder=/s);
    expect(formsSource).toMatch(/<NativeSelect\b[^>]*\breadOnly\b/s);
    expect(formsSource).toMatch(/<NativeSelect asChild>/);
  });

  it('imports the number-input subpath and renders the root with its three parts, with asChild', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/number-input'/);
    expect(formsSource).toMatch(/export function NumberInputServerRenderedExample\b/);
    expect(formsSource).toMatch(/<NumberInput\.Root\b/);
    expect(formsSource).toMatch(/<NumberInput\.Increment \/>/);
    expect(formsSource).toMatch(/<NumberInput\.Root asChild\b/);
  });

  it('imports the slider subpath and renders a single thumb, a range and an asChild root', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/slider'/);
    expect(formsSource).toMatch(/export function SliderServerRenderedExample\b/);
    expect(formsSource).toMatch(/<Slider\.Root\b/);
    expect(formsSource).toMatch(/aria-label="Maximum price"/);
    expect(formsSource).toMatch(/<Slider\.Root asChild\b/);
  });
});

/**
 * G5 pin for the F4 controls: `SegmentedControlServerRenderedExample` and `SelectServerRenderedExample`
 * in `FormsServerDemos.tsx` are the end-to-end proof that `SegmentedControl` and `Select` render in a
 * Server Component with native constraints only (a handler such as `onValueChange` cannot cross, so
 * the controlled demos live in the client modules). The no-directive, no-hook and no-handler checks
 * above run over the whole file.
 */
describe('FormsServerDemos.tsx also keeps the SegmentedControl and Select proofs (G5)', () => {
  it('imports the segmented-control subpath and renders a group, a read-only one and an asChild one', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/segmented-control'/);
    expect(formsSource).toMatch(/export function SegmentedControlServerRenderedExample\b/);
    expect(formsSource).toMatch(/<SegmentedControl\.Root\b[^>]*\breadOnly\b/s);
    expect(formsSource).toMatch(/<SegmentedControl\.Root asChild\b/);
  });

  it('imports the select subpath and renders the full tree, a read-only select and an asChild trigger', () => {
    expect(formsSource).toMatch(/from '@panux-ui\/react\/select'/);
    expect(formsSource).toMatch(/export function SelectServerRenderedExample\b/);
    expect(formsSource).toMatch(/<Select\.Root\b[^>]*\brequired\b/s);
    expect(formsSource).toMatch(/<Select\.Root\b[^>]*\breadOnly\b/s);
    expect(formsSource).toMatch(/<Select\.Trigger asChild>/);
    expect(formsSource).toMatch(/<Select\.Value>Banana<\/Select\.Value>/);
  });
});

/**
 * G5 pin for Icon: `IconDemos.tsx` is the end-to-end proof that `Icon` (decorative, labelled,
 * mirrored and with `asChild`) renders in a Server Component. Same reasoning as above: the docs
 * `next build` is the guard, this test fails if the directive, a hook, a handler or a ref is
 * added back.
 */
const iconSource = readFileSync(join(__dirname, 'IconDemos.tsx'), 'utf8');

describe('IconDemos.tsx stays a server module (the G5 proof for Icon)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(iconSource).not.toMatch(directive);
  });

  it('imports the icon subpath and renders it with asChild and with a label', () => {
    expect(iconSource).toMatch(/from '@panux-ui\/react\/icon'/);
    expect(iconSource).toMatch(/<Icon asChild/);
    expect(iconSource).toMatch(/<Icon[^>]*\blabel=/s);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(iconSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(iconSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(iconSource).not.toMatch(/\sref=\{/);
  });
});

/**
 * G5 pin for Tag: `TagServerDemos.tsx` is the end-to-end proof that `Tag` (Root, Label,
 * RemoveButton and Group, with `asChild` and a remove button that is a plain submit button)
 * renders in a Server Component. A remove button with no `onRemove` and no `onClick` attaches no
 * click handler, so it is plain markup; the demos that hold state live in `TagDemos.tsx`. Same
 * reasoning as above: this test fails if the directive, a hook, a handler or a ref is added back.
 */
const tagSource = readFileSync(join(__dirname, 'TagServerDemos.tsx'), 'utf8');

describe('TagServerDemos.tsx stays a server module (the G5 proof for Tag)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(tagSource).not.toMatch(directive);
  });

  it('imports the tag subpath and renders the four parts, with asChild', () => {
    expect(tagSource).toMatch(/from '@panux-ui\/react\/tag'/);
    expect(tagSource).toMatch(/<Tag\.Root\b/);
    expect(tagSource).toMatch(/<Tag\.Label>/);
    expect(tagSource).toMatch(/<Tag\.RemoveButton\b/);
    expect(tagSource).toMatch(/<Tag\.Group\b/);
    expect(tagSource).toMatch(/<Tag\.Root\b[^>]*\basChild\b/s);
  });

  it('renders a form removal whose remove buttons are submit buttons with no callback', () => {
    expect(tagSource).toMatch(/export function TagFormRemovalExample\b/);
    expect(tagSource).toMatch(/<form\b/);
    expect(tagSource).toMatch(/type="submit"/);
    expect(tagSource).not.toMatch(/\bonRemove=/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(tagSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(tagSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(tagSource).not.toMatch(/\sref=\{/);
  });
});

/**
 * G5 pin for Table: `TableServerDemos.tsx` is the end-to-end proof that `Table` (Root, Caption,
 * Header, Body, Footer, Row, HeaderCell, Cell, ScrollArea and the three status rows, with
 * `asChild`) renders in a Server Component. Table has no context and no state, and a SortButton
 * attaches no handler of its own, so the style demos are plain markup; the demos that hold state
 * live in `TableDemos.tsx`. Same reasoning as above: this test fails if the directive, a hook, a
 * handler or a ref is added back.
 */
const tableSource = readFileSync(join(__dirname, 'TableServerDemos.tsx'), 'utf8');

describe('TableServerDemos.tsx stays a server module (the G5 proof for Table)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(tableSource).not.toMatch(directive);
  });

  it('imports the table subpath and renders the parts, with asChild and every status row', () => {
    expect(tableSource).toMatch(/from '@panux-ui\/react\/table'/);
    expect(tableSource).toMatch(/<Table\.Root\b/);
    expect(tableSource).toMatch(/<Table\.ScrollArea\b/);
    expect(tableSource).toMatch(/<Table\.Loading>/);
    expect(tableSource).toMatch(/<Table\.Empty>/);
    expect(tableSource).toMatch(/<Table\.Error>/);
    expect(tableSource).toMatch(/<Table\.Root\b[^>]*\basChild\b/s);
    expect(tableSource).toMatch(/<Table\.Row\b[^>]*\basChild\b/s);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(tableSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(tableSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(tableSource).not.toMatch(/\sref=\{/);
  });
});

/**
 * G5 pin for Spinner: `SpinnerServerDemos.tsx` is the end-to-end proof that `Spinner` (every size, a
 * labelled progressbar and `asChild`) renders in a Server Component. Spinner has no context and no state,
 * so the style demos are plain markup; the demo that holds state lives in `SpinnerDemos.tsx`. Same
 * reasoning as above: this test fails if the directive, a hook, a handler or a ref is added back.
 */
const spinnerSource = readFileSync(join(__dirname, 'SpinnerServerDemos.tsx'), 'utf8');

describe('SpinnerServerDemos.tsx stays a server module (the G5 proof for Spinner)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(spinnerSource).not.toMatch(directive);
  });

  it('imports the spinner subpath and renders it labelled and with asChild', () => {
    expect(spinnerSource).toMatch(/from '@panux-ui\/react\/spinner'/);
    expect(spinnerSource).toMatch(/<Spinner\b[^>]*\blabel=/s);
    expect(spinnerSource).toMatch(/<Spinner\b[^>]*\basChild\b/s);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(spinnerSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(spinnerSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(spinnerSource).not.toMatch(/\sref=\{/);
  });
});

/**
 * G5 pin for Skeleton: `SkeletonServerDemos.tsx` is the end-to-end proof that `Skeleton` (every variant
 * and radius, `loading={false}` and `asChild`) renders in a Server Component, including inside the
 * `Table.Loading` rows. Skeleton has no context and no state, so the style demos are plain markup; the
 * demo that toggles `loading` lives in `SkeletonDemos.tsx`. Same reasoning as above: this test fails if the
 * directive, a hook, a handler or a ref is added back.
 */
const skeletonSource = readFileSync(join(__dirname, 'SkeletonServerDemos.tsx'), 'utf8');

describe('SkeletonServerDemos.tsx stays a server module (the G5 proof for Skeleton)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(skeletonSource).not.toMatch(directive);
  });

  it('imports the skeleton subpath and renders it with asChild, loading={false} and inside Table.Loading', () => {
    expect(skeletonSource).toMatch(/from '@panux-ui\/react\/skeleton'/);
    expect(skeletonSource).toMatch(/<Skeleton\b[^>]*\basChild\b/s);
    expect(skeletonSource).toMatch(/<Skeleton\b[^>]*\bloading=\{false\}/s);
    expect(skeletonSource).toMatch(/<Table\.Loading\b/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(skeletonSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(skeletonSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(skeletonSource).not.toMatch(/\sref=\{/);
  });
});

/**
 * G5 pin for Progress: `ProgressServerDemos.tsx` is the end-to-end proof that `Progress` (Root, Track,
 * Indicator, Label and ValueText, including the `useId` naming the Root wires, and `asChild`) renders in a
 * Server Component. Progress has no context and no state, and its one hook, `useId`, is allowed in a
 * Server Component, so the style demos are plain markup; the demos that hold state live in
 * `ProgressDemos.tsx`. Same reasoning as above: this test fails if the directive, a hook, a handler or a ref
 * is added back.
 */
const progressSource = readFileSync(join(__dirname, 'ProgressServerDemos.tsx'), 'utf8');

describe('ProgressServerDemos.tsx stays a server module (the G5 proof for Progress)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(progressSource).not.toMatch(directive);
  });

  it('imports the progress subpath and renders the parts, a Label naming the bar, and asChild', () => {
    expect(progressSource).toMatch(/from '@panux-ui\/react\/progress'/);
    expect(progressSource).toMatch(/<Progress\.Root\b/);
    expect(progressSource).toMatch(/<Progress\.Track>/);
    expect(progressSource).toMatch(/<Progress\.Indicator\b/);
    expect(progressSource).toMatch(/<Progress\.Label>/);
    expect(progressSource).toMatch(/<Progress\.ValueText\b/);
    expect(progressSource).toMatch(/<Progress\.Root\b[^>]*\basChild\b/s);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(progressSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(progressSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(progressSource).not.toMatch(/\sref=\{/);
  });
});

/**
 * G5 pin for Alert: `AlertServerDemos.tsx` is the end-to-end proof that `Alert` (Root, Icon, Title,
 * Description and CloseButton, including the Root handing its status to a direct Icon, an `asChild` Title and
 * an `asChild` Root) renders in a Server Component. Alert has no context and no state, and a close button with
 * no callback attaches no handler, so the style demos are plain markup; the demos that hold state live in
 * `AlertDemos.tsx`. Same reasoning as above: this test fails if the directive, a hook, a handler or a ref is
 * added back.
 */
const alertSource = readFileSync(join(__dirname, 'AlertServerDemos.tsx'), 'utf8');

describe('AlertServerDemos.tsx stays a server module (the G5 proof for Alert)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(alertSource).not.toMatch(directive);
  });

  it('imports the alert subpath and renders the parts, with asChild on the Root and the Title', () => {
    expect(alertSource).toMatch(/from '@panux-ui\/react\/alert'/);
    expect(alertSource).toMatch(/<Alert\.Root\b/);
    expect(alertSource).toMatch(/<Alert\.Icon\b/);
    expect(alertSource).toMatch(/<Alert\.Description>/);
    expect(alertSource).toMatch(/<Alert\.CloseButton\b/);
    expect(alertSource).toMatch(/<Alert\.Root\b[^>]*\basChild\b/s);
    expect(alertSource).toMatch(/<Alert\.Title\b[^>]*\basChild\b/s);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(alertSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(alertSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(alertSource).not.toMatch(/\sref=\{/);
  });
});
