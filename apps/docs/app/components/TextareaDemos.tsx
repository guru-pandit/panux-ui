'use client';

// Live demos for textarea.mdx (and the Textarea gallery on field.mdx lives in FieldDemos.tsx).
// A client module: the demos hold state and handlers. The server-rendered counterpart (a
// Textarea rendered in a Server Component) is FormsServerDemos.tsx. The demo-source generator
// globs `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).
//
// `validating` comes from a Field's asynchronous validator: the States demo runs a deterministic
// one (a fixed 3 second timer that the abort signal stops) so the state is real, not drawn.
//
// Docs scaffolding that is not part of the Textarea API: `useSiteMode` (in
// ButtonDemoHelpers.tsx), `useMeasuredHeight` (a measured block size readout) and the layout
// styles. Every other prop, value and handler is in the demo's own source.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Fieldset } from '@panux-ui/react/fieldset';
import { Group } from '@panux-ui/react/group';
import { Input } from '@panux-ui/react/input';
import { Textarea } from '@panux-ui/react/textarea';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { Fragment, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import buttonStyles from './ButtonDemos.module.css';
import { Example } from './Example';
import fieldStyles from './FieldDemos.module.css';
import inputStyles from './InputDemos.module.css';
import styles from './TextareaDemos.module.css';

// The rendered block size of an element, as a readout, so the claims about height are measured
// ones. Docs scaffolding: the Textarea is the plain component.
function useMeasuredHeight(ref: RefObject<HTMLElement | null>): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setHeight(Math.round(el.getBoundingClientRect().height * 100) / 100);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return height;
}

