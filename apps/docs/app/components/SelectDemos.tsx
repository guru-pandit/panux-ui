'use client';

// Live demos for select.mdx. A client module: the demos hold state, refs and handlers. The
// server-rendered counterpart (a Select rendered in a Server Component) is FormsServerDemos.tsx. The
// demo-source generator globs `app/components/*Demos.tsx`, so this file needs no extra registration
// (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the Select API: `useSiteMode` (in ButtonDemoHelpers.tsx),
// `useMeasuredSize` and `Readout` (in ToggleDemoHelpers.tsx), `InnerAttributes` and `FormDataReadout`
// (in FormControlDemoHelpers.tsx), the layout classes in FormControlDemos.module.css and
// ToggleDemos.module.css, and `FruitList` and `CityList` below: a Select.Content with its Select.Viewport
// and one Select.Item per entry, kept in one place so a gallery can show the axis it is about. The
// Usage, Groups, Placement, Control and Composition demos write the whole tree out.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Select } from '@panux-ui/react/select';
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

const FRUITS = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'date', label: 'Date' },
] as const;

const CITIES = [
  'Amsterdam',
  'Athens',
  'Auckland',
  'Bangkok',
  'Barcelona',
  'Berlin',
  'Bogota',
  'Brussels',
  'Budapest',
  'Cairo',
  'Cape Town',
  'Copenhagen',
  'Dublin',
  'Helsinki',
  'Istanbul',
  'Jakarta',
  'Lagos',
  'Lima',
  'Lisbon',
  'Madrid',
  'Manila',
  'Mumbai',
  'Nairobi',
  'Oslo',
  'Paris',
  'Prague',
  'Reykjavik',
  'Rome',
  'Santiago',
  'Seoul',
  'Singapore',
  'Stockholm',
  'Sydney',
  'Tokyo',
  'Vienna',
  'Warsaw',
  'Zurich',
] as const;

// A Select.Content with its Select.Viewport and four items. The viewport is named with `label`:
// outside a Field.Label, a listbox needs a name of its own (`false` leaves it to the Field).
function FruitList({ label = 'Fruit' }: { label?: string | false }) {
  return (
    <Select.Content>
      <Select.Viewport aria-label={label === false ? undefined : label}>
        {FRUITS.map((fruit) => (
          <Select.Item key={fruit.value} value={fruit.value}>
            <Select.ItemText>{fruit.label}</Select.ItemText>
            <Select.ItemIndicator />
          </Select.Item>
        ))}
      </Select.Viewport>
    </Select.Content>
  );
}

function CityList({ label = 'City', maxHeight }: { label?: string; maxHeight?: number | string }) {
  return (
    <Select.Content maxHeight={maxHeight}>
      <Select.Viewport aria-label={label}>
        {CITIES.map((city) => (
          <Select.Item key={city} value={city.toLowerCase().replace(' ', '-')}>
            <Select.ItemText>{city}</Select.ItemText>
            <Select.ItemIndicator />
          </Select.Item>
        ))}
      </Select.Viewport>
    </Select.Content>
  );
}

// The measured height of a Select.Trigger, so the density claim is a measured one. Docs scaffolding:
// the Select is the plain component.
function MeasuredSelect({ size, density }: { size: 'sm' | 'md' | 'lg'; density: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const measured = useMeasuredSize(ref);
  return (
    <div className={styles.cell}>
      <label className={styles.label} htmlFor={`sel-density-${density}-${size}`}>
        {size}
      </label>
      <Select.Root defaultValue="banana">
        <Select.Trigger ref={ref} id={`sel-density-${density}-${size}`} size={size}>
          <Select.Value placeholder="Pick a fruit" />
          <Select.Icon />
        </Select.Trigger>
        <FruitList />
      </Select.Root>
      <Readout>
        <span data-testid={`select-height-${density}-${size}`}>{measured}</span>
      </Readout>
    </div>
  );
}

export function SelectUsageExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="sel-usage">
          Fruit
        </label>
        <Select.Root name="fruit" defaultValue="apple">
          <Select.Trigger id="sel-usage">
            <Select.Value placeholder="Pick a fruit" />
            <Select.Icon />
          </Select.Trigger>
          <Select.Content>
            <Select.Viewport aria-label="Fruit">
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
              <Select.Item value="banana">
                <Select.ItemText>Banana</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
              <Select.Item value="cherry">
                <Select.ItemText>Cherry</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
      </div>
    </Example>
  );
}

