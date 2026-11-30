'use client';

// Live demos for input.mdx. A client module: the demos hold state and handlers.
// The server-rendered counterpart (an Input rendered in a Server Component) is
// FormsServerDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`,
// so this file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// The Field demos use the real `Field` from `@panux-ui/react/field`. `validating` comes
// from a Field's asynchronous validator: the States demo runs a deterministic one
// (a fixed 3 second timer that the abort signal stops) so the state is real, not drawn.
//
// Docs scaffolding that is not part of the Input API: `useSiteMode` (in
// ButtonDemoHelpers.tsx), `MeasuredInput` (a measured height readout) and the
// layout styles. Every other prop, value and handler is in the demo's own source.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Group } from '@panux-ui/react/group';
import { Input } from '@panux-ui/react/input';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import buttonStyles from './ButtonDemos.module.css';
import { Example } from './Example';
import fieldStyles from './FieldDemos.module.css';
import styles from './InputDemos.module.css';

// The rendered height of an Input, as a readout, so the density claim is a
// measured one. Docs scaffolding: the Input is the plain component.
function MeasuredInput({ size }: { size: 'sm' | 'md' | 'lg' }) {
  const ref = useRef<HTMLInputElement>(null);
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
  }, []);
  return (
    <div className={styles.measured}>
      <Input ref={ref} size={size} aria-label={`Density ${size}`} defaultValue={size} />
      <p className={styles.readout} data-testid={`input-height-${size}`}>
        {height === null ? '' : `${height}px`}
      </p>
    </div>
  );
}

export function InputUsageExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Input aria-label="Email" type="email" placeholder="you@example.com" />
      </div>
    </Example>
  );
}

export function InputVariantsExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-variant-outline">
            outline (default)
          </label>
          <Input id="input-variant-outline" variant="outline" defaultValue="Ada Lovelace" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-variant-subtle">
            subtle
          </label>
          <Input id="input-variant-subtle" variant="subtle" defaultValue="Ada Lovelace" />
        </div>
      </div>
    </Example>
  );
}

export function InputSizesExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-size-sm">
            sm
          </label>
          <Input id="input-size-sm" size="sm" defaultValue="Small" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-size-md">
            md (default)
          </label>
          <Input id="input-size-md" size="md" defaultValue="Medium" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-size-lg">
            lg
          </label>
          <Input id="input-size-lg" size="lg" defaultValue="Large" />
        </div>
      </div>
    </Example>
  );
}

export function InputRadiusExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-radius-none">
            none
          </label>
          <Input id="input-radius-none" radius="none" defaultValue="Square" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-radius-sm">
            sm
          </label>
          <Input id="input-radius-sm" radius="sm" defaultValue="Small" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-radius-md">
            md (default)
          </label>
          <Input id="input-radius-md" radius="md" defaultValue="Medium" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-radius-lg">
            lg
          </label>
          <Input id="input-radius-lg" radius="lg" defaultValue="Large" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-radius-full">
            full
          </label>
          <Input id="input-radius-full" radius="full" defaultValue="Pill" />
        </div>
      </div>
    </Example>
  );
}

