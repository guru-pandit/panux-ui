'use client';

// Live demos for radio.mdx. A client module: the demos hold state and handlers. The
// server-rendered counterpart (a Radio.Group rendered in a Server Component) is
// FormsServerDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`, so this
// file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the Radio API: `useSiteMode` (in ButtonDemoHelpers.tsx),
// `useMeasuredSize` and `Readout` (in ToggleDemoHelpers.tsx; they print what the DOM says) and the
// layout classes in ToggleDemos.module.css. Every prop, value and handler a reader would copy is
// in the demo's own source.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Radio } from '@panux-ui/react/radio';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { Fragment, useRef, useState, type CSSProperties } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import { Example } from './Example';
import { Readout, useMeasuredSize } from './ToggleDemoHelpers';
import styles from './ToggleDemos.module.css';

const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const PLANS = ['free', 'team', 'enterprise'] as const;

// The measured ring of a Radio, so the density claim is a measured one. Docs scaffolding: the
// Radio is the plain component and the ref goes to the part that draws the ring.
function MeasuredRadio({ size }: { size: 'sm' | 'md' | 'lg' }) {
  const ref = useRef<HTMLSpanElement>(null);
  const measured = useMeasuredSize(ref);
  return (
    <div className={styles.cell}>
      <Radio.Group aria-label={`Density ${size}`} name={`density-${size}`} defaultValue="on">
        <Radio.Item value="on" size={size}>
          <Radio.Input />
          <Radio.Control ref={ref}>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>{size}</Radio.Label>
        </Radio.Item>
      </Radio.Group>
      <Readout>
        <span data-testid={`radio-ring-${size}`}>{measured}</span>
      </Readout>
    </div>
  );
}

export function RadioUsageExample() {
  return (
    <Example>
      <Radio.Group name="plan" defaultValue="free" aria-label="Plan">
        <Radio.Item value="free">
          <Radio.Input />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>Free</Radio.Label>
        </Radio.Item>
        <Radio.Item value="team">
          <Radio.Input />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>Team</Radio.Label>
        </Radio.Item>
        <Radio.Item value="enterprise">
          <Radio.Input />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>Enterprise</Radio.Label>
        </Radio.Item>
      </Radio.Group>
    </Example>
  );
}

