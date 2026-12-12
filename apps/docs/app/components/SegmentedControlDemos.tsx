'use client';

// Live demos for segmented-control.mdx. A client module: the demos hold state, refs and handlers.
// The server-rendered counterpart (a SegmentedControl rendered in a Server Component) is
// FormsServerDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`, so this file
// needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the SegmentedControl API: `useSiteMode` (in
// ButtonDemoHelpers.tsx), `useMeasuredSize` and `Readout` (in ToggleDemoHelpers.tsx),
// `InnerAttributes` and `FormDataReadout` (in FormControlDemoHelpers.tsx), the three small inline
// glyphs below and the layout classes in FormControlDemos.module.css and ToggleDemos.module.css.
// Every prop, value and handler a reader would copy is in the demo's own source.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { SegmentedControl } from '@panux-ui/react/segmented-control';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { Fragment, useRef, useState, type CSSProperties } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import { Example } from './Example';
import { FormDataReadout, InnerAttributes } from './FormControlDemoHelpers';
import { Readout, useMeasuredSize } from './ToggleDemoHelpers';
import styles from './FormControlDemos.module.css';
import toggleStyles from './ToggleDemos.module.css';

const SIZES = ['sm', 'md', 'lg'] as const;
const VARIANTS = ['solid', 'outline'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

const glyph = {
  width: 16,
  height: 16,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  'aria-hidden': true,
} as const;

function ListGlyph() {
  return (
    <svg {...glyph}>
      <path d="M3 4h10M3 8h10M3 12h10" />
    </svg>
  );
}

function GridGlyph() {
  return (
    <svg {...glyph}>
      <path d="M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z" />
    </svg>
  );
}

function BoardGlyph() {
  return (
    <svg {...glyph}>
      <path d="M3 3h3v10H3zM10 3h3v6h-3z" />
    </svg>
  );
}

// The measured height of a SegmentedControl, so the density claim is a measured one. Docs
// scaffolding: the SegmentedControl is the plain component.
function MeasuredControl({ size, density }: { size: 'sm' | 'md' | 'lg'; density: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const measured = useMeasuredSize(ref);
  return (
    <div className={styles.cell}>
      <p className={styles.label}>{size}</p>
      <SegmentedControl.Root ref={ref} size={size} defaultValue="week" aria-label={`${density} ${size}`}>
        <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
        <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
      </SegmentedControl.Root>
      <Readout>
        <span data-testid={`segmented-control-height-${density}-${size}`}>{measured}</span>
      </Readout>
    </div>
  );
}

export function SegmentedControlUsageExample() {
  return (
    <Example>
      <SegmentedControl.Root name="view" defaultValue="list" aria-label="View">
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
      </SegmentedControl.Root>
    </Example>
  );
}

export function SegmentedControlSizesExample() {
  return (
    <Example>
      <div className={styles.gridSegments}>
        {SIZES.map((size) => (
          <div key={size} className={styles.cell}>
            <p className={styles.label}>{size === 'md' ? 'md (default)' : size}</p>
            <SegmentedControl.Root size={size} defaultValue="week" aria-label={`Period, ${size}`}>
              <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
              <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
              <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
            </SegmentedControl.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SegmentedControlVariantsExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {VARIANTS.map((variant) => (
          <div key={variant} className={styles.cell}>
            <p className={styles.label}>{variant === 'solid' ? 'solid (default)' : variant}</p>
            <SegmentedControl.Root variant={variant} defaultValue="week" aria-label={`Period, ${variant}`}>
              <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
              <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
              <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
            </SegmentedControl.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SegmentedControlColorsExample() {
  return (
    <Example>
      <div className={styles.matrixScroll} role="group" aria-label="Colors, scrollable" tabIndex={0}>
        <div className={styles.matrix}>
          <span />
          <p className={styles.matrixHead}>solid</p>
          <p className={styles.matrixHead}>outline</p>
          {SCHEMES.map((colorScheme) => (
            <Fragment key={colorScheme}>
              <p className={styles.matrixRow}>{colorScheme}</p>
              {VARIANTS.map((variant) => (
                <SegmentedControl.Root
                  key={variant}
                  variant={variant}
                  colorScheme={colorScheme}
                  defaultValue="week"
                  aria-label={`${variant} ${colorScheme}`}
                >
                  <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
                  <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
                </SegmentedControl.Root>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function SegmentedControlRadiusExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {RADII.map((radius) => (
          <div key={radius} className={styles.cell}>
            <p className={styles.label}>{radius === 'md' ? 'md (default)' : radius}</p>
            <SegmentedControl.Root radius={radius} defaultValue="week" aria-label={`Period, radius ${radius}`}>
              <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
              <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
            </SegmentedControl.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SegmentedControlWithIconExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.label}>Icon and text</p>
          <SegmentedControl.Root defaultValue="list" aria-label="View, icon and text">
            <SegmentedControl.Item value="list">
              <ListGlyph />
              List
            </SegmentedControl.Item>
            <SegmentedControl.Item value="grid">
              <GridGlyph />
              Grid
            </SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.label}>Icon only (aria-label on each item)</p>
          <SegmentedControl.Root defaultValue="list" aria-label="View, icon only">
            <SegmentedControl.Item value="list" aria-label="List">
              <ListGlyph />
            </SegmentedControl.Item>
            <SegmentedControl.Item value="grid" aria-label="Grid">
              <GridGlyph />
            </SegmentedControl.Item>
            <SegmentedControl.Item value="board" aria-label="Board">
              <BoardGlyph />
            </SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
      </div>
    </Example>
  );
}

export function SegmentedControlOrientationExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.label}>horizontal (default)</p>
          <SegmentedControl.Root orientation="horizontal" defaultValue="week" aria-label="Period, horizontal">
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
            <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.label}>vertical</p>
          <SegmentedControl.Root orientation="vertical" defaultValue="week" aria-label="Period, vertical">
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
            <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
      </div>
    </Example>
  );
}

export function SegmentedControlFullWidthExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <SegmentedControl.Root className={styles.fullWidth} defaultValue="week" aria-label="Period, full width">
          <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
          <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
          <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
        </SegmentedControl.Root>
      </div>
    </Example>
  );
}

export function SegmentedControlNothingSelectedExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <p className={styles.label}>No defaultValue: nothing is selected</p>
          <SegmentedControl.Root name="size" aria-label="T-shirt size, none chosen">
            <SegmentedControl.Item value="s">S</SegmentedControl.Item>
            <SegmentedControl.Item value="m">M</SegmentedControl.Item>
            <SegmentedControl.Item value="l">L</SegmentedControl.Item>
          </SegmentedControl.Root>
          <InnerAttributes
            selector="[data-panux-segmented-control-indicator]"
            names={['data-measured']}
          />
        </div>
        <FormDataReadout names={['size']} />
      </form>
    </Example>
  );
}

export function SegmentedControlDisabledExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {VARIANTS.map((variant) => (
          <div key={variant} className={styles.cell}>
            <p className={styles.label}>disabled group, {variant}</p>
            <SegmentedControl.Root
              variant={variant}
              disabled
              defaultValue="week"
              aria-label={`Period, disabled ${variant}`}
            >
              <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
              <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
              <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
            </SegmentedControl.Root>
          </div>
        ))}
        <div className={styles.cell}>
          <p className={styles.label}>one disabled segment (skipped by the arrow keys)</p>
          <SegmentedControl.Root defaultValue="day" aria-label="Period, one segment disabled">
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week" disabled>
              Week
            </SegmentedControl.Item>
            <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
      </div>
    </Example>
  );
}

export function SegmentedControlInvalidRequiredExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.label}>invalid</p>
          <SegmentedControl.Root invalid defaultValue="week" aria-label="Period, invalid">
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
          </SegmentedControl.Root>
          <InnerAttributes selector="[role='radiogroup']" names={['aria-invalid', 'data-invalid']} />
        </div>
        <form className={styles.cell} onSubmit={(event) => event.preventDefault()}>
          <p className={styles.label}>required (submit with nothing chosen)</p>
          <SegmentedControl.Root required name="plan" aria-label="Plan, required">
            <SegmentedControl.Item value="free">Free</SegmentedControl.Item>
            <SegmentedControl.Item value="team">Team</SegmentedControl.Item>
          </SegmentedControl.Root>
          <Button type="submit" size="sm" variant="outline" colorScheme="neutral">
            Submit
          </Button>
        </form>
      </div>
    </Example>
  );
}

export function SegmentedControlReadOnlyExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <p className={styles.label}>Read-only (try to change it)</p>
          <SegmentedControl.Root readOnly name="view" defaultValue="grid" aria-label="View, read-only">
            <SegmentedControl.Item value="list">List</SegmentedControl.Item>
            <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
          </SegmentedControl.Root>
          <InnerAttributes selector="[role='radiogroup']" names={['data-readonly', 'aria-readonly']} />
        </div>
        <FormDataReadout names={['view']} />
      </form>
    </Example>
  );
}

export function SegmentedControlControlledUncontrolledExample() {
  const [value, setValue] = useState('week');
  return (
    <Example>
      <div className={toggleStyles.grid}>
        <div className={styles.cell}>
          <p className={styles.label}>Controlled (value)</p>
          <SegmentedControl.Root
            value={value}
            onValueChange={(next) => setValue(next)}
            aria-label="Period, controlled"
          >
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
            <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
          </SegmentedControl.Root>
          <p className={toggleStyles.readout}>
            State: <code>{JSON.stringify(value)}</code>
          </p>
          <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setValue('month')}>
            Select Month from outside
          </Button>
        </div>
        <div className={styles.cell}>
          <p className={styles.label}>Uncontrolled (defaultValue)</p>
          <SegmentedControl.Root defaultValue="week" aria-label="Period, uncontrolled">
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
            <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
          </SegmentedControl.Root>
          <p className={toggleStyles.readout}>The group holds the value.</p>
        </div>
      </div>
    </Example>
  );
}

export function SegmentedControlInsideFieldExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <Field.Root validate={(value) => (value === '' ? 'Choose a billing period.' : null)}>
          <Field.Label>Billing period</Field.Label>
          <SegmentedControl.Root name="billing">
            <SegmentedControl.Item value="monthly">Monthly</SegmentedControl.Item>
            <SegmentedControl.Item value="yearly">Yearly</SegmentedControl.Item>
          </SegmentedControl.Root>
          <Field.Description>Required once you pick a plan. Tab through it and out.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Seats</Field.Label>
          <SegmentedControl.Root defaultValue="5">
            <SegmentedControl.Item value="5">5</SegmentedControl.Item>
            <SegmentedControl.Item value="25">25</SegmentedControl.Item>
          </SegmentedControl.Root>
          <Field.Error>Your plan allows 10 seats at most.</Field.Error>
        </Field.Root>
        <Field.Root disabled>
          <Field.Label>Region (set by your admin)</Field.Label>
          <SegmentedControl.Root defaultValue="eu">
            <SegmentedControl.Item value="eu">EU</SegmentedControl.Item>
            <SegmentedControl.Item value="us">US</SegmentedControl.Item>
          </SegmentedControl.Root>
        </Field.Root>
        <Field.Root readOnly>
          <Field.Label>Currency (read-only)</Field.Label>
          <SegmentedControl.Root defaultValue="eur">
            <SegmentedControl.Item value="eur">EUR</SegmentedControl.Item>
            <SegmentedControl.Item value="usd">USD</SegmentedControl.Item>
          </SegmentedControl.Root>
        </Field.Root>
      </div>
    </Example>
  );
}

