'use client';

// Live demos for field.mdx. A client module: the demos hold state and handlers.
// The server-rendered counterpart (a Field rendered in a Server Component) is
// FormsServerDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`,
// so this file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the Field API: `useAttribute` (a readout of
// one attribute of a real element, so the page shows what the DOM says) and the
// layout classes in FieldDemos.module.css. Every prop, value and handler a reader
// would copy is in the demo's own source.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Fieldset } from '@panux-ui/react/fieldset';
import { Input } from '@panux-ui/react/input';
import { Textarea } from '@panux-ui/react/textarea';
import { composeValidators, schemaValidator } from '@panux-ui/react/validation';
import { useEffect, useId, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { z } from 'zod';
import { Example } from './Example';
import styles from './FieldDemos.module.css';

// Reads whether one attribute is present on a real element and re-reads it when
// it changes. Docs scaffolding: the page prints the DOM's own answer.
function useAttribute(ref: RefObject<HTMLElement | null>, name: string): boolean {
  const [present, setPresent] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const read = () => setPresent(element.hasAttribute(name));
    read();
    const observer = new MutationObserver(read);
    observer.observe(element, { attributes: true, attributeFilter: [name] });
    return () => observer.disconnect();
  }, [ref, name]);
  return present;
}

const placements = ['stacked', 'floating', 'inline', 'inside'] as const;
const sizes = ['sm', 'md', 'lg'] as const;

export function FieldUsageExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root validate={(value) => (value.includes('@') ? null : 'Include an @ in the address.')}>
          <Field.Label>Email</Field.Label>
          <Input type="text" placeholder="you@example.com" />
          <Field.Description>We only use it to send the receipt.</Field.Description>
          <Field.Error />
        </Field.Root>
      </div>
    </Example>
  );
}