export function SelectSizesExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {SIZES.map((size) => (
          <div key={size} className={styles.cell}>
            <label className={styles.label} htmlFor={`sel-size-${size}`}>
              {size === 'md' ? 'md (default)' : size}
            </label>
            <Select.Root defaultValue="banana">
              <Select.Trigger id={`sel-size-${size}`} size={size}>
                <Select.Value placeholder="Pick a fruit" />
                <Select.Icon />
              </Select.Trigger>
              <FruitList />
            </Select.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SelectVariantsExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {VARIANTS.map((variant) => (
          <div key={variant} className={styles.cell}>
            <label className={styles.label} htmlFor={`sel-variant-${variant}`}>
              {variant === 'outline' ? 'outline (default)' : variant}
            </label>
            <Select.Root defaultValue="banana">
              <Select.Trigger id={`sel-variant-${variant}`} variant={variant}>
                <Select.Value placeholder="Pick a fruit" />
                <Select.Icon />
              </Select.Trigger>
              <FruitList />
            </Select.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SelectColorsExample() {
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
                <Select.Root key={variant} defaultValue="banana">
                  <Select.Trigger
                    aria-label={`${variant} ${colorScheme}`}
                    variant={variant}
                    colorScheme={colorScheme}
                  >
                    <Select.Value />
                    <Select.Icon />
                  </Select.Trigger>
                  <FruitList label={`${variant} ${colorScheme}`} />
                </Select.Root>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function SelectRadiusExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {RADII.map((radius) => (
          <div key={radius} className={styles.cell}>
            <label className={styles.label} htmlFor={`sel-radius-${radius}`}>
              {radius === 'md' ? 'md (default)' : radius}
            </label>
            <Select.Root defaultValue="banana">
              <Select.Trigger id={`sel-radius-${radius}`} radius={radius}>
                <Select.Value />
                <Select.Icon />
              </Select.Trigger>
              <FruitList />
            </Select.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SelectPlaceholderExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-placeholder-none">
            No placeholder
          </label>
          <Select.Root>
            <Select.Trigger id="sel-placeholder-none">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-placeholder-on">
            placeholder
          </label>
          <div>
            <Select.Root>
              <Select.Trigger id="sel-placeholder-on">
                <Select.Value placeholder="Pick a fruit" />
                <Select.Icon />
              </Select.Trigger>
              <FruitList />
            </Select.Root>
          </div>
          <InnerAttributes selector="button" names={['data-placeholder']} />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-placeholder-default">
            placeholder and defaultValue
          </label>
          <Select.Root defaultValue="cherry">
            <Select.Trigger id="sel-placeholder-default">
              <Select.Value placeholder="Pick a fruit" />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-placeholder-children">
            Value children (shown in the server HTML)
          </label>
          <Select.Root defaultValue="cherry">
            <Select.Trigger id="sel-placeholder-children">
              <Select.Value>Cherry</Select.Value>
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
        </div>
      </div>
    </Example>
  );
}

export function SelectGroupsExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-groups">
            Groups, a label each and a separator
          </label>
          <Select.Root>
            <Select.Trigger id="sel-groups">
              <Select.Value placeholder="Choose a city" />
              <Select.Icon />
            </Select.Trigger>
            <Select.Content>
              <Select.Viewport aria-label="City">
                <Select.Group>
                  <Select.Label>Germany</Select.Label>
                  <Select.Item value="ber">
                    <Select.ItemText>Berlin</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                  <Select.Item value="muc">
                    <Select.ItemText>Munich</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                </Select.Group>
                <Select.Separator />
                <Select.Group>
                  <Select.Label>France</Select.Label>
                  <Select.Item value="par">
                    <Select.ItemText>Paris</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                  <Select.Item value="lyo">
                    <Select.ItemText>Lyon</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                </Select.Group>
              </Select.Viewport>
            </Select.Content>
          </Select.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-disabled-items">
            Disabled item and disabled group
          </label>
          <Select.Root defaultValue="par">
            <Select.Trigger id="sel-disabled-items">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <Select.Content>
              <Select.Viewport aria-label="City">
                <Select.Item value="ber" disabled>
                  <Select.ItemText>Berlin (sold out)</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
                <Select.Item value="par">
                  <Select.ItemText>Paris</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
                <Select.Group disabled>
                  <Select.Label>Closed</Select.Label>
                  <Select.Item value="rom">
                    <Select.ItemText>Rome</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                </Select.Group>
              </Select.Viewport>
            </Select.Content>
          </Select.Root>
        </div>
      </div>
    </Example>
  );
}

export function SelectCustomItemsExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="sel-custom">
          Plan
        </label>
        <Select.Root defaultValue="team">
          <Select.Trigger id="sel-custom">
            <Select.Value placeholder="Choose a plan" />
            <Select.Icon />
          </Select.Trigger>
          <Select.Content matchTriggerWidth>
            <Select.Viewport aria-label="Plan">
              <Select.Item value="free" textValue="Free">
                <Select.ItemText>Free</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
              <Select.Item value="team" textValue="Team">
                <Select.ItemText>Team</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
              <Select.Item value="enterprise" textValue="Enterprise">
                <Select.ItemText>
                  Enterprise <small>(contact sales)</small>
                </Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
      </div>
    </Example>
  );
}

export function SelectDisabledExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {VARIANTS.map((variant) => (
          <div key={variant} className={styles.cell}>
            <label className={styles.label} htmlFor={`sel-disabled-${variant}`}>
              disabled, {variant}
            </label>
            <Select.Root disabled defaultValue="banana">
              <Select.Trigger id={`sel-disabled-${variant}`} variant={variant}>
                <Select.Value />
                <Select.Icon />
              </Select.Trigger>
              <FruitList />
            </Select.Root>
          </div>
        ))}
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-disabled-placeholder">
            disabled, placeholder shown
          </label>
          <Select.Root disabled>
            <Select.Trigger id="sel-disabled-placeholder">
              <Select.Value placeholder="Pick a fruit" />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
        </div>
      </div>
    </Example>
  );
}

export function SelectInvalidRequiredExample() {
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
          <label className={styles.label} htmlFor="sel-invalid">
            invalid
          </label>
          <Select.Root invalid defaultValue="banana">
            <Select.Trigger id="sel-invalid">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
        </div>
        <form className={styles.cell} onSubmit={(event) => event.preventDefault()}>
          <label className={styles.label} htmlFor="sel-required">
            required (submit with nothing chosen)
          </label>
          <div>
            <Select.Root required name="fruit">
              <Select.Trigger id="sel-required">
                <Select.Value placeholder="Pick a fruit" />
                <Select.Icon />
              </Select.Trigger>
              <FruitList />
            </Select.Root>
          </div>
          <InnerAttributes selector="button" names={['data-required', 'aria-invalid']} />
          <Button type="submit" size="sm" variant="outline" colorScheme="neutral">
            Submit
          </Button>
        </form>
        <Field.Root required>
          <Field.Label>Required in a Field</Field.Label>
          <Select.Root>
            <Select.Trigger>
              <Select.Value placeholder="Pick a fruit" />
              <Select.Icon />
            </Select.Trigger>
            <FruitList label={false} />
          </Select.Root>
          <Field.Description>Open it and leave without a choice.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root validate={validate}>
          <Field.Label>Validating (change it, then leave)</Field.Label>
          <Select.Root defaultValue="banana">
            <Select.Trigger>
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList label={false} />
          </Select.Root>
        </Field.Root>
      </div>
    </Example>
  );
}

export function SelectReadOnlyExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-readonly">
            Read-only (try to open it)
          </label>
          <div>
            <Select.Root readOnly name="fruit" defaultValue="banana">
              <Select.Trigger id="sel-readonly">
                <Select.Value />
                <Select.Icon />
              </Select.Trigger>
              <FruitList />
            </Select.Root>
          </div>
          <InnerAttributes selector="button" names={['aria-readonly', 'data-readonly', 'aria-expanded']} />
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-writable">
            Writable, for comparison
          </label>
          <Select.Root name="plan" defaultValue="team">
            <Select.Trigger id="sel-writable">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <Select.Content>
              <Select.Viewport aria-label="Plan">
                <Select.Item value="free">
                  <Select.ItemText>Free</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
                <Select.Item value="team">
                  <Select.ItemText>Team</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Root>
        </div>
        <FormDataReadout names={['fruit', 'plan']} />
      </form>
    </Example>
  );
}

