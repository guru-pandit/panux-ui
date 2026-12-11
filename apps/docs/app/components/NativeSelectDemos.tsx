'use client';

// Live demos for native-select.mdx. A client module: the demos hold state, refs and handlers. The
// server-rendered counterpart (a NativeSelect rendered in a Server Component) is
// FormsServerDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`, so this file
// needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the NativeSelect API: `useSiteMode` (in ButtonDemoHelpers.tsx),
// `useMeasuredSize` and `Readout` (in ToggleDemoHelpers.tsx), `InnerAttributes` and `FormDataReadout`
// (in FormControlDemoHelpers.tsx) and the layout classes in FormControlDemos.module.css and
// ToggleDemos.module.css. Every prop, value and handler a reader would copy is in the demo's own
// source.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { NativeSelect } from '@panux-ui/react/native-select';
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

// The measured height of a NativeSelect, so the density claim is a measured one. Docs scaffolding:
// the NativeSelect is the plain component.
function MeasuredSelect({ size, density }: { size: 'sm' | 'md' | 'lg'; density: string }) {
  const ref = useRef<HTMLSelectElement>(null);
  const measured = useMeasuredSize(ref);
  return (
    <div className={styles.cell}>
      <label className={styles.label} htmlFor={`ns-density-${density}-${size}`}>
        {size}
      </label>
      <NativeSelect ref={ref} id={`ns-density-${density}-${size}`} size={size} defaultValue="fr">
        <option value="de">Germany</option>
        <option value="fr">France</option>
      </NativeSelect>
      <Readout>
        <span data-testid={`native-select-height-${density}-${size}`}>{measured}</span>
      </Readout>
    </div>
  );
}

export function NativeSelectUsageExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="ns-usage">
          Country
        </label>
        <NativeSelect id="ns-usage" placeholder="Choose a country">
          <option value="de">Germany</option>
          <option value="fr">France</option>
          <option value="in">India</option>
        </NativeSelect>
      </div>
    </Example>
  );
}