export function FieldLabelPlacementExample() {
  return (
    <Example>
      <div className={styles.placements}>
        {placements.map((placement) => (
          <div key={placement} className={styles.block}>
            <p className={styles.blockTitle}>{placement}</p>
            <div className={placement === 'inline' ? styles.statesColumn : styles.states}>
              <div className={styles.cell}>
                <p className={styles.caption}>empty</p>
                <Field.Root labelPlacement={placement}>
                  <Field.Label>Email</Field.Label>
                  <Input type="email" />
                </Field.Root>
              </div>
              <div className={styles.cell}>
                <p className={styles.caption}>filled</p>
                <Field.Root labelPlacement={placement}>
                  <Field.Label>Name</Field.Label>
                  <Input defaultValue="Ada Lovelace" />
                </Field.Root>
              </div>
              <div className={styles.cell}>
                <p className={styles.caption}>invalid, with an error</p>
                <Field.Root labelPlacement={placement} invalid>
                  <Field.Label>Username</Field.Label>
                  <Input defaultValue="ada lovelace" />
                  <Field.Error>Use letters and digits only.</Field.Error>
                </Field.Root>
              </div>
              <div className={styles.cell}>
                <p className={styles.caption}>disabled</p>
                <Field.Root labelPlacement={placement} disabled>
                  <Field.Label>Plan</Field.Label>
                  <Input defaultValue="Team" />
                </Field.Root>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function FieldFloatingSizesExample() {
  return (
    <Example>
      <div className={styles.grid}>
        {sizes.map((size) => (
          <div key={size} className={styles.block}>
            <p className={styles.blockTitle}>{size}</p>
            <Field.Root labelPlacement="floating">
              <Field.Label>Email</Field.Label>
              <Input size={size} type="email" />
            </Field.Root>
            <Field.Root labelPlacement="floating">
              <Field.Label>Name</Field.Label>
              <Input size={size} defaultValue="Ada Lovelace" />
            </Field.Root>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function FieldInlineAlignmentExample() {
  return (
    <Example>
      <div
        className={styles.inlineStack}
        style={{ '--panux-field-label-inline-size': '9rem' } as CSSProperties}
      >
        <Field.Root labelPlacement="inline">
          <Field.Label>Name</Field.Label>
          <Input defaultValue="Ada Lovelace" />
        </Field.Root>
        <Field.Root labelPlacement="inline">
          <Field.Label>Email address</Field.Label>
          <Input type="email" defaultValue="ada@example.com" />
          <Field.Description>Used for the receipt only.</Field.Description>
        </Field.Root>
        <Field.Root labelPlacement="inline">
          <Field.Label>Phone</Field.Label>
          <Input type="tel" />
        </Field.Root>
      </div>
    </Example>
  );
}

export function FieldRequiredExample() {
  return (
    <Example>
      <div className={styles.placements}>
        {placements.map((placement) => (
          <div key={placement} className={styles.block}>
            <p className={styles.blockTitle}>{placement}</p>
            <div className={placement === 'inline' ? styles.statesColumn : styles.states}>
              <Field.Root labelPlacement={placement} required>
                <Field.Label>Email</Field.Label>
                <Input type="email" />
              </Field.Root>
              <Field.Root labelPlacement={placement}>
                <Field.Label>Nickname</Field.Label>
                <Input />
              </Field.Root>
            </div>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function FieldRequiredIndicatorExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.caption}>undefined (default, an asterisk)</p>
          <Field.Root required>
            <Field.Label>Email</Field.Label>
            <Input type="email" />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>null (no marker)</p>
          <Field.Root required>
            <Field.Label requiredIndicator={null}>Email</Field.Label>
            <Input type="email" />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>false (no marker)</p>
          <Field.Root required>
            <Field.Label requiredIndicator={false}>Email</Field.Label>
            <Input type="email" />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>a custom node</p>
          <Field.Root required>
            <Field.Label requiredIndicator={<span>(required)</span>}>Email</Field.Label>
            <Input type="email" />
          </Field.Root>
        </div>
      </div>
    </Example>
  );
}

export function FieldLongLabelsExample() {
  return (
    <Example>
      <div className={styles.placements}>
        {placements.map((placement) => (
          <div key={placement} className={styles.block}>
            <p className={styles.blockTitle}>{placement}</p>
            <div className={placement === 'inline' ? styles.statesColumn : styles.states}>
              <Field.Root labelPlacement={placement} required>
                <Field.Label>
                  Billing contact email address used for quarterly invoices, receipts and the annual
                  statement
                </Field.Label>
                <Input type="email" defaultValue="ada@example.com" />
              </Field.Root>
            </div>
          </div>
        ))}
      </div>
    </Example>
  );
}

export function FieldValidationTimingExample() {
  const [log, setLog] = useState<Record<string, string>>({});
  const validate = (value: string) => (value.includes('@') ? null : 'Include an @ in the address.');
  return (
    <Example>
      <div className={styles.grid}>
        {(['blur', 'change', 'submit'] as const).map((validateOn) => (
          <form
            key={validateOn}
            className={styles.form}
            onSubmit={(event) => {
              // A synchronous validator that finds the field invalid has already
              // cancelled the submission when this handler runs.
              const blocked = event.defaultPrevented;
              event.preventDefault();
              setLog((previous) => ({
                ...previous,
                [validateOn]: blocked ? 'Submission blocked.' : 'Submitted.',
              }));
            }}
          >
            <Field.Root validate={validate} validateOn={validateOn}>
              <Field.Label>Email</Field.Label>
              <Input type="text" name="email" defaultValue="ada" />
              <Field.Description>
                validateOn=&quot;{validateOn}&quot;: the validator needs an @.
              </Field.Description>
              <Field.Error />
            </Field.Root>
            <div className={styles.actions}>
              <Button type="submit" size="sm">
                Submit
              </Button>
            </div>
            <p className={styles.readout} aria-live="polite">
              {log[validateOn] ?? 'Not submitted.'}
            </p>
          </form>
        ))}
      </div>
    </Example>
  );
}

export function FieldAsyncValidationExample() {
  const rootRef = useRef<HTMLDivElement>(null);
  const validating = useAttribute(rootRef, 'data-validating');
  const [runs, setRuns] = useState({ started: 0, aborted: 0, finished: 0 });
  const taken = ['ada', 'grace', 'linus'];
  // A deterministic stand-in for a request: it answers after 1200 ms, and when a
  // newer run starts the signal aborts this one, which stops its timer.
  const validate = (value: string, { signal }: { signal: AbortSignal }) =>
    new Promise<string | null>((resolve) => {
      setRuns((previous) => ({ ...previous, started: previous.started + 1 }));
      const timer = setTimeout(() => {
        setRuns((previous) => ({ ...previous, finished: previous.finished + 1 }));
        resolve(taken.includes(value.trim().toLowerCase()) ? 'That username is taken.' : null);
      }, 1200);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        setRuns((previous) => ({ ...previous, aborted: previous.aborted + 1 }));
        resolve(null);
      });
    });
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root ref={rootRef} validate={validate} validateOn="change">
          <Field.Label>Username</Field.Label>
          <Input />
          <Field.Description>Taken: ada, grace, linus. The check takes 1.2 seconds.</Field.Description>
          <Field.Error />
        </Field.Root>
        <p className={styles.readout} aria-live="off">
          Field <code>data-validating</code>: <code>{validating ? 'present' : 'absent'}</code>. Runs
          started {runs.started}, aborted {runs.aborted}, finished {runs.finished}.
        </p>
      </div>
    </Example>
  );
}

export function FieldSchemaValidationExample() {
  const validate = schemaValidator(z.string().regex(/^\d{5}$/, 'Enter five digits.'));
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root validate={validate}>
          <Field.Label>Postal code</Field.Label>
          <Input inputMode="numeric" defaultValue="1234" />
          <Field.Description>Leave the field to validate it with the zod schema.</Field.Description>
          <Field.Error />
        </Field.Root>
      </div>
    </Example>
  );
}

export function FieldComposeValidatorsExample() {
  const rootRef = useRef<HTMLDivElement>(null);
  const validating = useAttribute(rootRef, 'data-validating');
  // The schema checks the format. The second validator is a plain function that
  // answers after 600 ms and clears its timer when the Field aborts the run, so
  // it only runs once the format is right.
  const validate = composeValidators(
    schemaValidator(z.string().regex(/^[A-Z0-9]{6}$/, 'Use six capital letters or digits.')),
    (value, { signal }) =>
      new Promise<string | null>((resolve) => {
        const timer = setTimeout(
          () => resolve(value === 'SPRING' ? 'That code has expired.' : null),
          600,
        );
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          resolve(null);
        });
      }),
  );
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root ref={rootRef} validate={validate}>
          <Field.Label>Coupon code</Field.Label>
          <Input defaultValue="SPRING" />
          <Field.Description>Leave the field to validate it. SPRING has expired.</Field.Description>
          <Field.Error />
        </Field.Root>
        <p className={styles.readout} aria-live="off">
          Field <code>data-validating</code>: <code>{validating ? 'present' : 'absent'}</code>.
        </p>
      </div>
    </Example>
  );
}

export function FieldMessagePrecedenceExample() {
  return (
    <Example>
      <form className={styles.form} noValidate onSubmit={(event) => event.preventDefault()}>
        <div className={styles.grid}>
          <div className={styles.cell}>
            <p className={styles.caption}>Error children win</p>
            <Field.Root validate={() => 'The validator says no.'} validateOn="submit">
              <Field.Label>Children</Field.Label>
              <Input defaultValue="x" />
              <Field.Error>The Error children text.</Field.Error>
            </Field.Root>
          </div>
          <div className={styles.cell}>
            <p className={styles.caption}>Then the validator message</p>
            <Field.Root validate={() => 'The validator says no.'} validateOn="submit">
              <Field.Label>Validator</Field.Label>
              <Input defaultValue="x" />
              <Field.Error />
            </Field.Root>
          </div>
          <div className={styles.cell}>
            <p className={styles.caption}>Then the browser&apos;s own message</p>
            <Field.Root required validate={() => 'The validator says no.'} validateOn="submit">
              <Field.Label>Native</Field.Label>
              <Input />
              <Field.Error />
            </Field.Root>
          </div>
        </div>
        <div className={styles.actions}>
          <Button type="submit" size="sm">
            Validate all three
          </Button>
        </div>
      </form>
    </Example>
  );
}

export function FieldControlledInvalidExample() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [reports, setReports] = useState<boolean[]>([]);
  return (
    <Example>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          // Stands in for a server that rejects the address.
          setServerError('That address is already registered.');
        }}
      >
        <Field.Root
          invalid={serverError !== null}
          onInvalidChange={(invalid) => setReports((previous) => [...previous, invalid])}
        >
          <Field.Label>Email</Field.Label>
          <Input
            type="email"
            name="email"
            defaultValue="ada@example.com"
            onValueChange={() => setServerError(null)}
          />
          <Field.Error>{serverError}</Field.Error>
        </Field.Root>
        <div className={styles.actions}>
          <Button type="submit" size="sm">
            Sign up
          </Button>
        </div>
        <p className={styles.readout}>
          Edit the address to clear the server error. <code>onInvalidChange</code> reports:{' '}
          {reports.length === 0 ? 'nothing yet' : reports.join(', ')}.
        </p>
      </form>
    </Example>
  );
}

export function FieldDisabledReadOnlyExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.block}>
          <p className={styles.blockTitle}>disabled</p>
          <Field.Root disabled>
            <Field.Label>Plan</Field.Label>
            <Input defaultValue="Team" />
            <Field.Description>Change it from billing.</Field.Description>
          </Field.Root>
          <Field.Root labelPlacement="floating" disabled>
            <Field.Label>Plan</Field.Label>
            <Input defaultValue="Team" />
          </Field.Root>
        </div>
        <div className={styles.block}>
          <p className={styles.blockTitle}>readOnly</p>
          <Field.Root readOnly>
            <Field.Label>Account id</Field.Label>
            <Input defaultValue="acct_2048" />
            <Field.Description>Selectable and submitted, not editable.</Field.Description>
          </Field.Root>
          <Field.Root labelPlacement="floating" readOnly>
            <Field.Label>Account id</Field.Label>
            <Input defaultValue="acct_2048" />
          </Field.Root>
        </div>
      </div>
    </Example>
  );
}