export function SelectControlledUncontrolledExample() {
  const [value, setValue] = useState('banana');
  const [open, setOpen] = useState(false);
  return (
    <Example>
      <div className={toggleStyles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-controlled">
            Controlled (value and open)
          </label>
          <Select.Root
            value={value}
            onValueChange={(next) => setValue(next)}
            open={open}
            onOpenChange={setOpen}
          >
            <Select.Trigger id="sel-controlled">
              <Select.Value placeholder="Pick a fruit" />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
          <p className={toggleStyles.readout}>
            State: <code>{JSON.stringify(value)}</code>, open: <code>{String(open)}</code>
          </p>
          <div className={toggleStyles.row}>
            <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setValue('date')}>
              Select Date from outside
            </Button>
            <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setValue('')}>
              Clear
            </Button>
          </div>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-uncontrolled">
            Uncontrolled (defaultValue)
          </label>
          <Select.Root defaultValue="banana">
            <Select.Trigger id="sel-uncontrolled">
              <Select.Value placeholder="Pick a fruit" />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
          <p className={toggleStyles.readout}>The select holds the value.</p>
        </div>
      </div>
    </Example>
  );
}

export function SelectInsideFieldExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <Field.Root validate={(value) => (value === '' ? 'Choose a fruit to continue.' : null)}>
          <Field.Label>Fruit</Field.Label>
          <Select.Root>
            <Select.Trigger>
              <Select.Value placeholder="Pick a fruit" />
              <Select.Icon />
            </Select.Trigger>
            <FruitList label={false} />
          </Select.Root>
          <Field.Description>Validated when you leave the field.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Plan</Field.Label>
          <Select.Root defaultValue="banana">
            <Select.Trigger>
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList label={false} />
          </Select.Root>
          <Field.Error>The free plan cannot invite members.</Field.Error>
        </Field.Root>
        <Field.Root disabled>
          <Field.Label>Region (set by your admin)</Field.Label>
          <Select.Root defaultValue="apple">
            <Select.Trigger>
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList label={false} />
          </Select.Root>
        </Field.Root>
        <Field.Root readOnly>
          <Field.Label>Currency (read-only)</Field.Label>
          <Select.Root defaultValue="cherry">
            <Select.Trigger>
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList label={false} />
          </Select.Root>
        </Field.Root>
      </div>
    </Example>
  );
}

