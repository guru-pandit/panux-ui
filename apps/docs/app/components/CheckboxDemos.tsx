'use client';

// Live demos for checkbox.mdx. A client module: the demos hold state and handlers. The
// server-rendered counterpart (a Checkbox rendered in a Server Component) is
// FormsServerDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`, so this
// file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the Checkbox API: `useSiteMode` (in ButtonDemoHelpers.tsx),
// `useMeasuredSize` and `Readout` (in ToggleDemoHelpers.tsx; they print what the DOM says) and the
// layout classes in ToggleDemos.module.css. Every prop, value and handler a reader would copy is
// in the demo's own source.

import { Button } from '@panux-ui/react/button';
import { Checkbox } from '@panux-ui/react/checkbox';
import { Field } from '@panux-ui/react/field';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { Fragment, useRef, useState, type CSSProperties } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import { Example } from './Example';
import { Readout, useMeasuredSize } from './ToggleDemoHelpers';
import styles from './ToggleDemos.module.css';

const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

// The measured box of a Checkbox, so the density claim is a measured one. Docs scaffolding: the
// Checkbox is the plain component and the ref goes to the part that draws the box.
function MeasuredCheckbox({ size }: { size: 'sm' | 'md' | 'lg' }) {
  const ref = useRef<HTMLSpanElement>(null);
  const measured = useMeasuredSize(ref);
  return (
    <div className={styles.cell}>
      <Checkbox.Root size={size} defaultChecked>
        <Checkbox.Input />
        <Checkbox.Control ref={ref}>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label>{size}</Checkbox.Label>
      </Checkbox.Root>
      <Readout>
        <span data-testid={`checkbox-box-${size}`}>{measured}</span>
      </Readout>
    </div>
  );
}

export function CheckboxUsageExample() {
  return (
    <Example>
      <Checkbox.Root defaultChecked>
        <Checkbox.Input />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label>Email me a weekly summary</Checkbox.Label>
      </Checkbox.Root>
    </Example>
  );
}