export function FieldWithInputExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Field.Root labelPlacement="floating">
          <Field.Label>Name</Field.Label>
          <Input autoComplete="name" />
        </Field.Root>
        <Field.Root labelPlacement="floating">
          <Field.Label>Email</Field.Label>
          <Input type="email" autoComplete="email" />
        </Field.Root>
        <Field.Root labelPlacement="floating">
          <Field.Label>Password</Field.Label>
          <Input type="password" autoComplete="new-password" />
        </Field.Root>
        <Field.Root labelPlacement="floating">
          <Field.Label>Seats</Field.Label>
          <Input type="number" min={1} max={50} />
        </Field.Root>
        <Field.Root labelPlacement="floating">
          <Field.Label>Start date</Field.Label>
          <Input type="date" />
        </Field.Root>
        <Field.Root labelPlacement="floating">
          <Field.Label>Search</Field.Label>
          <Input type="search" variant="subtle" radius="full" />
        </Field.Root>
      </div>
    </Example>
  );
}

export function FieldWithTextareaExample() {
  const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
  const longText =
    'Dear Ada,\nthe engine is ready for its first run.\nThe cards are punched,\nthe barrel is set,\nand the notes are checked twice.\nPlease confirm the date.\nYours,\nCharles';
  return (
    <Example>
      <div className={styles.placements}>
        <div className={styles.block}>
          <p className={styles.blockTitle}>floating and inside, long value (scroll it)</p>
          <div className={styles.states}>
            <div className={styles.cell}>
              <p className={styles.caption}>floating</p>
              <Field.Root labelPlacement="floating">
                <Field.Label>Message</Field.Label>
                <Textarea rows={3} defaultValue={longText} />
              </Field.Root>
            </div>
            <div className={styles.cell}>
              <p className={styles.caption}>inside</p>
              <Field.Root labelPlacement="inside">
                <Field.Label>Message</Field.Label>
                <Textarea rows={3} defaultValue={longText} />
              </Field.Root>
            </div>
            <div className={styles.cell}>
              <p className={styles.caption}>floating, subtle variant</p>
              <Field.Root labelPlacement="floating">
                <Field.Label>Message</Field.Label>
                <Textarea rows={3} variant="subtle" defaultValue={longText} />
              </Field.Root>
            </div>
          </div>
        </div>
        <div className={styles.block}>
          <p className={styles.blockTitle}>floating, every radius step</p>
          <div className={styles.radii}>
            {radii.map((radius) => (
              <Field.Root key={radius} labelPlacement="floating">
                <Field.Label>Radius {radius}</Field.Label>
                <Textarea radius={radius} rows={3} defaultValue={longText} />
              </Field.Root>
            ))}
          </div>
        </div>
        <div className={styles.block}>
          <p className={styles.blockTitle}>inside, every radius step</p>
          <div className={styles.radii}>
            {radii.map((radius) => (
              <Field.Root key={radius} labelPlacement="inside">
                <Field.Label>Radius {radius}</Field.Label>
                <Textarea radius={radius} rows={3} defaultValue={longText} />
              </Field.Root>
            ))}
          </div>
        </div>
      </div>
    </Example>
  );
}