export function RadioVariantsExample() {
  return (
    <Example>
      <div className={styles.row}>
        {(['solid', 'outline'] as const).map((variant) => (
          <div key={variant} className={styles.column}>
            <p className={styles.caption}>variant=&quot;{variant}&quot;</p>
            <Radio.Group
              aria-label={`Variant ${variant}`}
              name={`variant-${variant}`}
              defaultValue="b"
            >
              {(['a', 'b'] as const).map((value) => (
                <Radio.Item key={value} value={value} variant={variant}>
                  <Radio.Input />
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Radio.Label>{value === 'a' ? 'Unselected' : 'Selected'}</Radio.Label>
                </Radio.Item>
              ))}
            </Radio.Group>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function RadioSizesExample() {
  return (
    <Example>
      <Radio.Group aria-label="Sizes" name="sizes" defaultValue="md" orientation="horizontal">
        {SIZES.map((size) => (
          <Radio.Item key={size} value={size} size={size}>
            <Radio.Input />
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Radio.Label>{size}</Radio.Label>
          </Radio.Item>
        ))}
      </Radio.Group>
    </Example>
  );
}

export function RadioColorsExample() {
  return (
    <Example>
      <div
        className={styles.matrixScroll}
        role="group"
        aria-label="Radio colors, scrollable"
        tabIndex={0}
      >
        <div className={styles.matrixPairs}>
          <span />
          <span className={styles.matrixHead}>solid</span>
          <span className={styles.matrixHead}>outline</span>
          {SCHEMES.map((colorScheme) => (
            <Fragment key={colorScheme}>
              <span className={styles.matrixRow}>{colorScheme}</span>
              {(['solid', 'outline'] as const).map((variant) => (
                <Radio.Group
                  key={variant}
                  aria-label={`${colorScheme}, ${variant}`}
                  name={`color-${colorScheme}-${variant}`}
                  defaultValue="on"
                  orientation="horizontal"
                >
                  {(['off', 'on'] as const).map((value) => (
                    <Radio.Item
                      key={value}
                      value={value}
                      variant={variant}
                      colorScheme={colorScheme}
                    >
                      <Radio.Input aria-label={`${colorScheme}, ${variant}, ${value}`} />
                      <Radio.Control>
                        <Radio.Indicator />
                      </Radio.Control>
                    </Radio.Item>
                  ))}
                </Radio.Group>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function RadioStatesExample() {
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
          <p className={styles.caption}>Default</p>
          <Radio.Group aria-label="Default" name="state-default" defaultValue="a">
            {(['a', 'b'] as const).map((value) => (
              <Radio.Item key={value} value={value}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>Option {value}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>Invalid and required</p>
          <Radio.Group aria-label="Invalid" name="state-invalid" invalid required>
            {(['a', 'b'] as const).map((value) => (
              <Radio.Item key={value} value={value}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>Option {value}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>Disabled group</p>
          <Radio.Group aria-label="Disabled" name="state-disabled" defaultValue="a" disabled>
            {(['a', 'b'] as const).map((value) => (
              <Radio.Item key={value} value={value}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>Option {value}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>One disabled item</p>
          <Radio.Group aria-label="One disabled" name="state-one-disabled" defaultValue="a">
            <Radio.Item value="a">
              <Radio.Input />
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Label>Option a</Radio.Label>
            </Radio.Item>
            <Radio.Item value="b" disabled>
              <Radio.Input />
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Label>Option b (disabled)</Radio.Label>
            </Radio.Item>
          </Radio.Group>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>Read-only</p>
          <Radio.Group aria-label="Read-only" name="state-readonly" defaultValue="a" readOnly>
            {(['a', 'b'] as const).map((value) => (
              <Radio.Item key={value} value={value}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>Option {value}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
        </div>
        <div className={styles.cell}>
          <Field.Root validate={validate}>
            <Field.Label>Validating (choose one)</Field.Label>
            <Radio.Group name="state-validating">
              {(['a', 'b'] as const).map((value) => (
                <Radio.Item key={value} value={value}>
                  <Radio.Input />
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Radio.Label>Option {value}</Radio.Label>
                </Radio.Item>
              ))}
            </Radio.Group>
          </Field.Root>
          <p className={styles.hint}>A change starts a 3 second validation.</p>
        </div>
      </div>
    </Example>
  );
}

export function RadioOrientationExample() {
  return (
    <Example>
      <div className={styles.row}>
        {(['vertical', 'horizontal'] as const).map((orientation) => (
          <div key={orientation} className={styles.column}>
            <p className={styles.caption}>orientation=&quot;{orientation}&quot;</p>
            <Radio.Group
              aria-label={`Plan, ${orientation}`}
              name={`plan-${orientation}`}
              orientation={orientation}
              defaultValue="team"
            >
              {PLANS.map((plan) => (
                <Radio.Item key={plan} value={plan}>
                  <Radio.Input />
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Radio.Label>{plan}</Radio.Label>
                </Radio.Item>
              ))}
            </Radio.Group>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function RadioControlledUncontrolledExample() {
  const [value, setValue] = useState('team');
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <Radio.Group
            aria-label="Controlled plan"
            name="controlled-plan"
            value={value}
            onValueChange={setValue}
          >
            {PLANS.map((plan) => (
              <Radio.Item key={plan} value={plan}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>{plan}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
          <p className={styles.readout}>
            value: <code>{JSON.stringify(value)}</code>
          </p>
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            onClick={() => setValue('free')}
          >
            Select free from outside
          </Button>
        </div>
        <div className={styles.cell}>
          <Radio.Group aria-label="Uncontrolled plan" name="uncontrolled-plan" defaultValue="team">
            {PLANS.map((plan) => (
              <Radio.Item key={plan} value={plan}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>{plan}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
          <p className={styles.readout}>defaultValue: the group holds the state.</p>
        </div>
      </div>
    </Example>
  );
}

export function RadioInsideFieldExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Field.Root
          validate={(value) =>
            value === 'enterprise' ? 'Talk to us first: enterprise is by quote.' : null
          }
        >
          <Field.Label>Plan</Field.Label>
          <Radio.Group name="field-plan" defaultValue="free">
            {PLANS.map((plan) => (
              <Radio.Item key={plan} value={plan}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>{plan}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
          <Field.Description>Choose enterprise to see the validator.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Billing</Field.Label>
          <Radio.Group name="field-billing">
            {(['monthly', 'yearly'] as const).map((cycle) => (
              <Radio.Item key={cycle} value={cycle}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>{cycle}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
          <Field.Error>Choose a billing cycle.</Field.Error>
        </Field.Root>
      </div>
    </Example>
  );
}

export function RadioFormResetExample() {
  return (
    <Example>
      {/* The form has a reset button and no submit target: the handler stops an Enter key from
          submitting it natively and navigating the docs page. */}
      <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
        <Radio.Group aria-label="Plan" name="plan" defaultValue="team">
          {PLANS.map((plan) => (
            <Radio.Item key={plan} value={plan}>
              <Radio.Input />
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Label>{plan} (default: team)</Radio.Label>
            </Radio.Item>
          ))}
        </Radio.Group>
        <p className={styles.hint}>Pick another plan, then reset the form.</p>
        <div className={styles.row}>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function RadioDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={styles.densityRow}>
        {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
          <ThemeProvider key={density} theme={theme} density={density} className={styles.surface}>
            <p className={styles.densityTitle}>{density}</p>
            <MeasuredRadio size="sm" />
            <MeasuredRadio size="md" />
            <MeasuredRadio size="lg" />
          </ThemeProvider>
        ))}
      </div>
    </Example>
  );
}

export function RadioRightToLeftExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {(['ltr', 'rtl'] as const).map((dir) => (
          <div key={dir} dir={dir} className={styles.rtlPane}>
            <p className={styles.caption}>dir=&quot;{dir}&quot;</p>
            <Radio.Group aria-label={`Plan, ${dir}`} name={`rtl-${dir}`} defaultValue="free">
              {PLANS.map((plan) => (
                <Radio.Item key={plan} value={plan}>
                  <Radio.Input />
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Radio.Label>{plan}</Radio.Label>
                </Radio.Item>
              ))}
            </Radio.Group>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function RadioAsChildExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Radio.Group asChild name="aschild-plan" defaultValue="team">
          <div aria-label="Plan as a div" className={styles.tinted}>
            {PLANS.map((plan) => (
              <Radio.Item key={plan} value={plan}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>{plan}</Radio.Label>
              </Radio.Item>
            ))}
          </div>
        </Radio.Group>
        <Radio.Group aria-label="Own glyph" name="aschild-glyph" defaultValue="on">
          <Radio.Item value="on">
            <Radio.Input />
            <Radio.Control>
              <Radio.Indicator asChild>
                <svg viewBox="0 0 16 16" width="10" height="10" fill="currentColor">
                  <rect x="3" y="3" width="10" height="10" rx="2" />
                </svg>
              </Radio.Indicator>
            </Radio.Control>
            <Radio.Label>The indicator draws its own glyph</Radio.Label>
          </Radio.Item>
        </Radio.Group>
      </div>
    </Example>
  );
}

export function RadioCompositionExample() {
  const [submitted, setSubmitted] = useState<string>('');
  return (
    <Example>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify({ plan: data.get('plan'), billing: data.get('billing') }));
        }}
      >
        <Field.Root required>
          <Field.Label>Plan</Field.Label>
          <Radio.Group name="plan" required defaultValue="team">
            {PLANS.map((plan) => (
              <Radio.Item key={plan} value={plan}>
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>{plan}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
          <Field.Description>
            The selected value is submitted under the group name.
          </Field.Description>
        </Field.Root>
        <Field.Root>
          <Field.Label>Billing</Field.Label>
          <Radio.Group name="billing" orientation="horizontal" defaultValue="monthly">
            {(['monthly', 'yearly'] as const).map((cycle) => (
              <Radio.Item key={cycle} value={cycle} variant="solid">
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>{cycle}</Radio.Label>
              </Radio.Item>
            ))}
          </Radio.Group>
        </Field.Root>
        <div className={styles.row}>
          <Button type="submit">Continue</Button>
        </div>
        <p className={styles.readout}>
          FormData: <code>{submitted === '' ? '(not submitted)' : submitted}</code>
        </p>
      </form>
    </Example>
  );
}

export function RadioClassNameStylingExample() {
  return (
    <Example>
      <Radio.Group aria-label="Plan" name="classname-plan" defaultValue="team">
        {(['free', 'team'] as const).map((plan) => (
          <Radio.Item key={plan} value={plan}>
            <Radio.Input />
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Radio.Label className={styles.upper}>{plan}</Radio.Label>
          </Radio.Item>
        ))}
      </Radio.Group>
    </Example>
  );
}

export function RadioStylingExample() {
  return (
    <Example>
      <div className={styles.row}>
        <Radio.Group aria-label="Accent and mark" name="styling-accent" defaultValue="on">
          <Radio.Item
            value="on"
            style={{ '--panux-radio-accent': 'var(--panux-success-solid)' } as CSSProperties}
          >
            <Radio.Input />
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Radio.Label>Accent</Radio.Label>
          </Radio.Item>
        </Radio.Group>
        <Radio.Group aria-label="Size" name="styling-size" defaultValue="on">
          <Radio.Item value="on" style={{ '--panux-radio-size': '28px' } as CSSProperties}>
            <Radio.Input />
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Radio.Label>Size</Radio.Label>
          </Radio.Item>
        </Radio.Group>
        <Radio.Group aria-label="Gap" name="styling-gap" defaultValue="on">
          <Radio.Item value="on" style={{ '--panux-radio-gap': '20px' } as CSSProperties}>
            <Radio.Input />
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Radio.Label>Gap</Radio.Label>
          </Radio.Item>
        </Radio.Group>
      </div>
    </Example>
  );
}