export function CheckboxVariantsExample() {
  return (
    <Example>
      <div className={styles.row}>
        {(['solid', 'outline'] as const).map((variant) => (
          <div key={variant} className={styles.column}>
            <p className={styles.caption}>variant=&quot;{variant}&quot;</p>
            <Checkbox.Root variant={variant}>
              <Checkbox.Input />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label>Unchecked</Checkbox.Label>
            </Checkbox.Root>
            <Checkbox.Root variant={variant} defaultChecked>
              <Checkbox.Input />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label>Checked</Checkbox.Label>
            </Checkbox.Root>
            <Checkbox.Root variant={variant} defaultChecked="indeterminate">
              <Checkbox.Input />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label>Indeterminate</Checkbox.Label>
            </Checkbox.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function CheckboxSizesExample() {
  return (
    <Example>
      <div className={styles.row}>
        {SIZES.map((size) => (
          <Checkbox.Root key={size} size={size} defaultChecked>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>{size}</Checkbox.Label>
          </Checkbox.Root>
        ))}
      </div>
    </Example>
  );
}

export function CheckboxColorsExample() {
  const columns = [
    { variant: 'solid', checked: false, label: 'solid' },
    { variant: 'solid', checked: true, label: 'solid, checked' },
    { variant: 'outline', checked: false, label: 'outline' },
    { variant: 'outline', checked: true, label: 'outline, checked' },
    { variant: 'solid', checked: 'indeterminate', label: 'indeterminate' },
  ] as const;
  return (
    <Example>
      <div
        className={styles.matrixScroll}
        role="group"
        aria-label="Checkbox colors, scrollable"
        tabIndex={0}
      >
        <div className={styles.matrix}>
          <span />
          {columns.map((column) => (
            <span key={column.label} className={styles.matrixHead}>
              {column.label}
            </span>
          ))}
          {SCHEMES.map((colorScheme) => (
            <Fragment key={colorScheme}>
              <span className={styles.matrixRow}>{colorScheme}</span>
              {columns.map((column) => (
                <Checkbox.Root
                  key={column.label}
                  colorScheme={colorScheme}
                  variant={column.variant}
                  defaultChecked={column.checked}
                >
                  <Checkbox.Input aria-label={`${colorScheme}, ${column.label}`} />
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Root>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function CheckboxRadiusExample() {
  return (
    <Example>
      <div className={styles.row}>
        {RADII.map((radius) => (
          <Checkbox.Root key={radius} radius={radius} defaultChecked>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>{radius}</Checkbox.Label>
          </Checkbox.Root>
        ))}
      </div>
    </Example>
  );
}

export function CheckboxStatesExample() {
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
          <Checkbox.Root>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Default</Checkbox.Label>
          </Checkbox.Root>
          <Checkbox.Root defaultChecked>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Checked</Checkbox.Label>
          </Checkbox.Root>
          <Checkbox.Root defaultChecked="indeterminate">
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Indeterminate</Checkbox.Label>
          </Checkbox.Root>
        </div>
        <div className={styles.cell}>
          <Checkbox.Root invalid>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Invalid</Checkbox.Label>
          </Checkbox.Root>
          <Checkbox.Root invalid defaultChecked>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Invalid, checked</Checkbox.Label>
          </Checkbox.Root>
          <Checkbox.Root required>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Required</Checkbox.Label>
          </Checkbox.Root>
        </div>
        <div className={styles.cell}>
          <Checkbox.Root disabled>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Disabled</Checkbox.Label>
          </Checkbox.Root>
          <Checkbox.Root disabled defaultChecked>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Disabled, checked</Checkbox.Label>
          </Checkbox.Root>
          <Checkbox.Root readOnly defaultChecked>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Read-only, checked</Checkbox.Label>
          </Checkbox.Root>
        </div>
        <div className={styles.cell}>
          <Field.Root validate={validate}>
            <Field.Label>Validating (toggle it)</Field.Label>
            <Checkbox.Root>
              <Checkbox.Input />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
            </Checkbox.Root>
          </Field.Root>
          <p className={styles.hint}>A change starts a 3 second validation.</p>
        </div>
      </div>
    </Example>
  );
}

export function CheckboxIndeterminateExample() {
  const [items, setItems] = useState({ email: true, sms: false, push: false });
  const values = Object.values(items);
  const all = values.every(Boolean);
  const none = values.every((value) => !value);
  return (
    <Example>
      <div className={styles.column}>
        <Checkbox.Root
          checked={all ? true : none ? false : 'indeterminate'}
          onCheckedChange={(checked) => setItems({ email: checked, sms: checked, push: checked })}
        >
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>All notifications</Checkbox.Label>
        </Checkbox.Root>
        <div className={styles.indent}>
          {(['email', 'sms', 'push'] as const).map((key) => (
            <Checkbox.Root
              key={key}
              checked={items[key]}
              onCheckedChange={(checked) =>
                setItems((previous) => ({ ...previous, [key]: checked }))
              }
            >
              <Checkbox.Input />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label>{key}</Checkbox.Label>
            </Checkbox.Root>
          ))}
        </div>
        <p className={styles.readout}>
          {values.filter(Boolean).length} of {values.length} on. A click on the parent checks every
          child, or clears them when all are on.
        </p>
      </div>
    </Example>
  );
}

export function CheckboxControlledUncontrolledExample() {
  const [checked, setChecked] = useState(true);
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <Checkbox.Root checked={checked} onCheckedChange={setChecked}>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Controlled (checked)</Checkbox.Label>
          </Checkbox.Root>
          <p className={styles.readout}>State: {String(checked)}</p>
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            onClick={() => setChecked(false)}
          >
            Clear from outside
          </Button>
        </div>
        <div className={styles.cell}>
          <Checkbox.Root defaultChecked>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Uncontrolled (defaultChecked)</Checkbox.Label>
          </Checkbox.Root>
          <p className={styles.readout}>The component holds the state.</p>
        </div>
      </div>
    </Example>
  );
}

export function CheckboxGroupOrientationExample() {
  const items = ['cheese', 'olives', 'peppers'];
  return (
    <Example>
      <div className={styles.row}>
        {(['vertical', 'horizontal'] as const).map((orientation) => (
          <div key={orientation} className={styles.column}>
            <p className={styles.caption}>orientation=&quot;{orientation}&quot;</p>
            <Checkbox.Group
              aria-label={`Toppings, ${orientation}`}
              name={`toppings-${orientation}`}
              orientation={orientation}
              defaultValue={['cheese']}
            >
              {items.map((value) => (
                <Checkbox.Root key={value} value={value}>
                  <Checkbox.Input />
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <Checkbox.Label>{value}</Checkbox.Label>
                </Checkbox.Root>
              ))}
            </Checkbox.Group>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function CheckboxGroupControlledExample() {
  const toppings = ['cheese', 'olives', 'peppers'];
  const [value, setValue] = useState<string[]>(['olives']);
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <Checkbox.Group
            aria-label="Controlled toppings"
            name="controlled-toppings"
            value={value}
            onValueChange={setValue}
          >
            {toppings.map((topping) => (
              <Checkbox.Root key={topping} value={topping}>
                <Checkbox.Input />
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Label>{topping}</Checkbox.Label>
              </Checkbox.Root>
            ))}
          </Checkbox.Group>
          <p className={styles.readout}>
            value: <code>{JSON.stringify(value)}</code>
          </p>
          <div className={styles.row}>
            <Button
              size="sm"
              variant="outline"
              colorScheme="neutral"
              onClick={() => setValue(toppings)}
            >
              Select all
            </Button>
            <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setValue([])}>
              Clear
            </Button>
          </div>
        </div>
        <div className={styles.cell}>
          <Checkbox.Group
            aria-label="Uncontrolled toppings"
            name="uncontrolled-toppings"
            defaultValue={['cheese', 'peppers']}
          >
            {toppings.map((topping) => (
              <Checkbox.Root key={topping} value={topping}>
                <Checkbox.Input />
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Label>{topping}</Checkbox.Label>
              </Checkbox.Root>
            ))}
          </Checkbox.Group>
          <p className={styles.readout}>defaultValue: the group holds the state.</p>
        </div>
      </div>
    </Example>
  );
}

export function CheckboxInsideFieldExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Field.Root>
          <Field.Label>Email me weekly</Field.Label>
          <Checkbox.Root>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox.Root>
          <Field.Description>You can change this later.</Field.Description>
        </Field.Root>
        <Field.Root
          validate={(_value, { values }) =>
            values && values.length > 0 ? null : 'Pick at least one.'
          }
        >
          <Field.Label>Toppings</Field.Label>
          <Checkbox.Group name="field-toppings" defaultValue={['cheese']}>
            {['cheese', 'olives'].map((value) => (
              <Checkbox.Root key={value} value={value}>
                <Checkbox.Input />
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Label>{value}</Checkbox.Label>
              </Checkbox.Root>
            ))}
          </Checkbox.Group>
          <Field.Description>Uncheck both to see the validator.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>I accept the terms</Field.Label>
          <Checkbox.Root>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox.Root>
          <Field.Error>Accept the terms to continue.</Field.Error>
        </Field.Root>
      </div>
    </Example>
  );
}

export function CheckboxFormResetExample() {
  return (
    <Example>
      {/* The form has a reset button and no submit target: the handler stops an Enter key from
          submitting it natively and navigating the docs page. */}
      <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
        <Checkbox.Root name="newsletter" defaultChecked>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Newsletter (default: checked)</Checkbox.Label>
        </Checkbox.Root>
        <Checkbox.Group aria-label="Toppings" name="toppings" defaultValue={['cheese']}>
          {['cheese', 'olives'].map((value) => (
            <Checkbox.Root key={value} value={value}>
              <Checkbox.Input />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label>{value}</Checkbox.Label>
            </Checkbox.Root>
          ))}
        </Checkbox.Group>
        <p className={styles.hint}>Change the boxes, then reset the form.</p>
        <div className={styles.row}>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function CheckboxDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={styles.densityRow}>
        {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
          <ThemeProvider key={density} theme={theme} density={density} className={styles.surface}>
            <p className={styles.densityTitle}>{density}</p>
            <MeasuredCheckbox size="sm" />
            <MeasuredCheckbox size="md" />
            <MeasuredCheckbox size="lg" />
          </ThemeProvider>
        ))}
      </div>
    </Example>
  );
}

export function CheckboxRightToLeftExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {(['ltr', 'rtl'] as const).map((dir) => (
          <div key={dir} dir={dir} className={styles.rtlPane}>
            <p className={styles.caption}>dir=&quot;{dir}&quot;</p>
            <Checkbox.Group
              aria-label={`Toppings, ${dir}`}
              name={`rtl-${dir}`}
              defaultValue={['cheese']}
            >
              {['cheese', 'olives'].map((value) => (
                <Checkbox.Root key={value} value={value}>
                  <Checkbox.Input />
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <Checkbox.Label>{value}</Checkbox.Label>
                </Checkbox.Root>
              ))}
            </Checkbox.Group>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function CheckboxAsChildExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Checkbox.Root asChild defaultChecked>
          <div className={styles.tinted}>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>A div is the root</Checkbox.Label>
          </div>
        </Checkbox.Root>
        <Checkbox.Root defaultChecked>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator asChild>
              <svg
                viewBox="0 0 16 16"
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M3 8h10M8 3v10" />
              </svg>
            </Checkbox.Indicator>
          </Checkbox.Control>
          <Checkbox.Label>The indicator draws its own glyph</Checkbox.Label>
        </Checkbox.Root>
      </div>
    </Example>
  );
}

export function CheckboxCompositionExample() {
  const [submitted, setSubmitted] = useState<string>('');
  return (
    <Example>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(
            JSON.stringify({ terms: data.get('terms'), interests: data.getAll('interests') }),
          );
        }}
      >
        <Field.Root>
          <Field.Label>Interests</Field.Label>
          <Checkbox.Group name="interests" defaultValue={['tokens']}>
            {['tokens', 'forms', 'themes'].map((value) => (
              <Checkbox.Root key={value} value={value}>
                <Checkbox.Input />
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Label>{value}</Checkbox.Label>
              </Checkbox.Root>
            ))}
          </Checkbox.Group>
          <Field.Description>
            Each checked item is submitted under the group name.
          </Field.Description>
        </Field.Root>
        <Field.Root required>
          <Field.Label>I accept the terms</Field.Label>
          <Checkbox.Root name="terms" value="accepted">
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox.Root>
          <Field.Error />
        </Field.Root>
        <div className={styles.row}>
          <Button type="submit">Sign up</Button>
        </div>
        <p className={styles.readout}>
          FormData: <code>{submitted === '' ? '(not submitted)' : submitted}</code>
        </p>
      </form>
    </Example>
  );
}

export function CheckboxClassNameStylingExample() {
  return (
    <Example>
      <Checkbox.Root defaultChecked>
        <Checkbox.Input />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label className={styles.upper}>Uppercase label</Checkbox.Label>
      </Checkbox.Root>
    </Example>
  );
}

export function CheckboxStylingExample() {
  return (
    <Example>
      <div className={styles.row}>
        <Checkbox.Root
          defaultChecked
          style={
            {
              '--panux-checkbox-accent': 'var(--panux-success-solid)',
              '--panux-checkbox-mark': 'var(--panux-fg-onsuccess)',
            } as CSSProperties
          }
        >
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Accent and mark</Checkbox.Label>
        </Checkbox.Root>
        <Checkbox.Root defaultChecked style={{ '--panux-checkbox-size': '28px' } as CSSProperties}>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Size</Checkbox.Label>
        </Checkbox.Root>
        <Checkbox.Root
          defaultChecked
          style={{ '--panux-checkbox-radius': 'var(--panux-radius-full)' } as CSSProperties}
        >
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Radius</Checkbox.Label>
        </Checkbox.Root>
      </div>
    </Example>
  );
}