export function FieldInsideFieldsetExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Fieldset.Root>
          <Fieldset.Legend>Enabled group</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada Lovelace" />
          </Field.Root>
          <Field.Root labelPlacement="floating">
            <Field.Label>Bio</Field.Label>
            <Textarea rows={2} defaultValue="Wrote the first program." />
          </Field.Root>
        </Fieldset.Root>
        <Fieldset.Root disabled>
          <Fieldset.Legend>Disabled group</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada Lovelace" />
          </Field.Root>
          <Field.Root labelPlacement="floating">
            <Field.Label>Bio</Field.Label>
            <Textarea rows={2} defaultValue="Wrote the first program." />
          </Field.Root>
        </Fieldset.Root>
        <Fieldset.Root>
          <Fieldset.Legend>Enabled group, one disabled Field</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada Lovelace" />
          </Field.Root>
          <Field.Root disabled>
            <Field.Label>Plan</Field.Label>
            <Input defaultValue="Team" />
          </Field.Root>
        </Fieldset.Root>
      </div>
    </Example>
  );
}

export function FieldAsChildExample() {
  const nameId = useId();
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.caption}>Label: the default, with the marker</p>
          <Field.Root required>
            <Field.Label>Display name</Field.Label>
            <Input />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>Label asChild a label: no marker</p>
          <Field.Root required>
            <Field.Label asChild>
              <label>Display name</label>
            </Field.Label>
            <Input />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>Not a label: you write aria-labelledby</p>
          <Field.Root>
            <span id={nameId} className={styles.ownLabel}>
              Display name
            </span>
            <Input aria-labelledby={nameId} />
          </Field.Root>
        </div>
      </div>
    </Example>
  );
}

