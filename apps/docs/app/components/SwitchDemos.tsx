'use client';

// Live demos for switch.mdx. A client module: the demos hold state, refs and handlers. The
// server-rendered counterpart (a Switch rendered in a Server Component) is FormsServerDemos.tsx.
// The demo-source generator globs `app/components/*Demos.tsx`, so this file needs no extra
// registration (see scripts/generate-demo-source.mjs).
//
// The lifecycle demos use the real `onAction` with deterministic stand-ins for a request (a fixed
// timer that resolves or rejects), so each state is a real transition, not a drawing.
//
// Docs scaffolding that is not part of the Switch API: `useSiteMode` (in ButtonDemoHelpers.tsx),
// `SiblingAttributes`, `useMeasuredSize` and `Readout` (in ToggleDemoHelpers.tsx), `Announced` (in
// FormDemoHelpers.tsx; it reads the real announcer region) and the layout classes in
// ToggleDemos.module.css. Every prop, value and handler a reader would copy is in the demo's own
// source.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Switch } from '@panux-ui/react/switch';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { Fragment, useRef, useState, type CSSProperties } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import { Example } from './Example';
import { Announced } from './FormDemoHelpers';
import { Readout, SiblingAttributes, useMeasuredSize } from './ToggleDemoHelpers';
import styles from './ToggleDemos.module.css';

const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

// Deterministic stand-ins for a request: each answers after the given milliseconds.
const saves = (ms: number) => () => new Promise<void>((resolve) => setTimeout(resolve, ms));
const fails = (ms: number) => () =>
  new Promise<void>((_, reject) => setTimeout(() => reject(new Error('Not saved')), ms));

// The measured track of a Switch, so the density claim is a measured one. Docs scaffolding: the
// Switch is the plain component and the ref goes to the part that draws the track.
function MeasuredSwitch({ size }: { size: 'sm' | 'md' | 'lg' }) {
  const ref = useRef<HTMLSpanElement>(null);
  const measured = useMeasuredSize(ref);
  return (
    <div className={styles.cell}>
      <Switch.Root size={size} defaultChecked>
        <Switch.Input />
        <Switch.Control ref={ref}>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Label>{size}</Switch.Label>
      </Switch.Root>
      <Readout>
        <span data-testid={`switch-track-${size}`}>{measured}</span>
      </Readout>
    </div>
  );
}

export function SwitchUsageExample() {
  return (
    <Example>
      <Switch.Root defaultChecked>
        <Switch.Input />
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Label>Email alerts</Switch.Label>
      </Switch.Root>
    </Example>
  );
}

export function SwitchSizesExample() {
  return (
    <Example>
      <div className={styles.row}>
        {SIZES.map((size) => (
          <Switch.Root key={size} size={size} defaultChecked>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>{size}</Switch.Label>
          </Switch.Root>
        ))}
      </div>
    </Example>
  );
}