export function SelectFormExample() {
  return (
    <Example>
      <form className={styles.stack} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-form-fruit">
            Fruit (default: Banana)
          </label>
          <Select.Root name="fruit" defaultValue="banana">
            <Select.Trigger id="sel-form-fruit">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-form-city">
            City (default: the placeholder, required)
          </label>
          <Select.Root name="city" required>
            <Select.Trigger id="sel-form-city">
              <Select.Value placeholder="Pick a city" />
              <Select.Icon />
            </Select.Trigger>
            <CityList maxHeight={160} />
          </Select.Root>
        </div>
        <FormDataReadout names={['fruit', 'city']} />
        <div className={toggleStyles.row}>
          <Button type="submit">Submit</Button>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function SelectLongListExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-long-default">
            Default: 8.5 rows, then it scrolls
          </label>
          <Select.Root defaultValue="seoul">
            <Select.Trigger id="sel-long-default">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <CityList />
          </Select.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-long-number">
            maxHeight 120 (a number is px)
          </label>
          <Select.Root defaultValue="seoul">
            <Select.Trigger id="sel-long-number">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <CityList maxHeight={120} />
          </Select.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-long-string">
            maxHeight &quot;12rem&quot; (a CSS length)
          </label>
          <Select.Root defaultValue="seoul">
            <Select.Trigger id="sel-long-string">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <CityList maxHeight="12rem" />
          </Select.Root>
        </div>
      </div>
    </Example>
  );
}