export function FieldStylingExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Field.Root
          style={
            {
              '--panux-field-gap': 'var(--panux-space-3)',
              '--panux-field-label-color': 'var(--panux-fg-default)',
            } as CSSProperties
          }
        >
          <Field.Label>Roomy, darker label</Field.Label>
          <Input />
          <Field.Description>The gap and the label colour changed.</Field.Description>
        </Field.Root>
        <Field.Root
          invalid
          style={{ '--panux-field-error-color': 'var(--panux-danger-solid)' } as CSSProperties}
        >
          <Field.Label>Another error colour</Field.Label>
          <Input defaultValue="x" />
          <Field.Error>Only the message colour changed.</Field.Error>
        </Field.Root>
      </div>
    </Example>
  );
}

export function FieldClassNameStylingExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root className={styles.card}>
          <Field.Label>Invite code</Field.Label>
          <Input defaultValue="PNX-2048" />
        </Field.Root>
      </div>
    </Example>
  );
}

export function FieldCompositionExample() {
  const [submitted, setSubmitted] = useState<string | null>(null);
  return (
    <Example>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(`${String(data.get('name'))} / ${String(data.get('email'))}`);
        }}
      >
        <Field.Root labelPlacement="floating" required>
          <Field.Label>Name</Field.Label>
          <Input name="name" autoComplete="name" />
          <Field.Error />
        </Field.Root>
        <Field.Root
          labelPlacement="floating"
          required
          validate={(value) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? null : 'Enter an address like ada@example.com.')}
        >
          <Field.Label>Email</Field.Label>
          <Input type="text" name="email" autoComplete="email" inputMode="email" />
          <Field.Description>We send the receipt here.</Field.Description>
          <Field.Error />
        </Field.Root>
        <div className={styles.actions}>
          <Button type="submit">Create account</Button>
        </div>
        <p className={styles.readout} aria-live="polite">
          {submitted === null ? 'Nothing submitted yet.' : `Submitted: ${submitted}`}
        </p>
      </form>
    </Example>
  );
}