export function NativeSelectSizesExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {SIZES.map((size) => (
          <div key={size} className={styles.cell}>
            <label className={styles.label} htmlFor={`ns-size-${size}`}>
              {size === 'md' ? 'md (default)' : size}
            </label>
            <NativeSelect id={`ns-size-${size}`} size={size} defaultValue="fr">
              <option value="de">Germany</option>
              <option value="fr">France</option>
              <option value="in">India</option>
            </NativeSelect>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function NativeSelectVariantsExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {VARIANTS.map((variant) => (
          <div key={variant} className={styles.cell}>
            <label className={styles.label} htmlFor={`ns-variant-${variant}`}>
              {variant === 'outline' ? 'outline (default)' : variant}
            </label>
            <NativeSelect id={`ns-variant-${variant}`} variant={variant} defaultValue="fr">
              <option value="de">Germany</option>
              <option value="fr">France</option>
              <option value="in">India</option>
            </NativeSelect>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function NativeSelectColorsExample() {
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
                <NativeSelect
                  key={variant}
                  aria-label={`${variant} ${colorScheme}`}
                  variant={variant}
                  colorScheme={colorScheme}
                  defaultValue="fr"
                >
                  <option value="de">Germany</option>
                  <option value="fr">France</option>
                </NativeSelect>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function NativeSelectRadiusExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {RADII.map((radius) => (
          <div key={radius} className={styles.cell}>
            <label className={styles.label} htmlFor={`ns-radius-${radius}`}>
              {radius === 'md' ? 'md (default)' : radius}
            </label>
            <NativeSelect id={`ns-radius-${radius}`} radius={radius} defaultValue="fr">
              <option value="de">Germany</option>
              <option value="fr">France</option>
            </NativeSelect>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function NativeSelectPlaceholderExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-placeholder-none">
            No placeholder
          </label>
          <NativeSelect id="ns-placeholder-none">
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-placeholder-on">
            placeholder
          </label>
          <NativeSelect id="ns-placeholder-on" placeholder="Choose a country">
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-placeholder-default">
            placeholder and defaultValue
          </label>
          <NativeSelect id="ns-placeholder-default" placeholder="Choose a country" defaultValue="fr">
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
        </div>
        <form className={styles.cell} onSubmit={(event) => event.preventDefault()}>
          <label className={styles.label} htmlFor="ns-placeholder-required">
            placeholder and required
          </label>
          <NativeSelect id="ns-placeholder-required" placeholder="Choose a country" required>
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
          <Button type="submit" size="sm" variant="outline" colorScheme="neutral">
            Submit
          </Button>
        </form>
      </div>
    </Example>
  );
}

export function NativeSelectOptionGroupsExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-groups">
            Option groups
          </label>
          <NativeSelect id="ns-groups" placeholder="Choose a city">
            <optgroup label="Germany">
              <option value="ber">Berlin</option>
              <option value="muc">Munich</option>
            </optgroup>
            <optgroup label="France">
              <option value="par">Paris</option>
              <option value="lyo">Lyon</option>
            </optgroup>
          </NativeSelect>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-disabled-options">
            Disabled option and group
          </label>
          <NativeSelect id="ns-disabled-options" defaultValue="par">
            <option value="ber" disabled>
              Berlin (sold out)
            </option>
            <option value="par">Paris</option>
            <optgroup label="Closed" disabled>
              <option value="rom">Rome</option>
            </optgroup>
          </NativeSelect>
        </div>
      </div>
    </Example>
  );
}

export function NativeSelectDisabledExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {VARIANTS.map((variant) => (
          <div key={variant} className={styles.cell}>
            <label className={styles.label} htmlFor={`ns-disabled-${variant}`}>
              disabled, {variant}
            </label>
            <NativeSelect id={`ns-disabled-${variant}`} variant={variant} disabled defaultValue="fr">
              <option value="de">Germany</option>
              <option value="fr">France</option>
            </NativeSelect>
          </div>
        ))}
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-disabled-placeholder">
            disabled, placeholder shown
          </label>
          <NativeSelect id="ns-disabled-placeholder" disabled placeholder="Choose a country">
            <option value="de">Germany</option>
          </NativeSelect>
        </div>
      </div>
    </Example>
  );
}

export function NativeSelectInvalidRequiredExample() {
  // A deterministic stand-in for a request: it answers after 3 seconds, and the abort signal
  // (a newer run, a reset or an unmount) stops its timer.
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
          <label className={styles.label} htmlFor="ns-invalid">
            invalid
          </label>
          <NativeSelect id="ns-invalid" invalid defaultValue="fr">
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-required">
            required
          </label>
          <NativeSelect id="ns-required" required placeholder="Choose a country">
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
          <InnerAttributes selector="select" names={['required', 'data-required', 'aria-invalid']} />
        </div>
        <Field.Root required>
          <Field.Label>Required in a Field</Field.Label>
          <NativeSelect placeholder="Choose a country">
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
          <Field.Description>Open it and leave without a choice.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root validate={validate}>
          <Field.Label>Validating (change it, then leave)</Field.Label>
          <NativeSelect defaultValue="fr">
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
        </Field.Root>
      </div>
    </Example>
  );
}

export function NativeSelectReadOnlyExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-readonly">
            Read-only (try to change it)
          </label>
          <NativeSelect id="ns-readonly" name="country" readOnly defaultValue="fr">
            <option value="de">Germany</option>
            <option value="fr">France</option>
            <option value="in">India</option>
          </NativeSelect>
          <InnerAttributes
            selector="select"
            names={['aria-readonly', 'data-readonly', 'required', 'readonly']}
          />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-writable">
            Writable, for comparison
          </label>
          <NativeSelect id="ns-writable" name="plan" defaultValue="team">
            <option value="free">Free</option>
            <option value="team">Team</option>
          </NativeSelect>
        </div>
        <FormDataReadout names={['country', 'plan']} />
      </form>
    </Example>
  );
}

export function NativeSelectControlledUncontrolledExample() {
  const [value, setValue] = useState('fr');
  return (
    <Example>
      <div className={toggleStyles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-controlled">
            Controlled (value)
          </label>
          <NativeSelect
            id="ns-controlled"
            value={value}
            onValueChange={(next) => setValue(next)}
          >
            <option value="de">Germany</option>
            <option value="fr">France</option>
            <option value="in">India</option>
          </NativeSelect>
          <p className={toggleStyles.readout}>
            State: <code>{JSON.stringify(value)}</code>
          </p>
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            onClick={() => setValue('in')}
          >
            Select India from outside
          </Button>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-uncontrolled">
            Uncontrolled (defaultValue)
          </label>
          <NativeSelect id="ns-uncontrolled" defaultValue="fr">
            <option value="de">Germany</option>
            <option value="fr">France</option>
            <option value="in">India</option>
          </NativeSelect>
          <p className={toggleStyles.readout}>The browser holds the value.</p>
        </div>
      </div>
    </Example>
  );
}

export function NativeSelectInsideFieldExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <Field.Root
          validate={(value) => (value === '' ? 'Choose a country to continue.' : null)}
        >
          <Field.Label>Country</Field.Label>
          <NativeSelect placeholder="Choose a country">
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
          <Field.Description>Validated when you leave the field.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Plan</Field.Label>
          <NativeSelect defaultValue="free">
            <option value="free">Free</option>
            <option value="team">Team</option>
          </NativeSelect>
          <Field.Error>The free plan cannot invite members.</Field.Error>
        </Field.Root>
        <Field.Root disabled>
          <Field.Label>Region (set by your admin)</Field.Label>
          <NativeSelect defaultValue="eu">
            <option value="eu">Europe</option>
          </NativeSelect>
        </Field.Root>
        <Field.Root readOnly>
          <Field.Label>Currency (read-only)</Field.Label>
          <NativeSelect defaultValue="eur">
            <option value="eur">Euro</option>
            <option value="usd">US dollar</option>
          </NativeSelect>
        </Field.Root>
      </div>
    </Example>
  );
}