function MeasuredTextarea({ density }: { density: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const height = useMeasuredHeight(ref);
  return (
    <div className={inputStyles.measured}>
      <Textarea ref={ref} aria-label={`Density ${density}`} rows={2} defaultValue={density} />
      <p className={inputStyles.readout} data-testid={`textarea-height-${density}`}>
        {height === null ? '' : `${height}px`}
      </p>
    </div>
  );
}

function MeasuredFloatingTextarea({ density }: { density: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const height = useMeasuredHeight(ref);
  return (
    <div className={inputStyles.measured}>
      <Field.Root labelPlacement="floating">
        <Field.Label>Message</Field.Label>
        <Textarea ref={ref} rows={2} defaultValue={density} />
      </Field.Root>
      <p className={inputStyles.readout} data-testid={`textarea-floating-height-${density}`}>
        {height === null ? '' : `${height}px`}
      </p>
    </div>
  );
}

export function TextareaUsageExample() {
  return (
    <Example>
      <div className={inputStyles.stack}>
        <Textarea aria-label="Message" placeholder="Write a message" rows={4} />
      </div>
    </Example>
  );
}

export function TextareaVariantsExample() {
  return (
    <Example>
      <div className={inputStyles.grid}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-variant-outline">
            outline (default)
          </label>
          <Textarea id="textarea-variant-outline" variant="outline" defaultValue="Ada Lovelace" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-variant-subtle">
            subtle
          </label>
          <Textarea id="textarea-variant-subtle" variant="subtle" defaultValue="Ada Lovelace" />
        </div>
      </div>
    </Example>
  );
}

export function TextareaSizesExample() {
  return (
    <Example>
      <div className={inputStyles.grid}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-size-sm">
            sm
          </label>
          <Textarea id="textarea-size-sm" size="sm" defaultValue="Small" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-size-md">
            md (default)
          </label>
          <Textarea id="textarea-size-md" size="md" defaultValue="Medium" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-size-lg">
            lg
          </label>
          <Textarea id="textarea-size-lg" size="lg" defaultValue="Large" />
        </div>
      </div>
    </Example>
  );
}

export function TextareaRadiusExample() {
  return (
    <Example>
      <div className={inputStyles.grid}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-radius-none">
            none
          </label>
          <Textarea id="textarea-radius-none" radius="none" rows={3} defaultValue="Square" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-radius-sm">
            sm
          </label>
          <Textarea id="textarea-radius-sm" radius="sm" rows={3} defaultValue="Small" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-radius-md">
            md (default)
          </label>
          <Textarea id="textarea-radius-md" radius="md" rows={3} defaultValue="Medium" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-radius-lg">
            lg
          </label>
          <Textarea id="textarea-radius-lg" radius="lg" rows={3} defaultValue="Large" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-radius-full">
            full (capped)
          </label>
          <Textarea id="textarea-radius-full" radius="full" rows={3} defaultValue="Capped, not a pill" />
        </div>
      </div>
    </Example>
  );
}

export function TextareaColorsExample() {
  const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
  return (
    <Example>
      <div className={inputStyles.stack}>
        <div className={inputStyles.grid}>
          {schemes.map((colorScheme) => (
            <div key={colorScheme} className={inputStyles.cell}>
              <label className={inputStyles.label} htmlFor={`textarea-color-outline-${colorScheme}`}>
                outline {colorScheme}
              </label>
              <Textarea
                id={`textarea-color-outline-${colorScheme}`}
                variant="outline"
                colorScheme={colorScheme}
                defaultValue="Ada Lovelace"
              />
            </div>
          ))}
        </div>
        <div className={inputStyles.grid}>
          {schemes.map((colorScheme) => (
            <div key={colorScheme} className={inputStyles.cell}>
              <label className={inputStyles.label} htmlFor={`textarea-color-subtle-${colorScheme}`}>
                subtle {colorScheme}
              </label>
              <Textarea
                id={`textarea-color-subtle-${colorScheme}`}
                variant="subtle"
                colorScheme={colorScheme}
                defaultValue="Ada Lovelace"
              />
            </div>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function TextareaColorsAndStatesExample() {
  const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
  return (
    <Example>
      <div className={inputStyles.matrixScroll}>
        <div className={inputStyles.matrix}>
          <span />
          <p className={inputStyles.matrixHead}>rest</p>
          <p className={inputStyles.matrixHead}>invalid</p>
          <p className={inputStyles.matrixHead}>disabled</p>
          <p className={inputStyles.matrixHead}>readOnly</p>
          <p className={inputStyles.matrixHead}>required</p>
          {schemes.map((colorScheme) => (
            <Fragment key={colorScheme}>
              <p className={inputStyles.matrixRow}>{colorScheme}</p>
              <Textarea
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} rest`}
                defaultValue="Ada"
              />
              <Textarea
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} invalid`}
                invalid
                defaultValue="Ada"
              />
              <Textarea
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} disabled`}
                disabled
                defaultValue="Ada"
              />
              <Textarea
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} readOnly`}
                readOnly
                defaultValue="Ada"
              />
              <Textarea
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} required`}
                required
                placeholder="Required"
              />
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function TextareaResizeExample() {
  return (
    <Example>
      <div className={inputStyles.grid}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-resize-none">
            none
          </label>
          <Textarea id="textarea-resize-none" resize="none" rows={3} defaultValue="No drag handle." />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-resize-vertical">
            vertical (default)
          </label>
          <Textarea
            id="textarea-resize-vertical"
            resize="vertical"
            rows={3}
            defaultValue="Drag the corner to change the height."
          />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-resize-horizontal">
            horizontal
          </label>
          <Textarea
            id="textarea-resize-horizontal"
            resize="horizontal"
            rows={3}
            defaultValue="Drag the corner to change the width."
          />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-resize-both">
            both
          </label>
          <Textarea
            id="textarea-resize-both"
            resize="both"
            rows={3}
            defaultValue="Drag the corner to change both."
          />
        </div>
      </div>
    </Example>
  );
}

export function TextareaAutoGrowExample() {
  const offRef = useRef<HTMLTextAreaElement>(null);
  const onRef = useRef<HTMLTextAreaElement>(null);
  const boundedRef = useRef<HTMLTextAreaElement>(null);
  const offHeight = useMeasuredHeight(offRef);
  const onHeight = useMeasuredHeight(onRef);
  const boundedHeight = useMeasuredHeight(boundedRef);
  return (
    <Example>
      <div className={inputStyles.grid}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-grow-off">
            autoGrow off (default)
          </label>
          <Textarea
            id="textarea-grow-off"
            ref={offRef}
            defaultValue="Type several lines. The box keeps its rows and scrolls."
          />
          <p className={inputStyles.readout}>Height: {offHeight === null ? '' : `${offHeight}px`}</p>
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-grow-on">
            autoGrow
          </label>
          <Textarea
            id="textarea-grow-on"
            ref={onRef}
            autoGrow
            defaultValue="Type several lines. The box grows with the text."
          />
          <p className={inputStyles.readout}>Height: {onHeight === null ? '' : `${onHeight}px`}</p>
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-grow-bounded">
            autoGrow, 4rem to 8rem
          </label>
          <Textarea
            id="textarea-grow-bounded"
            ref={boundedRef}
            autoGrow
            defaultValue="Grows from 4rem and scrolls past 8rem."
            style={
              {
                '--panux-textarea-min-block-size': '4rem',
                '--panux-textarea-max-block-size': '8rem',
              } as CSSProperties
            }
          />
          <p className={inputStyles.readout}>
            Height: {boundedHeight === null ? '' : `${boundedHeight}px`}
          </p>
        </div>
      </div>
    </Example>
  );
}

export function TextareaRowsExample() {
  return (
    <Example>
      <div className={inputStyles.grid}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-rows-2">
            rows 2 (the browser default)
          </label>
          <Textarea id="textarea-rows-2" rows={2} defaultValue={'One\nTwo\nThree'} />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-rows-4">
            rows 4
          </label>
          <Textarea id="textarea-rows-4" rows={4} defaultValue={'One\nTwo\nThree'} />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-rows-8">
            rows 8
          </label>
          <Textarea id="textarea-rows-8" rows={8} defaultValue={'One\nTwo\nThree'} />
        </div>
      </div>
    </Example>
  );
}

export function TextareaStatesExample() {
  // A deterministic stand-in for a request: it answers after 3 seconds, and the abort
  // signal (a newer run, a reset or an unmount) stops its timer.
  const validate = (_value: string, { signal }: { signal: AbortSignal }) =>
    new Promise<null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 3000);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        resolve(null);
      });
    });
  return (
    <Example>
      <div className={inputStyles.grid}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-state-default">
            Default
          </label>
          <Textarea id="textarea-state-default" defaultValue="Ada Lovelace" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-state-invalid">
            Invalid
          </label>
          <Textarea id="textarea-state-invalid" invalid defaultValue="not a sentence" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-state-disabled">
            Disabled
          </label>
          <Textarea id="textarea-state-disabled" disabled defaultValue="Ada Lovelace" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-state-readonly">
            Read-only
          </label>
          <Textarea id="textarea-state-readonly" readOnly defaultValue="Ada Lovelace" />
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-state-required">
            Required
          </label>
          <Textarea id="textarea-state-required" required placeholder="Required" />
        </div>
        <div className={inputStyles.cell}>
          <Field.Root validate={validate}>
            <Field.Label>Validating (click in, then out)</Field.Label>
            <Textarea defaultValue="ada" />
          </Field.Root>
          <p className={inputStyles.hint}>Validation runs for 3 seconds after you leave the field.</p>
        </div>
      </div>
    </Example>
  );
}

export function TextareaInsideFieldExample() {
  const placements = ['stacked', 'floating', 'inline', 'inside'] as const;
  return (
    <Example>
      <div className={fieldStyles.placements}>
        {placements.map((placement) => (
          <div key={placement} className={fieldStyles.block}>
            <p className={fieldStyles.blockTitle}>{placement}</p>
            <div className={placement === 'inline' ? fieldStyles.statesColumn : fieldStyles.states}>
              <div className={fieldStyles.cell}>
                <p className={fieldStyles.caption}>empty</p>
                <Field.Root labelPlacement={placement}>
                  <Field.Label>Message</Field.Label>
                  <Textarea rows={3} />
                </Field.Root>
              </div>
              <div className={fieldStyles.cell}>
                <p className={fieldStyles.caption}>filled</p>
                <Field.Root labelPlacement={placement}>
                  <Field.Label>Message</Field.Label>
                  <Textarea rows={3} defaultValue="Dear Ada, the engine is ready." />
                </Field.Root>
              </div>
              <div className={fieldStyles.cell}>
                <p className={fieldStyles.caption}>long value (scroll it)</p>
                <Field.Root labelPlacement={placement}>
                  <Field.Label>Message</Field.Label>
                  <Textarea
                    rows={3}
                    defaultValue={
                      'Dear Ada,\nthe engine is ready for its first run.\nThe cards are punched,\nthe barrel is set,\nand the notes are checked twice.\nPlease confirm the date.\nYours,\nCharles'
                    }
                  />
                </Field.Root>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function TextareaLabelAndErrorExample() {
  return (
    <Example>
      <div className={inputStyles.stack}>
        <Field.Root
          validate={(value) => (value.trim().length >= 10 ? null : 'Write at least ten characters.')}
        >
          <Field.Label>Message (validated on blur)</Field.Label>
          <Textarea rows={3} defaultValue="Too short" />
          <Field.Description>Click into the field and out again to validate it.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Invalid from the start</Field.Label>
          <Textarea rows={3} defaultValue="spam spam spam" />
          <Field.Error>This text is not accepted.</Field.Error>
        </Field.Root>
      </div>
    </Example>
  );
}

export function TextareaControlledUncontrolledExample() {
  const [value, setValue] = useState('First line\nSecond line');
  const lines = value === '' ? 0 : value.split('\n').length;
  return (
    <Example>
      <div className={inputStyles.grid}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-controlled">
            Controlled
          </label>
          <Textarea
            id="textarea-controlled"
            rows={3}
            value={value}
            onValueChange={(next) => setValue(next)}
          />
          <p className={inputStyles.readout}>
            State: {value.length} characters, {lines} {lines === 1 ? 'line' : 'lines'}
          </p>
        </div>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-uncontrolled">
            Uncontrolled (defaultValue)
          </label>
          <Textarea
            id="textarea-uncontrolled"
            rows={3}
            defaultValue={'First line\nSecond line'}
          />
          <p className={inputStyles.readout}>The browser holds the value.</p>
        </div>
      </div>
    </Example>
  );
}

export function TextareaFormResetExample() {
  return (
    <Example>
      <form className={inputStyles.form} onSubmit={(event) => event.preventDefault()}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-reset-note">
            Note
          </label>
          <Textarea
            id="textarea-reset-note"
            name="note"
            rows={3}
            defaultValue={'Ada Lovelace\nAnalytical Engine'}
          />
          <p className={inputStyles.hint}>Edit the note, then reset the form.</p>
        </div>
        <Group>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </Group>
      </form>
    </Example>
  );
}

export function TextareaDensityExample() {
  const theme = useSiteMode();
  const densities = ['compact', 'comfortable', 'spacious'] as const;
  return (
    <Example>
      <div className={buttonStyles.densityRow}>
        {densities.map((density) => (
          <ThemeProvider key={density} theme={theme} density={density} className={buttonStyles.surface}>
            <p className={buttonStyles.densityTitle}>{density}</p>
            <MeasuredTextarea density={density} />
            <MeasuredFloatingTextarea density={density} />
          </ThemeProvider>
        ))}
      </div>
    </Example>
  );
}

export function TextareaAsChildExample() {
  return (
    <Example>
      <div className={inputStyles.stack}>
        <div className={inputStyles.cell}>
          <label className={inputStyles.label} htmlFor="textarea-as-child">
            Comment (a textarea you render)
          </label>
          <Textarea asChild variant="subtle" radius="lg">
            <textarea id="textarea-as-child" rows={3} placeholder="Write a comment" />
          </Textarea>
        </div>
      </div>
    </Example>
  );
}

export function TextareaCompositionExample() {
  const [submitted, setSubmitted] = useState<string | null>(null);
  return (
    <Example>
      <form
        className={inputStyles.form}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(`${String(data.get('email'))} / ${String(data.get('message')).length} characters`);
        }}
      >
        <Fieldset.Root>
          <Fieldset.Legend>Send feedback</Fieldset.Legend>
          <Fieldset.Description>Press Enter in the message to add a line.</Fieldset.Description>
          <Field.Root labelPlacement="floating" required>
            <Field.Label>Email</Field.Label>
            <Input name="email" type="email" autoComplete="email" />
            <Field.Error />
          </Field.Root>
          <Field.Root labelPlacement="floating" required>
            <Field.Label>Message</Field.Label>
            <Textarea name="message" autoGrow rows={3} />
            <Field.Error />
          </Field.Root>
          <Group>
            <Button type="submit">Send</Button>
          </Group>
        </Fieldset.Root>
        <p className={inputStyles.readout} aria-live="polite">
          {submitted === null ? 'Nothing submitted yet.' : `Submitted: ${submitted}`}
        </p>
      </form>
    </Example>
  );
}

export function TextareaClassNameStylingExample() {
  return (
    <Example>
      <div className={inputStyles.stack}>
        <Textarea
          aria-label="Snippet"
          rows={3}
          className={styles.mono}
          defaultValue={'const engine = new Engine();\nengine.run();'}
        />
      </div>
    </Example>
  );
}

export function TextareaStylingExample() {
  return (
    <Example>
      <div className={inputStyles.grid}>
        <Textarea
          aria-label="Accent edge"
          defaultValue="Accent edge"
          style={{ '--panux-textarea-border-color': 'var(--panux-accent-solid)' } as CSSProperties}
        />
        <Textarea
          aria-label="Roomy"
          defaultValue="Roomy"
          style={
            {
              '--panux-textarea-padding-inline': 'var(--panux-space-6)',
              '--panux-textarea-padding-block': 'var(--panux-space-4)',
            } as CSSProperties
          }
        />
        <Textarea
          aria-label="Success accent"
          defaultValue="Success accent"
          style={{ '--panux-textarea-accent': 'var(--panux-success-solid)' } as CSSProperties}
        />
        <Textarea
          aria-label="Bounded growth"
          autoGrow
          defaultValue="Bounded growth"
          style={
            {
              '--panux-textarea-min-block-size': '5rem',
              '--panux-textarea-max-block-size': '7rem',
            } as CSSProperties
          }
        />
      </div>
    </Example>
  );
}