export function SegmentedControlFormResetExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <p className={styles.label}>View (default: Grid)</p>
          <SegmentedControl.Root name="view" defaultValue="grid" aria-label="View">
            <SegmentedControl.Item value="list">List</SegmentedControl.Item>
            <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
            <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.label}>Unit (default: nothing)</p>
          <SegmentedControl.Root name="unit" aria-label="Unit">
            <SegmentedControl.Item value="km">km</SegmentedControl.Item>
            <SegmentedControl.Item value="mi">mi</SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
        <FormDataReadout names={['view', 'unit']} />
        <div className={toggleStyles.row}>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function SegmentedControlDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={toggleStyles.densityRow}>
        {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
          <ThemeProvider key={density} theme={theme} density={density} className={toggleStyles.surface}>
            <p className={toggleStyles.densityTitle}>{density}</p>
            <MeasuredControl size="sm" density={density} />
            <MeasuredControl size="md" density={density} />
            <MeasuredControl size="lg" density={density} />
          </ThemeProvider>
        ))}
      </div>
    </Example>
  );
}

export function SegmentedControlRightToLeftExample() {
  return (
    <Example>
      <div className={toggleStyles.grid}>
        {(['ltr', 'rtl'] as const).map((dir) => (
          <div key={dir} dir={dir} className={toggleStyles.rtlPane}>
            <p className={toggleStyles.caption}>dir=&quot;{dir}&quot;</p>
            <SegmentedControl.Root
              defaultValue="week"
              aria-label={dir === 'rtl' ? 'الفترة' : 'Period'}
            >
              <SegmentedControl.Item value="day">{dir === 'rtl' ? 'يوم' : 'Day'}</SegmentedControl.Item>
              <SegmentedControl.Item value="week">{dir === 'rtl' ? 'أسبوع' : 'Week'}</SegmentedControl.Item>
              <SegmentedControl.Item value="month">{dir === 'rtl' ? 'شهر' : 'Month'}</SegmentedControl.Item>
            </SegmentedControl.Root>
            <SegmentedControl.Root
              orientation="vertical"
              defaultValue="week"
              aria-label={dir === 'rtl' ? 'الفترة، عمودي' : 'Period, vertical'}
            >
              <SegmentedControl.Item value="day">{dir === 'rtl' ? 'يوم' : 'Day'}</SegmentedControl.Item>
              <SegmentedControl.Item value="week">{dir === 'rtl' ? 'أسبوع' : 'Week'}</SegmentedControl.Item>
            </SegmentedControl.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SegmentedControlAsChildExample() {
  return (
    <Example>
      <SegmentedControl.Root asChild defaultValue="b" aria-label="Alignment">
        <div className={styles.tinted}>
          <SegmentedControl.Item value="a" asChild>
            <b>Start</b>
          </SegmentedControl.Item>
          <SegmentedControl.Item value="b" asChild>
            <b>Center</b>
          </SegmentedControl.Item>
          <SegmentedControl.Item value="c" asChild>
            <b>End</b>
          </SegmentedControl.Item>
        </div>
      </SegmentedControl.Root>
    </Example>
  );
}

export function SegmentedControlCompositionExample() {
  const [submitted, setSubmitted] = useState('');
  return (
    <Example>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(JSON.stringify({ plan: data.get('plan'), billing: data.get('billing') }));
        }}
      >
        <Field.Root required>
          <Field.Label>Plan</Field.Label>
          <SegmentedControl.Root name="plan" className={styles.fullWidth}>
            <SegmentedControl.Item value="free">Free</SegmentedControl.Item>
            <SegmentedControl.Item value="team">Team</SegmentedControl.Item>
            <SegmentedControl.Item value="business">Business</SegmentedControl.Item>
          </SegmentedControl.Root>
          <Field.Description>Required: submit without a plan to see the native message.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root>
          <Field.Label>Billing</Field.Label>
          <SegmentedControl.Root name="billing" variant="outline" defaultValue="monthly">
            <SegmentedControl.Item value="monthly">Monthly</SegmentedControl.Item>
            <SegmentedControl.Item value="yearly">Yearly</SegmentedControl.Item>
          </SegmentedControl.Root>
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

export function SegmentedControlClassNameStylingExample() {
  return (
    <Example>
      <SegmentedControl.Root className={styles.upper} defaultValue="week" aria-label="Period, uppercase">
        <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
        <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
        <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
      </SegmentedControl.Root>
    </Example>
  );
}

export function SegmentedControlStylingExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <div className={styles.cell}>
          <p className={styles.label}>Track and edge</p>
          <SegmentedControl.Root
            defaultValue="week"
            aria-label="Period, custom track"
            style={
              {
                '--panux-segmented-control-bg': 'var(--panux-warning-bg)',
                '--panux-segmented-control-border-color': 'var(--panux-warning-text)',
              } as CSSProperties
            }
          >
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.label}>Padding and gap</p>
          <SegmentedControl.Root
            defaultValue="week"
            aria-label="Period, roomy"
            style={
              {
                '--panux-segmented-control-padding': 'var(--panux-space-2)',
                '--panux-segmented-control-gap': 'var(--panux-space-1)',
              } as CSSProperties
            }
          >
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.label}>Block color and its text</p>
          <SegmentedControl.Root
            defaultValue="week"
            aria-label="Period, custom block"
            style={
              {
                '--panux-segmented-control-accent': 'var(--panux-success-solid)',
                '--panux-segmented-control-indicator-fg': 'var(--panux-fg-onsuccess)',
              } as CSSProperties
            }
          >
            <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
            <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
          </SegmentedControl.Root>
        </div>
      </div>
    </Example>
  );
}
