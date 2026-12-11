'use client';

// Live demos for number-input.mdx. A client module: the demos hold state, refs and handlers. The
// server-rendered counterpart (a NumberInput rendered in a Server Component) is
// FormsServerDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`, so this file
// needs no extra registration (see scripts/generate-demo-source.mjs).
//
// The look props (variant, size, radius, colorScheme) are on `NumberInput.Input`, never on the
// Root. Docs scaffolding that is not part of the NumberInput API: `useSiteMode` (in
// ButtonDemoHelpers.tsx), `useMeasuredSize` and `Readout` (in ToggleDemoHelpers.tsx),
// `InnerAttributes` and `FormDataReadout` (in FormControlDemoHelpers.tsx) and the layout classes in
// FormControlDemos.module.css and ToggleDemos.module.css. `FormDataReadout` prints the value the
// real form would submit: the canonical number of the hidden input, never the localised text.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { NumberInput } from '@panux-ui/react/number-input';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { Fragment, useRef, useState, type CSSProperties } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import { Example } from './Example';
import { FormDataReadout, InnerAttributes } from './FormControlDemoHelpers';
import { Readout, useMeasuredSize } from './ToggleDemoHelpers';
import styles from './FormControlDemos.module.css';
import toggleStyles from './ToggleDemos.module.css';

const SIZES = ['sm', 'md', 'lg'] as const;
const VARIANTS = ['outline', 'subtle'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

// The measured height of a NumberInput.Input, so the density claim is a measured one. Docs
// scaffolding: the NumberInput is the plain component and the ref goes to the input.
function MeasuredNumberInput({ size, density }: { size: 'sm' | 'md' | 'lg'; density: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const measured = useMeasuredSize(ref);
  return (
    <div className={styles.cell}>
      <label className={styles.label} htmlFor={`ni-density-${density}-${size}`}>
        {size}
      </label>
      <NumberInput.Root defaultValue={42}>
        <NumberInput.Input ref={ref} id={`ni-density-${density}-${size}`} size={size} />
        <NumberInput.Decrement />
        <NumberInput.Increment />
      </NumberInput.Root>
      <Readout>
        <span data-testid={`number-input-height-${density}-${size}`}>{measured}</span>
      </Readout>
    </div>
  );
}

export function NumberInputUsageExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="ni-usage">
          Quantity
        </label>
        <NumberInput.Root min={0} max={10} defaultValue={2}>
          <NumberInput.Input id="ni-usage" />
          <NumberInput.Decrement />
          <NumberInput.Increment />
        </NumberInput.Root>
      </div>
    </Example>
  );
}