export function InputColorsExample() {
  const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
  return (
    <Example>
      <div className={styles.stack}>
        <div className={styles.grid}>
          {schemes.map((colorScheme) => (
            <div key={colorScheme} className={styles.cell}>
              <label className={styles.label} htmlFor={`input-color-outline-${colorScheme}`}>
                outline {colorScheme}
              </label>
              <Input
                id={`input-color-outline-${colorScheme}`}
                variant="outline"
                colorScheme={colorScheme}
                defaultValue="Ada Lovelace"
              />
            </div>
          ))}
        </div>
        <div className={styles.grid}>
          {schemes.map((colorScheme) => (
            <div key={colorScheme} className={styles.cell}>
              <label className={styles.label} htmlFor={`input-color-subtle-${colorScheme}`}>
                subtle {colorScheme}
              </label>
              <Input
                id={`input-color-subtle-${colorScheme}`}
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

export function InputColorsAndStatesExample() {
  const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
  return (
    <Example>
      <div className={styles.matrixScroll}>
        <div className={styles.matrix}>
          <span />
          <p className={styles.matrixHead}>rest</p>
          <p className={styles.matrixHead}>invalid</p>
          <p className={styles.matrixHead}>disabled</p>
          <p className={styles.matrixHead}>readOnly</p>
          <p className={styles.matrixHead}>required</p>
          {schemes.map((colorScheme) => (
            <Fragment key={colorScheme}>
              <p className={styles.matrixRow}>{colorScheme}</p>
              <Input
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} rest`}
                defaultValue="Ada"
              />
              <Input
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} invalid`}
                invalid
                defaultValue="Ada"
              />
              <Input
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} disabled`}
                disabled
                defaultValue="Ada"
              />
              <Input
                variant="subtle"
                colorScheme={colorScheme}
                aria-label={`${colorScheme} readOnly`}
                readOnly
                defaultValue="Ada"
              />
              <Input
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

export function InputInsideFieldExample() {
  const placements = ['stacked', 'floating', 'inline', 'inside'] as const;
  const sizes = ['sm', 'md', 'lg'] as const;
  return (
    <Example>
      <div className={fieldStyles.placements}>
        {placements.map((placement) => (
          <div key={placement} className={fieldStyles.block}>
            <p className={fieldStyles.blockTitle}>{placement}</p>
            <div className={placement === 'inline' ? fieldStyles.statesColumn : fieldStyles.states}>
              {sizes.map((size) => (
                <Field.Root key={size} labelPlacement={placement}>
                  <Field.Label>Email {size}</Field.Label>
                  <Input size={size} type="email" />
                </Field.Root>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function InputTypesExample() {
  const types = [
    'text',
    'email',
    'password',
    'search',
    'tel',
    'url',
    'number',
    'date',
    'datetime-local',
    'month',
    'time',
    'week',
  ] as const;
  return (
    <Example>
      <div className={styles.grid}>
        {types.map((type) => (
          <div key={type} className={styles.cell}>
            <label className={styles.label} htmlFor={`input-type-${type}`}>
              {type}
            </label>
            <Input id={`input-type-${type}`} type={type} />
          </div>
        ))}
      </div>
    </Example>
  );
}

export function InputStatesExample() {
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
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-state-default">
            Default
          </label>
          <Input id="input-state-default" defaultValue="Ada Lovelace" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-state-invalid">
            Invalid
          </label>
          <Input id="input-state-invalid" invalid defaultValue="not an email" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-state-disabled">
            Disabled
          </label>
          <Input id="input-state-disabled" disabled defaultValue="Ada Lovelace" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-state-readonly">
            Read-only
          </label>
          <Input id="input-state-readonly" readOnly defaultValue="Ada Lovelace" />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-state-required">
            Required
          </label>
          <Input id="input-state-required" required placeholder="Required" />
        </div>
        <div className={styles.cell}>
          <Field.Root validate={validate}>
            <Field.Label>Validating (click in, then out)</Field.Label>
            <Input defaultValue="ada" />
          </Field.Root>
          <p className={styles.hint}>Validation runs for 3 seconds after you leave the field.</p>
        </div>
      </div>
    </Example>
  );
}

export function InputLabelAndErrorExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root
          validate={(value) =>
            /^[^@\s]+@[^@\s]+$/.test(value) ? null : 'Enter an address like ada@example.com.'
          }
        >
          <Field.Label>Email (validated on blur)</Field.Label>
          <Input type="text" defaultValue="ada@" />
          <Field.Description>Click into the field and out again to validate it.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Invalid from the start</Field.Label>
          <Input defaultValue="ada" />
          <Field.Error>This value is not accepted.</Field.Error>
        </Field.Root>
      </div>
    </Example>
  );
}

export function InputControlledUncontrolledExample() {
  const [value, setValue] = useState('ADA');
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-controlled">
            Controlled (forced to upper case)
          </label>
          <Input
            id="input-controlled"
            value={value}
            onValueChange={(next) => setValue(next.toUpperCase())}
          />
          <p className={styles.readout}>State: {value === '' ? '(empty)' : value}</p>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-uncontrolled">
            Uncontrolled (defaultValue)
          </label>
          <Input id="input-uncontrolled" defaultValue="Ada" />
          <p className={styles.readout}>The browser holds the value.</p>
        </div>
      </div>
    </Example>
  );
}

export function InputFormResetExample() {
  return (
    <Example>
      {/* The form has no submit target: without the handler, Enter in the single text input would submit
          it natively and navigate the docs page to a GET URL carrying the typed text. */}
      <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-reset-name">
            Display name
          </label>
          <Input id="input-reset-name" name="name" defaultValue="Ada Lovelace" />
          <p className={styles.hint}>Edit the name, then reset the form.</p>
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

export function InputDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={buttonStyles.densityRow}>
        <ThemeProvider theme={theme} density="compact" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>compact</p>
          <MeasuredInput size="sm" />
          <MeasuredInput size="md" />
          <MeasuredInput size="lg" />
        </ThemeProvider>
        <ThemeProvider theme={theme} density="comfortable" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>comfortable</p>
          <MeasuredInput size="sm" />
          <MeasuredInput size="md" />
          <MeasuredInput size="lg" />
        </ThemeProvider>
        <ThemeProvider theme={theme} density="spacious" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>spacious</p>
          <MeasuredInput size="sm" />
          <MeasuredInput size="md" />
          <MeasuredInput size="lg" />
        </ThemeProvider>
      </div>
    </Example>
  );
}

export function InputAsChildExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="input-as-child">
            Search (an input you render)
          </label>
          <Input asChild variant="subtle" radius="full">
            <input id="input-as-child" type="search" placeholder="Search the docs" />
          </Input>
        </div>
      </div>
    </Example>
  );
}

export function InputCompositionExample() {
  const [submitted, setSubmitted] = useState<string | null>(null);
  return (
    <Example>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(`${String(data.get('email'))} / ${String(data.get('code'))}`);
        }}
      >
        <Field.Root required>
          <Field.Label>Email</Field.Label>
          <Input name="email" type="email" autoComplete="email" placeholder="you@example.com" />
          <Field.Error />
        </Field.Root>
        <Field.Root>
          <Field.Label>Invite code</Field.Label>
          <Group wrap={false}>
            <Input name="code" variant="subtle" maxLength={8} autoComplete="off" />
            <Button type="submit">Join</Button>
          </Group>
        </Field.Root>
        <p className={styles.readout} aria-live="polite">
          {submitted === null ? 'Nothing submitted yet.' : `Submitted: ${submitted}`}
        </p>
      </form>
    </Example>
  );
}

export function InputClassNameStylingExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Input aria-label="Invite code" className={styles.mono} defaultValue="PNX-2048" />
      </div>
    </Example>
  );
}

export function InputStylingExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Input
          aria-label="Accent edge"
          defaultValue="Accent edge"
          style={{ '--panux-input-border-color': 'var(--panux-accent-solid)' } as CSSProperties}
        />
        <Input
          aria-label="Roomy"
          defaultValue="Roomy"
          style={
            {
              '--panux-input-height': '3.5rem',
              '--panux-input-padding-inline': 'var(--panux-space-6)',
            } as CSSProperties
          }
        />
        <Input
          aria-label="Success accent"
          defaultValue="Success accent"
          style={{ '--panux-input-accent': 'var(--panux-success-solid)' } as CSSProperties}
        />
      </div>
    </Example>
  );
}