export function SelectContentWidthExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {([false, true] as const).map((matchTriggerWidth) => (
          <div key={String(matchTriggerWidth)} className={styles.cell}>
            <label className={styles.label} htmlFor={`sel-width-${matchTriggerWidth}`}>
              {matchTriggerWidth ? 'matchTriggerWidth' : 'default (at least as wide)'}
            </label>
            <Select.Root defaultValue="a">
              <Select.Trigger id={`sel-width-${matchTriggerWidth}`} className={styles.selectWidthTrigger}>
                <Select.Value />
                <Select.Icon />
              </Select.Trigger>
              <Select.Content matchTriggerWidth={matchTriggerWidth}>
                <Select.Viewport aria-label="Option">
                  <Select.Item value="a">
                    <Select.ItemText>Short</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                  <Select.Item value="b">
                    <Select.ItemText>An option with a much longer label</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SelectPlacementExample() {
  return (
    <Example>
      <div className={styles.matrixScroll} role="group" aria-label="Placement, scrollable" tabIndex={0}>
        <div className={styles.placement}>
          <span />
          <p className={styles.matrixHead}>align start</p>
          <p className={styles.matrixHead}>align center</p>
          <p className={styles.matrixHead}>align end</p>
          {(['bottom', 'top'] as const).map((side) => (
            <Fragment key={side}>
              <p className={styles.matrixRow}>side {side}</p>
              {(['start', 'center', 'end'] as const).map((align) => (
                <Select.Root key={align} defaultValue="a">
                  <Select.Trigger aria-label={`${side} ${align}`} className={styles.selectMatrixTrigger}>
                    <Select.Value />
                    <Select.Icon />
                  </Select.Trigger>
                  <Select.Content side={side} align={align} sideOffset={8}>
                    <Select.Viewport aria-label={`${side} ${align}`}>
                      <Select.Item value="a">
                        <Select.ItemText>Short</Select.ItemText>
                        <Select.ItemIndicator />
                      </Select.Item>
                      <Select.Item value="b">
                        <Select.ItemText>A longer option label</Select.ItemText>
                        <Select.ItemIndicator />
                      </Select.Item>
                    </Select.Viewport>
                  </Select.Content>
                </Select.Root>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function SelectLoadedLaterExample() {
  const [cities, setCities] = useState<string[]>(['Berlin', 'Paris']);
  const [loading, setLoading] = useState(false);
  const load = () => {
    setLoading(true);
    // A deterministic stand-in for a request.
    setTimeout(() => {
      setCities(['Berlin', 'Lisbon', 'Madrid', 'Paris', 'Rome', 'Vienna']);
      setLoading(false);
    }, 800);
  };
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="sel-later">
          City
        </label>
        <Select.Root defaultValue="paris">
          <Select.Trigger id="sel-later">
            <Select.Value placeholder="Pick a city" />
            <Select.Icon />
          </Select.Trigger>
          <Select.Content>
            <Select.Viewport aria-label="City">
              {cities.map((city) => (
                <Select.Item key={city} value={city.toLowerCase()}>
                  <Select.ItemText>{city}</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
        <p className={toggleStyles.readout}>
          Items in the list: <code>{cities.length}</code>
        </p>
        <div className={toggleStyles.row}>
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            disabled={loading || cities.length > 2}
            onClick={load}
          >
            {loading ? 'Loading' : 'Load more cities'}
          </Button>
        </div>
      </div>
    </Example>
  );
}

export function SelectDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={toggleStyles.densityRow}>
        {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
          <ThemeProvider key={density} theme={theme} density={density} className={toggleStyles.surface}>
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

export function SelectRightToLeftExample() {
  const words = {
    ltr: { country: 'Country', a: 'Germany', b: 'France', pick: 'Choose a city' },
    rtl: { country: 'البلد', a: 'ألمانيا', b: 'فرنسا', pick: 'اختر مدينة' },
  } as const;
  return (
    <Example>
      <div className={toggleStyles.grid}>
        {(['ltr', 'rtl'] as const).map((dir) => (
          <div key={dir} dir={dir} className={toggleStyles.rtlPane}>
            <p className={toggleStyles.caption}>dir=&quot;{dir}&quot;</p>
            <label className={styles.label} htmlFor={`sel-dir-${dir}`}>
              {words[dir].country}
            </label>
            <Select.Root defaultValue="fr">
              <Select.Trigger id={`sel-dir-${dir}`}>
                <Select.Value />
                <Select.Icon />
              </Select.Trigger>
              <Select.Content>
                <Select.Viewport aria-label={words[dir].country}>
                  <Select.Item value="de">
                    <Select.ItemText>{words[dir].a}</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                  <Select.Item value="fr">
                    <Select.ItemText>{words[dir].b}</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Root>
            <Select.Root>
              <Select.Trigger aria-label={words[dir].pick}>
                <Select.Value placeholder={words[dir].pick} />
                <Select.Icon />
              </Select.Trigger>
              <Select.Content>
                <Select.Viewport aria-label={words[dir].pick}>
                  <Select.Item value="par">
                    <Select.ItemText>{dir === 'rtl' ? 'باريس' : 'Paris'}</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function SelectAsChildExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="sel-as-child">
          A button you configure yourself
        </label>
        <Select.Root defaultValue="banana">
          <Select.Trigger asChild>
            <button id="sel-as-child" type="button" className={styles.mono}>
              <Select.Value />
              <Select.Icon />
            </button>
          </Select.Trigger>
          <FruitList />
        </Select.Root>
      </div>
    </Example>
  );
}

export function SelectCompositionExample() {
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
          <Select.Root name="country" autoComplete="country-name">
            <Select.Trigger>
              <Select.Value placeholder="Choose a country" />
              <Select.Icon />
            </Select.Trigger>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="de">
                  <Select.ItemText>Germany</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
                <Select.Item value="fr">
                  <Select.ItemText>France</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
                <Select.Item value="in">
                  <Select.ItemText>India</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Root>
          <Field.Description>Required: the empty value blocks the submit.</Field.Description>
          <Field.Error />
        </Field.Root>
        <Field.Root>
          <Field.Label>Plan</Field.Label>
          <Select.Root name="plan" defaultValue="team">
            <Select.Trigger variant="subtle">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="free">
                  <Select.ItemText>Free</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
                <Select.Item value="team">
                  <Select.ItemText>Team</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
                <Select.Item value="enterprise">
                  <Select.ItemText>Enterprise</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Root>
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

export function SelectClassNameStylingExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <label className={styles.label} htmlFor="sel-class">
          Monospace
        </label>
        <Select.Root defaultValue="banana">
          <Select.Trigger id="sel-class" className={styles.mono}>
            <Select.Value />
            <Select.Icon />
          </Select.Trigger>
          <Select.Content className={styles.mono}>
            <Select.Viewport aria-label="Fruit">
              {FRUITS.map((fruit) => (
                <Select.Item key={fruit.value} value={fruit.value}>
                  <Select.ItemText>{fruit.label}</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
      </div>
    </Example>
  );
}

export function SelectStylingExample() {
  return (
    <Example>
      <div className={styles.gridWide}>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-style-border">
            Border color
          </label>
          <Select.Root defaultValue="banana">
            <Select.Trigger
              id="sel-style-border"
              style={{ '--panux-select-border-color': 'var(--panux-success-solid)' } as CSSProperties}
            >
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-style-height">
            Height and padding
          </label>
          <Select.Root defaultValue="banana">
            <Select.Trigger
              id="sel-style-height"
              style={
                {
                  '--panux-select-height': '3.5rem',
                  '--panux-select-padding-inline': 'var(--panux-space-5)',
                } as CSSProperties
              }
            >
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <FruitList />
          </Select.Root>
        </div>
        <div className={styles.cell}>
          <label className={styles.label} htmlFor="sel-style-list">
            The list: highlight and edge (set on Select.Content)
          </label>
          <Select.Root defaultValue="banana">
            <Select.Trigger id="sel-style-list">
              <Select.Value />
              <Select.Icon />
            </Select.Trigger>
            <Select.Content
              style={
                {
                  '--panux-select-item-highlight-bg': 'var(--panux-warning-bg)',
                  '--panux-select-content-border-color': 'var(--panux-warning-text)',
                } as CSSProperties
              }
            >
              <Select.Viewport aria-label="Fruit">
                {FRUITS.map((fruit) => (
                  <Select.Item key={fruit.value} value={fruit.value}>
                    <Select.ItemText>{fruit.label}</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Root>
        </div>
      </div>
    </Example>
  );
}
