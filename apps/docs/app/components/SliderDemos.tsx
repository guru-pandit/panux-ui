'use client';

// Live demos for slider.mdx. A client module: the demos hold state, refs and handlers. The
// server-rendered counterpart (a Slider rendered in a Server Component) is FormsServerDemos.tsx. The
// demo-source generator globs `app/components/*Demos.tsx`, so this file needs no extra registration
// (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the Slider API: `useSiteMode` (in ButtonDemoHelpers.tsx),
// `useMeasuredSize` and `Readout` (in ToggleDemoHelpers.tsx), `InnerAttributes` and `FormDataReadout`
// (in FormControlDemoHelpers.tsx) and the layout classes in FormControlDemos.module.css and
// ToggleDemos.module.css. `FormDataReadout` prints what the real form would submit: one entry per
// thumb, from the hidden range inputs.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Slider } from '@panux-ui/react/slider';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { useRef, useState, type CSSProperties } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import { Example } from './Example';
import { FormDataReadout, InnerAttributes } from './FormControlDemoHelpers';
import { Readout, useMeasuredSize } from './ToggleDemoHelpers';
import styles from './FormControlDemos.module.css';
import toggleStyles from './ToggleDemos.module.css';

const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const INPUT = 'input[type="range"]';

// The measured block size of a Slider.Root, so the density claim is a measured one. Docs
// scaffolding: the Slider is the plain component and the ref goes to the Root.
function MeasuredSlider({ size, density }: { size: 'sm' | 'md' | 'lg'; density: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const measured = useMeasuredSize(ref);
  return (
    <div className={styles.sliderCell}>
      <label className={styles.label} htmlFor={`sl-density-${density}-${size}`}>
        {size}
      </label>
      <Slider.Root ref={ref} size={size} defaultValue={[40]}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb id={`sl-density-${density}-${size}`} />
      </Slider.Root>
      <Readout>
        <span data-testid={`slider-root-${density}-${size}`}>{measured}</span>
      </Readout>
    </div>
  );
}

export function SliderUsageExample() {
  return (
    <Example>
      <div className={styles.sliderCell}>
        <label className={styles.label} htmlFor="sl-usage">
          Volume
        </label>
        <Slider.Root defaultValue={[40]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb id="sl-usage" />
        </Slider.Root>
      </div>
    </Example>
  );
}

export function SliderSizesExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        {SIZES.map((size) => (
          <div key={size} className={styles.cell}>
            <label className={styles.label} htmlFor={`sl-size-${size}`}>
              {size === 'md' ? 'md (default)' : size}
            </label>
            <Slider.Root size={size} defaultValue={[40]}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb id={`sl-size-${size}`} />
            </Slider.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SliderColorsExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        {SCHEMES.map((colorScheme) => (
          <div key={colorScheme} className={styles.cell}>
            <label className={styles.label} htmlFor={`sl-color-${colorScheme}`}>
              {colorScheme === 'accent' ? 'accent (default)' : colorScheme}
            </label>
            <Slider.Root colorScheme={colorScheme} defaultValue={[60]}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb id={`sl-color-${colorScheme}`} />
            </Slider.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SliderRadiusExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        {RADII.map((radius) => (
          <div key={radius} className={styles.cell}>
            <label className={styles.label} htmlFor={`sl-radius-${radius}`}>
              {radius === 'md' ? 'md (default)' : radius}
            </label>
            <Slider.Root size="lg" radius={radius} defaultValue={[50]}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb id={`sl-radius-${radius}`} />
            </Slider.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SliderRangeExample() {
  const [value, setValue] = useState([20, 70]);
  return (
    <Example>
      <div className={styles.sliderCell}>
        <span id="sl-range-label" className={styles.label}>
          Price range
        </span>
        <Slider.Root aria-labelledby="sl-range-label" value={value} onValueChange={setValue}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb aria-label="Minimum price" />
          <Slider.Thumb aria-label="Maximum price" />
        </Slider.Root>
        <p className={toggleStyles.readout}>
          Values: <code>{JSON.stringify(value)}</code>
        </p>
        <p className={toggleStyles.hint}>
          Drag a thumb toward the other: they never cross. Home and End stop at the neighbour.
        </p>
      </div>
    </Example>
  );
}

export function SliderStepExample() {
  return (
    <Example>
      <form className={styles.gridWide} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-step-default">
            step=1, largeStep not set (10)
          </label>
          <Slider.Root name="default" defaultValue={[50]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-step-default" />
          </Slider.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-step-five">
            step=5 largeStep=25
          </label>
          <Slider.Root name="five" step={5} largeStep={25} defaultValue={[50]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-step-five" />
          </Slider.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-step-quarter">
            min=0 max=1 step=0.25
          </label>
          <Slider.Root name="quarter" min={0} max={1} step={0.25} defaultValue={[0.5]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-step-quarter" />
          </Slider.Root>
        </div>
        <FormDataReadout names={['default', 'five', 'quarter']} />
        <p className={toggleStyles.hint}>Focus a thumb, then press the arrow keys or PageUp.</p>
      </form>
    </Example>
  );
}

export function SliderOrientationExample() {
  return (
    <Example>
      <div className={styles.verticalRow}>
        <div className={styles.sliderCell}>
          <label className={styles.label} htmlFor="sl-horizontal">
            horizontal (default)
          </label>
          <Slider.Root defaultValue={[40]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-horizontal" />
          </Slider.Root>
        </div>
        <div className={styles.verticalCell}>
          <Slider.Root orientation="vertical" defaultValue={[40]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-vertical" />
          </Slider.Root>
          <label className={styles.label} htmlFor="sl-vertical">
            vertical
          </label>
        </div>
        <div className={styles.verticalCell}>
          <Slider.Root
            orientation="vertical"
            defaultValue={[20, 80]}
            style={{ '--panux-slider-length': '8rem' } as CSSProperties}
            aria-labelledby="sl-vertical-range-label"
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb aria-label="Vertical minimum" />
            <Slider.Thumb aria-label="Vertical maximum" />
          </Slider.Root>
          <span id="sl-vertical-range-label" className={styles.label}>
            vertical range, 8rem
          </span>
        </div>
      </div>
    </Example>
  );
}

export function SliderValueTextExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-text-none">
            No value text
          </label>
          <Slider.Root defaultValue={[40]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-text-none" />
          </Slider.Root>
          <InnerAttributes selector={INPUT} names={['aria-valuenow', 'aria-valuetext']} />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-text-percent">
            formatOptions percent
          </label>
          <Slider.Root
            min={0}
            max={1}
            step={0.01}
            defaultValue={[0.4]}
            formatOptions={{ style: 'percent' }}
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-text-percent" />
          </Slider.Root>
          <InnerAttributes selector={INPUT} names={['aria-valuenow', 'aria-valuetext']} />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-text-currency">
            formatOptions currency, de-DE
          </label>
          <Slider.Root
            locale="de-DE"
            min={0}
            max={500}
            step={10}
            defaultValue={[120]}
            formatOptions={{ style: 'currency', currency: 'EUR' }}
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-text-currency" />
          </Slider.Root>
          <InnerAttributes selector={INPUT} names={['aria-valuenow', 'aria-valuetext']} />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-text-days">
            getValueText
          </label>
          <Slider.Root
            min={1}
            max={14}
            defaultValue={[3]}
            getValueText={(value) => `${value} ${value === 1 ? 'day' : 'days'}`}
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-text-days" />
          </Slider.Root>
          <InnerAttributes selector={INPUT} names={['aria-valuenow', 'aria-valuetext']} />
        </div>
      </div>
    </Example>
  );
}

export function SliderDisabledReadOnlyExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-disabled">
            disabled
          </label>
          <Slider.Root disabled defaultValue={[40]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-disabled" />
          </Slider.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-readonly">
            readOnly (try to drag or press a key)
          </label>
          <Slider.Root readOnly defaultValue={[40]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-readonly" />
          </Slider.Root>
          <InnerAttributes selector={INPUT} names={['aria-readonly', 'aria-valuenow']} />
        </div>
        <div className={styles.cell}>
          <span id="sl-disabled-range-label" className={styles.label}>
            disabled range
          </span>
          <Slider.Root disabled defaultValue={[20, 70]} aria-labelledby="sl-disabled-range-label">
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb aria-label="Disabled minimum" />
            <Slider.Thumb aria-label="Disabled maximum" />
          </Slider.Root>
        </div>
      </div>
    </Example>
  );
}

export function SliderInvalidRequiredExample() {
  return (
    <Example>
      <form className={styles.gridWide} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-invalid">
            invalid
          </label>
          <Slider.Root invalid defaultValue={[40]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-invalid" />
          </Slider.Root>
          <InnerAttributes selector={INPUT} names={['aria-invalid', 'data-invalid']} />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-required">
            required
          </label>
          <Slider.Root required defaultValue={[0]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-required" />
          </Slider.Root>
          <InnerAttributes selector={INPUT} names={['required', 'data-required']} />
          <Button type="submit" size="sm" variant="outline" colorScheme="neutral">
            Submit (never blocked by required)
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function SliderControlledUncontrolledExample() {
  const [value, setValue] = useState([30]);
  return (
    <Example>
      <div className={toggleStyles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-controlled">
            Controlled (value)
          </label>
          <Slider.Root value={value} onValueChange={setValue}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-controlled" />
          </Slider.Root>
          <p className={toggleStyles.readout}>
            State: <code>{JSON.stringify(value)}</code>
          </p>
          <div className={toggleStyles.row}>
            <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setValue([80])}>
              Set 80
            </Button>
            <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setValue([0])}>
              Reset to 0
            </Button>
          </div>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-uncontrolled">
            Uncontrolled (defaultValue)
          </label>
          <Slider.Root defaultValue={[30]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-uncontrolled" />
          </Slider.Root>
          <p className={toggleStyles.readout}>The component holds the value.</p>
        </div>
      </div>
    </Example>
  );
}

export function SliderCommitExample() {
  const [changes, setChanges] = useState(0);
  const [commits, setCommits] = useState(0);
  const [committed, setCommitted] = useState<number[]>([30]);
  return (
    <Example>
      <div className={styles.sliderCell}>
        <label className={styles.label} htmlFor="sl-commit">
          Drag me, or press a key
        </label>
        <Slider.Root
          defaultValue={[30]}
          onValueChange={() => setChanges((count) => count + 1)}
          onValueCommit={(values) => {
            setCommits((count) => count + 1);
            setCommitted(values);
          }}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb id="sl-commit" />
        </Slider.Root>
        <p className={toggleStyles.readout}>
          onValueChange calls: <code>{changes}</code>. onValueCommit calls: <code>{commits}</code>.
          Last committed value: <code>{JSON.stringify(committed)}</code>.
        </p>
      </div>
    </Example>
  );
}

export function SliderInsideFieldExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <Field.Root>
          <Field.Label>Brightness</Field.Label>
          <Slider.Root defaultValue={[60]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
          <Field.Description>Applies to every screen.</Field.Description>
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Volume</Field.Label>
          <Slider.Root defaultValue={[95]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
          <Field.Error>Above 90 the speakers can distort.</Field.Error>
        </Field.Root>
        <Field.Root disabled>
          <Field.Label>Bass (set by your admin)</Field.Label>
          <Slider.Root defaultValue={[30]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
        </Field.Root>
      </div>
    </Example>
  );
}

export function SliderFormResetExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-reset-volume">
            Volume (default: 25)
          </label>
          <Slider.Root name="volume" defaultValue={[25]}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-reset-volume" />
          </Slider.Root>
        </div>
        <div className={styles.cell}>
          <span id="sl-reset-range-label" className={styles.label}>
            Price range (default: 10 to 60)
          </span>
          <Slider.Root name="price" defaultValue={[10, 60]} aria-labelledby="sl-reset-range-label">
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb aria-label="Minimum price" />
            <Slider.Thumb aria-label="Maximum price" />
          </Slider.Root>
        </div>
        <FormDataReadout names={['volume', 'price']} />
        <div className={toggleStyles.row}>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function SliderDensityExample() {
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
            <MeasuredSlider size="sm" density={density} />
            <MeasuredSlider size="md" density={density} />
            <MeasuredSlider size="lg" density={density} />
          </ThemeProvider>
        ))}
      </div>
    </Example>
  );
}

export function SliderRightToLeftExample() {
  return (
    <Example>
      <div className={toggleStyles.grid}>
        {(['ltr', 'rtl'] as const).map((dir) => (
          <div key={dir} dir={dir} className={toggleStyles.rtlPane}>
            <p className={toggleStyles.caption}>dir=&quot;{dir}&quot;</p>
            <label className={styles.label} htmlFor={`sl-dir-${dir}`}>
              {dir === 'rtl' ? 'الصوت' : 'Volume'}
            </label>
            <Slider.Root defaultValue={[30]}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb id={`sl-dir-${dir}`} />
            </Slider.Root>
            <span id={`sl-dir-range-${dir}`} className={styles.label}>
              {dir === 'rtl' ? 'النطاق' : 'Range'}
            </span>
            <Slider.Root defaultValue={[20, 70]} aria-labelledby={`sl-dir-range-${dir}`}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb aria-label={dir === 'rtl' ? 'الأدنى' : 'Minimum'} />
              <Slider.Thumb aria-label={dir === 'rtl' ? 'الأعلى' : 'Maximum'} />
            </Slider.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SliderAsChildExample() {
  return (
    <Example>
      <div className={styles.sliderCell}>
        <label className={styles.label} htmlFor="sl-as-child">
          A section is the root
        </label>
        <Slider.Root asChild defaultValue={[40]}>
          <section className={styles.tinted}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-as-child" />
          </section>
        </Slider.Root>
      </div>
    </Example>
  );
}

export function SliderCompositionExample() {
  const [submitted, setSubmitted] = useState('');
  return (
    <Example>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(
            JSON.stringify({ volume: data.get('volume'), budget: data.getAll('budget') }),
          );
        }}
      >
        <Field.Root>
          <Field.Label>Volume</Field.Label>
          <Slider.Root
            name="volume"
            defaultValue={[0.4]}
            formatOptions={{ style: 'percent' }}
            min={0}
            max={1}
            step={0.05}
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
          <Field.Description>One entry under the name volume.</Field.Description>
        </Field.Root>
        <div className={styles.cell}>
          <span id="sl-composition-budget" className={styles.label}>
            Budget
          </span>
          <Slider.Root
            name="budget"
            min={0}
            max={1000}
            step={50}
            defaultValue={[200, 600]}
            aria-labelledby="sl-composition-budget"
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb aria-label="Minimum budget" />
            <Slider.Thumb aria-label="Maximum budget" />
          </Slider.Root>
        </div>
        <div className={toggleStyles.row}>
          <Button type="submit">Apply</Button>
        </div>
        <p className={toggleStyles.readout}>
          FormData: <code>{submitted === '' ? '(not submitted)' : submitted}</code>
        </p>
      </form>
    </Example>
  );
}

export function SliderClassNameStylingExample() {
  return (
    <Example>
      <div className={styles.sliderCell}>
        <label className={styles.label} htmlFor="sl-class">
          A class on the Root
        </label>
        <Slider.Root className={styles.tinted} defaultValue={[40]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb id="sl-class" />
        </Slider.Root>
      </div>
    </Example>
  );
}

export function SliderStylingExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-style-accent">
            Accent (range, thumb and ring)
          </label>
          <Slider.Root
            defaultValue={[60]}
            style={{ '--panux-slider-accent': 'var(--panux-success-solid)' } as CSSProperties}
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-style-accent" />
          </Slider.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-style-size">
            Track and thumb size
          </label>
          <Slider.Root
            defaultValue={[60]}
            style={
              {
                '--panux-slider-track-size': '0.75rem',
                '--panux-slider-thumb-size': '2rem',
              } as CSSProperties
            }
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-style-size" />
          </Slider.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sl-style-colors">
            Track and range colors
          </label>
          <Slider.Root
            defaultValue={[60]}
            style={
              {
                '--panux-slider-track-bg': 'var(--panux-warning-bg)',
                '--panux-slider-range-bg': 'var(--panux-warning-solid)',
              } as CSSProperties
            }
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb id="sl-style-colors" />
          </Slider.Root>
        </div>
      </div>
    </Example>
  );
}