export function SwitchColorsExample() {
  return (
    <Example>
      <div
        className={styles.matrixScroll}
        role="group"
        aria-label="Switch colors, scrollable"
        tabIndex={0}
      >
        <div className={styles.matrixTwo}>
          <span />
          <span className={styles.matrixHead}>off</span>
          <span className={styles.matrixHead}>on</span>
          {SCHEMES.map((colorScheme) => (
            <Fragment key={colorScheme}>
              <span className={styles.matrixRow}>{colorScheme}</span>
              <Switch.Root colorScheme={colorScheme}>
                <Switch.Input aria-label={`${colorScheme}, off`} />
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Root>
              <Switch.Root colorScheme={colorScheme} defaultChecked>
                <Switch.Input aria-label={`${colorScheme}, on`} />
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Root>
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function SwitchRadiusExample() {
  return (
    <Example>
      <div className={styles.row}>
        {RADII.map((radius) => (
          <Switch.Root key={radius} radius={radius} defaultChecked>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>{radius}</Switch.Label>
          </Switch.Root>
        ))}
      </div>
    </Example>
  );
}

export function SwitchStatesExample() {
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
          <Switch.Root>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Off</Switch.Label>
          </Switch.Root>
          <Switch.Root defaultChecked>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>On</Switch.Label>
          </Switch.Root>
        </div>
        <div className={styles.cell}>
          <Switch.Root invalid>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Invalid</Switch.Label>
          </Switch.Root>
          <Switch.Root required>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Required</Switch.Label>
          </Switch.Root>
        </div>
        <div className={styles.cell}>
          <Switch.Root disabled>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Disabled</Switch.Label>
          </Switch.Root>
          <Switch.Root disabled defaultChecked>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Disabled, on</Switch.Label>
          </Switch.Root>
          <Switch.Root readOnly defaultChecked>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Read-only, on</Switch.Label>
          </Switch.Root>
        </div>
        <div className={styles.cell}>
          <Field.Root validate={validate}>
            <Field.Label>Validating (flip it)</Field.Label>
            <Switch.Root>
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Root>
          </Field.Root>
          <p className={styles.hint}>A flip starts a 3 second validation.</p>
        </div>
      </div>
    </Example>
  );
}

const OBSERVED = ['data-state', 'data-checked'] as const;

export function SwitchLifecycleExample() {
  const states = ['idle', 'pending', 'success', 'error'] as const;
  return (
    <Example>
      <div className={styles.row}>
        {states.map((state) => (
          <div key={state} className={styles.column}>
            <p className={styles.caption}>state=&quot;{state}&quot;</p>
            <Switch.Root state={state} defaultChecked>
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Label>Email alerts</Switch.Label>
            </Switch.Root>
            <SiblingAttributes names={OBSERVED} />
            <Switch.Root state={state}>
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Label>Digest</Switch.Label>
            </Switch.Root>
            <SiblingAttributes names={OBSERVED} />
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SwitchAsyncActionExample() {
  return (
    <Example>
      <div className={styles.wide}>
        <div className={styles.grid}>
          <div className={styles.cell}>
            <Switch.Root
              onAction={saves(1200)}
              pendingLabel="Saving alerts"
              successLabel="Alerts saved"
              errorLabel="Alerts not saved"
            >
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Label>Saves in 1.2 s</Switch.Label>
            </Switch.Root>
            <SiblingAttributes names={OBSERVED} />
          </div>
          <div className={styles.cell}>
            <Switch.Root
              defaultChecked
              onAction={fails(1200)}
              pendingLabel="Saving digest"
              successLabel="Digest saved"
              errorLabel="Digest not saved, change undone"
            >
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Label>Fails after 1.2 s</Switch.Label>
            </Switch.Root>
            <SiblingAttributes names={OBSERVED} />
          </div>
          <div className={styles.cell}>
            <Switch.Root onAction={() => undefined} successLabel="Never announced">
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Label>Sync handler, no promise</Switch.Label>
            </Switch.Root>
            <SiblingAttributes names={OBSERVED} />
          </div>
        </div>
        <Announced />
        <p className={styles.hint}>
          Flip a switch. It moves at once, ignores clicks while it is pending, and the failing one
          moves back.
        </p>
      </div>
    </Example>
  );
}

export function SwitchResetAfterExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {([500, 2000, 0] as const).map((resetAfter) => (
          <div key={resetAfter} className={styles.cell}>
            <Switch.Root resetAfter={resetAfter} onAction={saves(600)} successLabel="Saved">
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Label>resetAfter={`{${resetAfter}}`}</Switch.Label>
            </Switch.Root>
            <SiblingAttributes names={OBSERVED} />
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SwitchControlledUncontrolledExample() {
  const [checked, setChecked] = useState(true);
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <Switch.Root checked={checked} onCheckedChange={setChecked}>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Controlled (checked)</Switch.Label>
          </Switch.Root>
          <p className={styles.readout}>State: {String(checked)}</p>
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            onClick={() => setChecked(false)}
          >
            Turn off from outside
          </Button>
        </div>
        <div className={styles.cell}>
          <Switch.Root defaultChecked>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Uncontrolled (defaultChecked)</Switch.Label>
          </Switch.Root>
          <p className={styles.readout}>The component holds the state.</p>
        </div>
      </div>
    </Example>
  );
}

export function SwitchInsideFieldExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Field.Root>
          <Field.Label>Weekly digest</Field.Label>
          <Switch.Root defaultChecked>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Root>
          <Field.Description>Sent on Mondays. You can turn it off later.</Field.Description>
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Two-factor sign-in</Field.Label>
          <Switch.Root>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Root>
          <Field.Error>Turn it on to continue.</Field.Error>
        </Field.Root>
        <Field.Root disabled>
          <Field.Label>Managed by your admin</Field.Label>
          <Switch.Root defaultChecked>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Root>
        </Field.Root>
      </div>
    </Example>
  );
}

export function SwitchFormResetExample() {
  return (
    <Example>
      {/* The form has a reset button and no submit target: the handler stops an Enter key from
          submitting it natively and navigating the docs page. */}
      <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
        <Switch.Root name="alerts" defaultChecked>
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Alerts (default: on)</Switch.Label>
        </Switch.Root>
        <Switch.Root name="digest">
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Digest (default: off)</Switch.Label>
        </Switch.Root>
        <p className={styles.hint}>Flip the switches, then reset the form.</p>
        <div className={styles.row}>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function SwitchDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={styles.densityRow}>
        {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
          <ThemeProvider key={density} theme={theme} density={density} className={styles.surface}>
            <p className={styles.densityTitle}>{density}</p>
            <MeasuredSwitch size="sm" />
            <MeasuredSwitch size="md" />
            <MeasuredSwitch size="lg" />
          </ThemeProvider>
        ))}
      </div>
    </Example>
  );
}

export function SwitchRightToLeftExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {(['ltr', 'rtl'] as const).map((dir) => (
          <div key={dir} dir={dir} className={styles.rtlPane}>
            <p className={styles.caption}>dir=&quot;{dir}&quot;</p>
            <Switch.Root>
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Label>Off</Switch.Label>
            </Switch.Root>
            <Switch.Root defaultChecked>
              <Switch.Input />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Label>On</Switch.Label>
            </Switch.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SwitchAsChildExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Switch.Root asChild defaultChecked>
          <div className={styles.tinted}>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>A div is the root</Switch.Label>
          </div>
        </Switch.Root>
        <Switch.Root defaultChecked>
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb asChild>
              <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
                <circle cx="8" cy="8" r="4" />
              </svg>
            </Switch.Thumb>
          </Switch.Control>
          <Switch.Label>The thumb draws its own glyph</Switch.Label>
        </Switch.Root>
      </div>
    </Example>
  );
}

export function SwitchCompositionExample() {
  const [submitted, setSubmitted] = useState<string>('');
  return (
    <Example>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify({ alerts: data.get('alerts'), digest: data.get('digest') }));
        }}
      >
        <Field.Root>
          <Field.Label>Alerts</Field.Label>
          <Switch.Root
            name="alerts"
            value="enabled"
            defaultChecked
            onAction={saves(800)}
            successLabel="Alerts saved"
          >
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Root>
          <Field.Description>
            Saves as you flip it, and is submitted with the form.
          </Field.Description>
        </Field.Root>
        <Field.Root>
          <Field.Label>Digest</Field.Label>
          <Switch.Root name="digest" value="enabled">
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Root>
          <Field.Description>No action: it only takes effect on submit.</Field.Description>
        </Field.Root>
        <div className={styles.row}>
          <Button type="submit">Save</Button>
        </div>
        <p className={styles.readout}>
          FormData: <code>{submitted === '' ? '(not submitted)' : submitted}</code>
        </p>
      </form>
    </Example>
  );
}

export function SwitchClassNameStylingExample() {
  return (
    <Example>
      <Switch.Root defaultChecked>
        <Switch.Input />
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Label className={styles.upper}>Uppercase label</Switch.Label>
      </Switch.Root>
    </Example>
  );
}

export function SwitchStylingExample() {
  return (
    <Example>
      <div className={styles.row}>
        <Switch.Root
          defaultChecked
          style={
            {
              '--panux-switch-accent': 'var(--panux-success-solid)',
              '--panux-switch-thumb': 'var(--panux-fg-onsuccess)',
            } as CSSProperties
          }
        >
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Accent and thumb</Switch.Label>
        </Switch.Root>
        <Switch.Root defaultChecked style={{ '--panux-switch-size': '32px' } as CSSProperties}>
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Size</Switch.Label>
        </Switch.Root>
        <Switch.Root
          defaultChecked
          style={{ '--panux-switch-radius': 'var(--panux-radius-full)' } as CSSProperties}
        >
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Radius</Switch.Label>
        </Switch.Root>
      </div>
    </Example>
  );
}