export function NativeSelectFormResetExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-reset-country">
            Country (default: France)
          </label>
          <NativeSelect id="ns-reset-country" name="country" defaultValue="fr">
            <option value="de">Germany</option>
            <option value="fr">France</option>
            <option value="in">India</option>
          </NativeSelect>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-reset-city">
            City (default: the placeholder)
          </label>
          <NativeSelect id="ns-reset-city" name="city" placeholder="Choose a city">
            <option value="ber">Berlin</option>
            <option value="par">Paris</option>
          </NativeSelect>
        </div>
        <FormDataReadout names={['country', 'city']} />
        <div className={toggleStyles.row}>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function NativeSelectDensityExample() {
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
            <MeasuredSelect size="sm" density={density} />
            <MeasuredSelect size="md" density={density} />
            <MeasuredSelect size="lg" density={density} />
          </ThemeProvider>
        ))}
      </div>
    </Example>
  );
}

export function NativeSelectRightToLeftExample() {
  return (
    <Example>
      <div className={toggleStyles.grid}>
        {(['ltr', 'rtl'] as const).map((dir) => (
          <div key={dir} dir={dir} className={toggleStyles.rtlPane}>
            <p className={toggleStyles.caption}>dir=&quot;{dir}&quot;</p>
            <label className={styles.label} htmlFor={`ns-dir-${dir}`}>
              {dir === 'rtl' ? 'البلد' : 'Country'}
            </label>
            <NativeSelect id={`ns-dir-${dir}`} defaultValue="fr">
              <option value="de">{dir === 'rtl' ? 'ألمانيا' : 'Germany'}</option>
              <option value="fr">{dir === 'rtl' ? 'فرنسا' : 'France'}</option>
            </NativeSelect>
            <label className={styles.label} htmlFor={`ns-dir-placeholder-${dir}`}>
              {dir === 'rtl' ? 'المدينة' : 'City'}
            </label>
            <NativeSelect
              id={`ns-dir-placeholder-${dir}`}
              placeholder={dir === 'rtl' ? 'اختر مدينة' : 'Choose a city'}
            >
              <option value="par">{dir === 'rtl' ? 'باريس' : 'Paris'}</option>
            </NativeSelect>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function NativeSelectAsChildExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="ns-as-child">
          A select you configure yourself
        </label>
        <NativeSelect asChild>
          <select id="ns-as-child" name="country" defaultValue="fr">
            <option value="">Choose a country</option>
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </select>
        </NativeSelect>
      </div>
    </Example>
  );
}

export function NativeSelectCompositionExample() {
  const [submitted, setSubmitted] = useState('');
  return (
    <Example>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify({ country: data.get('country'), plan: data.get('plan') }));
        }}
      >
        <Field.Root required>
          <Field.Label>Country</Field.Label>
          <NativeSelect name="country" placeholder="Choose a country">
            <option value="de">Germany</option>
            <option value="fr">France</option>
            <option value="in">India</option>
          </NativeSelect>
          <Field.Description>Required: the empty option blocks the submit.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root>
          <Field.Label>Plan</Field.Label>
          <NativeSelect name="plan" variant="subtle" defaultValue="team">
            <option value="free">Free</option>
            <option value="team">Team</option>
            <option value="enterprise">Enterprise</option>
          </NativeSelect>
        </Field.Root>
        <div className={toggleStyles.row}>
          <Button type="submit">Continue</Button>
        </div>
        <p className={toggleStyles.readout}>
          FormData: <code>{submitted === '' ? '(not submitted)' : submitted}</code>
        </p>
      </form>
    </Example>
  );
}

export function NativeSelectClassNameStylingExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="ns-class">
          Monospace
        </label>
        <NativeSelect id="ns-class" className={styles.mono} defaultValue="fr">
          <option value="de">Germany</option>
          <option value="fr">France</option>
        </NativeSelect>
      </div>
    </Example>
  );
}

export function NativeSelectStylingExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-style-border">
            Border color
          </label>
          <NativeSelect
            id="ns-style-border"
            defaultValue="fr"
            style={{ '--panux-native-select-border-color': 'var(--panux-success-solid)' } as CSSProperties}
          >
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-style-height">
            Height and padding
          </label>
          <NativeSelect
            id="ns-style-height"
            defaultValue="fr"
            style={
              {
                '--panux-native-select-height': '3.5rem',
                '--panux-native-select-padding-inline': 'var(--panux-space-5)',
              } as CSSProperties
            }
          >
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="ns-style-accent">
            Accent and chevron
          </label>
          <NativeSelect
            id="ns-style-accent"
            defaultValue="fr"
            style={
              {
                '--panux-native-select-accent': 'var(--panux-warning-solid)',
                '--panux-native-select-indicator-color': 'var(--panux-warning-text)',
              } as CSSProperties
            }
          >
            <option value="de">Germany</option>
            <option value="fr">France</option>
          </NativeSelect>
        </div>
      </div>
    </Example>
  );
}