export function NumberInputSizesExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {SIZES.map((size) => (
          <div key={size} className={styles.cell}>
            <label className={styles.label} htmlFor={`ni-size-${size}`}>
              {size === 'md' ? 'md (default)' : size}
            </label>
            <NumberInput.Root defaultValue={12}>
              <NumberInput.Input id={`ni-size-${size}`} size={size} />
              <NumberInput.Decrement />
              <NumberInput.Increment />
            </NumberInput.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function NumberInputVariantsExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {VARIANTS.map((variant) => (
          <div key={variant} className={styles.cell}>
            <label className={styles.label} htmlFor={`ni-variant-${variant}`}>
              {variant === 'outline' ? 'outline (default)' : variant}
            </label>
            <NumberInput.Root defaultValue={12}>
              <NumberInput.Input id={`ni-variant-${variant}`} variant={variant} />
              <NumberInput.Decrement />
              <NumberInput.Increment />
            </NumberInput.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function NumberInputColorsExample() {
  return (
    <Example>
      <div className={styles.matrixScroll} role="group" aria-label="Colors, scrollable" tabIndex={0}>
        <div className={styles.matrix}>
          <span />
          <p className={styles.matrixHead}>outline</p>
          <p className={styles.matrixHead}>subtle</p>
          {SCHEMES.map((colorScheme) => (
            <Fragment key={colorScheme}>
              <p className={styles.matrixRow}>{colorScheme}</p>
              {VARIANTS.map((variant) => (
                <NumberInput.Root key={variant} defaultValue={12}>
                  <NumberInput.Input
                    aria-label={`${variant} ${colorScheme}`}
                    variant={variant}
                    colorScheme={colorScheme}
                  />
                  <NumberInput.Decrement />
                  <NumberInput.Increment />
                </NumberInput.Root>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function NumberInputRadiusExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {RADII.map((radius) => (
          <div key={radius} className={styles.cell}>
            <label className={styles.label} htmlFor={`ni-radius-${radius}`}>
              {radius === 'md' ? 'md (default)' : radius}
            </label>
            <NumberInput.Root defaultValue={12}>
              <NumberInput.Input id={`ni-radius-${radius}`} radius={radius} />
              <NumberInput.Decrement />
              <NumberInput.Increment />
            </NumberInput.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function NumberInputMinMaxStepExample() {
  return (
    <Example>
      <form className={styles.gridWide} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-range">
            min=0 max=10, at the maximum
          </label>
          <NumberInput.Root name="range" min={0} max={10} defaultValue={10}>
            <NumberInput.Input id="ni-range" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-step">
            step=0.25
          </label>
          <NumberInput.Root name="step" step={0.25} defaultValue={1}>
            <NumberInput.Input id="ni-step" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-negative">
            min=-5 max=5 step=5
          </label>
          <NumberInput.Root name="negative" min={-5} max={5} step={5} defaultValue={0}>
            <NumberInput.Input id="ni-negative" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <FormDataReadout names={['range', 'step', 'negative']} />
        <p className={toggleStyles.hint}>
          Type 99 into the first field and press Tab: the value is clamped to 10.
        </p>
      </form>
    </Example>
  );
}

export function NumberInputLargeStepExample() {
  return (
    <Example>
      <form className={styles.gridWide} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-large-default">
            step=1, largeStep not set (10)
          </label>
          <NumberInput.Root name="default" defaultValue={50}>
            <NumberInput.Input id="ni-large-default" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-large-two">
            step=0.5 largeStep=2
          </label>
          <NumberInput.Root name="two" step={0.5} largeStep={2} defaultValue={5}>
            <NumberInput.Input id="ni-large-two" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-large-hundred">
            step=1 largeStep=100
          </label>
          <NumberInput.Root name="hundred" largeStep={100} defaultValue={0}>
            <NumberInput.Input id="ni-large-hundred" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <FormDataReadout names={['default', 'two', 'hundred']} />
        <p className={toggleStyles.hint}>Focus a field and press PageUp or PageDown.</p>
      </form>
    </Example>
  );
}

export function NumberInputFormattingExample() {
  return (
    <Example>
      <form className={styles.gridWide} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-format-decimal">
            Decimal
          </label>
          <NumberInput.Root
            name="decimal"
            step={0.5}
            defaultValue={1234.5}
            formatOptions={{ minimumFractionDigits: 2 }}
          >
            <NumberInput.Input id="ni-format-decimal" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-format-percent">
            Percent (type 50 or 50%)
          </label>
          <NumberInput.Root
            name="percent"
            min={0}
            max={1}
            step={0.01}
            defaultValue={0.25}
            formatOptions={{ style: 'percent' }}
          >
            <NumberInput.Input id="ni-format-percent" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-format-currency">
            Currency
          </label>
          <NumberInput.Root
            name="currency"
            min={0}
            step={0.01}
            defaultValue={19.99}
            formatOptions={{ style: 'currency', currency: 'USD' }}
          >
            <NumberInput.Input id="ni-format-currency" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-format-unit">
            Unit
          </label>
          <NumberInput.Root
            name="unit"
            min={0}
            defaultValue={72}
            formatOptions={{ style: 'unit', unit: 'kilometer-per-hour' }}
          >
            <NumberInput.Input id="ni-format-unit" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <FormDataReadout names={['decimal', 'percent', 'currency', 'unit']} />
      </form>
    </Example>
  );
}

export function NumberInputLocalesExample() {
  const locales = [
    { locale: 'en-US', dir: 'ltr' },
    { locale: 'de-DE', dir: 'ltr' },
    { locale: 'fr-FR', dir: 'ltr' },
    { locale: 'hi-IN', dir: 'ltr' },
    { locale: 'ar-EG', dir: 'rtl' },
  ] as const;
  return (
    <Example>
      <form className={styles.gridWide} onSubmit={(event) => event.preventDefault()}>
        {locales.map(({ locale, dir }) => (
          <div key={locale} dir={dir} className={toggleStyles.rtlPane}>
            <label className={styles.label} htmlFor={`ni-locale-${locale}`}>
              {locale}
            </label>
            <NumberInput.Root
              name={locale}
              locale={locale}
              step={0.01}
              defaultValue={1234567.89}
              formatOptions={{ minimumFractionDigits: 2 }}
            >
              <NumberInput.Input id={`ni-locale-${locale}`} />
              <NumberInput.Decrement />
              <NumberInput.Increment />
            </NumberInput.Root>
          </div>
        ))}
        <FormDataReadout names={locales.map(({ locale }) => locale)} />
      </form>
    </Example>
  );
}

export function NumberInputDisabledReadOnlyExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-disabled">
            disabled
          </label>
          <NumberInput.Root disabled defaultValue={5}>
            <NumberInput.Input id="ni-disabled" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-readonly">
            readOnly
          </label>
          <NumberInput.Root readOnly defaultValue={5}>
            <NumberInput.Input id="ni-readonly" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <InnerAttributes selector="input" names={['aria-readonly', 'data-readonly', 'readonly']} />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-disabled-subtle">
            disabled, subtle
          </label>
          <NumberInput.Root disabled defaultValue={5}>
            <NumberInput.Input id="ni-disabled-subtle" variant="subtle" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
      </div>
    </Example>
  );
}

export function NumberInputInvalidRequiredExample() {
  return (
    <Example>
      <form className={styles.grid} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-invalid">
            invalid
          </label>
          <NumberInput.Root invalid defaultValue={5}>
            <NumberInput.Input id="ni-invalid" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <InnerAttributes selector="input" names={['aria-invalid', 'data-invalid']} />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-required">
            required (empty)
          </label>
          <NumberInput.Root required>
            <NumberInput.Input id="ni-required" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <InnerAttributes selector="input" names={['required', 'data-required']} />
        </div>
        <div className={styles.cell}>
          <Button type="submit" size="sm" variant="outline" colorScheme="neutral">
            Submit (blocked while the required field is empty)
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function NumberInputControlledUncontrolledExample() {
  const [value, setValue] = useState<number | null>(8);
  return (
    <Example>
      <div className={toggleStyles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-controlled">
            Controlled (value)
          </label>
          <NumberInput.Root value={value} onValueChange={setValue} min={0} max={20}>
            <NumberInput.Input id="ni-controlled" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <p className={toggleStyles.readout}>
            State: <code>{JSON.stringify(value)}</code>
          </p>
          <div className={toggleStyles.row}>
            <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setValue(15)}>
              Set 15
            </Button>
            <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setValue(null)}>
              Clear
            </Button>
          </div>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-uncontrolled">
            Uncontrolled (defaultValue)
          </label>
          <NumberInput.Root defaultValue={8} min={0} max={20}>
            <NumberInput.Input id="ni-uncontrolled" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <p className={toggleStyles.readout}>The component holds the value.</p>
        </div>
      </div>
    </Example>
  );
}

export function NumberInputInsideFieldExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <Field.Root validate={(value) => (value === '' || Number(value) < 1 ? 'Order at least 1.' : null)}>
          <Field.Label>Quantity</Field.Label>
          <NumberInput.Root defaultValue={1} min={0} max={20}>
            <NumberInput.Input />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <Field.Description>Set it to 0 and leave the field to see the error.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Seats</Field.Label>
          <NumberInput.Root defaultValue={3}>
            <NumberInput.Input />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <Field.Error>Your plan includes 2 seats.</Field.Error>
        </Field.Root>
        <Field.Root disabled>
          <Field.Label>Discount (set by your admin)</Field.Label>
          <NumberInput.Root defaultValue={10}>
            <NumberInput.Input />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </Field.Root>
      </div>
    </Example>
  );
}

export function NumberInputFormResetExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-reset-three">
            Quantity (default: 3)
          </label>
          <NumberInput.Root name="quantity" defaultValue={3}>
            <NumberInput.Input id="ni-reset-three" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-reset-empty">
            Notes count (default: empty)
          </label>
          <NumberInput.Root name="count">
            <NumberInput.Input id="ni-reset-empty" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <FormDataReadout names={['quantity', 'count']} />
        <div className={toggleStyles.row}>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function NumberInputDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={toggleStyles.densityRow}>
        {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
          <ThemeProvider
            key={density}
            theme={theme}
            density={density}
            className={toggleStyles.surface}
          >
            <p className={toggleStyles.densityTitle}>{density}</p>
            <MeasuredNumberInput size="sm" density={density} />
            <MeasuredNumberInput size="md" density={density} />
            <MeasuredNumberInput size="lg" density={density} />
          </ThemeProvider>
        ))}
      </div>
    </Example>
  );
}

export function NumberInputRightToLeftExample() {
  return (
    <Example>
      <div className={toggleStyles.grid}>
        {(['ltr', 'rtl'] as const).map((dir) => (
          <div key={dir} dir={dir} className={toggleStyles.rtlPane}>
            <p className={toggleStyles.caption}>dir=&quot;{dir}&quot;</p>
            <label className={styles.label} htmlFor={`ni-dir-${dir}`}>
              {dir === 'rtl' ? 'الكمية' : 'Quantity'}
            </label>
            <NumberInput.Root defaultValue={12} locale={dir === 'rtl' ? 'ar-EG' : 'en-US'}>
              <NumberInput.Input id={`ni-dir-${dir}`} />
              <NumberInput.Decrement />
              <NumberInput.Increment />
            </NumberInput.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function NumberInputAsChildExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="ni-as-child">
          A section is the root, the steppers are your buttons
        </label>
        <div className={styles.tinted}>
          <NumberInput.Root asChild defaultValue={4}>
            <section>
              <NumberInput.Input id="ni-as-child" />
              <NumberInput.Decrement asChild aria-label="Remove one">
                <button type="button">-1</button>
              </NumberInput.Decrement>
              <NumberInput.Increment asChild aria-label="Add one">
                <button type="button">+1</button>
              </NumberInput.Increment>
            </section>
          </NumberInput.Root>
        </div>
      </div>
    </Example>
  );
}

export function NumberInputCompositionExample() {
  const [submitted, setSubmitted] = useState('');
  return (
    <Example>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(
            JSON.stringify({ quantity: data.get('quantity'), discount: data.get('discount') }),
          );
        }}
      >
        <Field.Root required>
          <Field.Label>Quantity</Field.Label>
          <NumberInput.Root name="quantity" min={1} max={20}>
            <NumberInput.Input />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <Field.Description>Required: an empty field blocks the submit.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root>
          <Field.Label>Discount</Field.Label>
          <NumberInput.Root
            name="discount"
            min={0}
            max={1}
            step={0.05}
            defaultValue={0.1}
            formatOptions={{ style: 'percent' }}
          >
            <NumberInput.Input variant="subtle" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
          <Field.Description>The form receives 0.1, not the text 10%.</Field.Description>
        </Field.Root>
        <div className={toggleStyles.row}>
          <Button type="submit">Add to cart</Button>
        </div>
        <p className={toggleStyles.readout}>
          FormData: <code>{submitted === '' ? '(not submitted)' : submitted}</code>
        </p>
      </form>
    </Example>
  );
}

export function NumberInputClassNameStylingExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="ni-class">
          Monospace
        </label>
        <NumberInput.Root defaultValue={1234}>
          <NumberInput.Input id="ni-class" className={styles.mono} />
          <NumberInput.Decrement />
          <NumberInput.Increment />
        </NumberInput.Root>
      </div>
    </Example>
  );
}

export function NumberInputStylingExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-style-border">
            Border color
          </label>
          <NumberInput.Root defaultValue={12}>
            <NumberInput.Input
              id="ni-style-border"
              style={{ '--panux-number-input-border-color': 'var(--panux-success-solid)' } as CSSProperties}
            />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-style-height">
            Input height and padding
          </label>
          <NumberInput.Root defaultValue={12}>
            <NumberInput.Input
              id="ni-style-height"
              style={
                {
                  '--panux-number-input-height': '3.5rem',
                  '--panux-number-input-padding-inline': 'var(--panux-space-5)',
                } as CSSProperties
              }
            />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ni-style-stepper">
            Stepper width and color (on the Root)
          </label>
          <NumberInput.Root
            defaultValue={12}
            style={
              {
                '--panux-number-input-stepper-size': '3rem',
                '--panux-number-input-stepper-color': 'var(--panux-accent-text)',
              } as CSSProperties
            }
          >
            <NumberInput.Input id="ni-style-stepper" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </NumberInput.Root>
        </div>
      </div>
    </Example>
  );
}
