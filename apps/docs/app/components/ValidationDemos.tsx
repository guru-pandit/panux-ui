'use client';

// Live demos for the Validation guide (content/docs/get-started/validation.mdx)
// and the two Field sections that link to it. A client module: the demos hold
// state and handlers. The demo-source generator globs `app/components/*Demos.tsx`,
// so this file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the API: `useAttribute` (a readout of one
// attribute of a real element, so the page shows what the DOM says), the run
// counters, and the layout classes in ValidationDemos.module.css. Every prop,
// schema and handler a reader would copy is in the demo's own source. The async
// stand-ins answer after a fixed delay, so the page behaves the same every time.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Input } from '@panux-ui/react/input';
import { composeValidators, schemaValidator } from '@panux-ui/react/validation';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Example } from './Example';
import styles from './ValidationDemos.module.css';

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

export function ValidationSchemaExample() {
  const validate = schemaValidator(z.email('Enter an address like ada@example.com.'));
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root validate={validate}>
          <Field.Label>Email</Field.Label>
          <Input type="text" inputMode="email" placeholder="ada@example.com" />
          <Field.Description>Type an address without an @, then leave the field.</Field.Description>
          <Field.Error />
        </Field.Root>
      </div>
    </Example>
  );
}

export function ValidationNumbersExample() {
  const age = schemaValidator(
    z.number({ error: 'Enter a number.' }).int().min(18, 'You must be 18 or older.'),
    { toInput: Number },
  );
  const coerced = schemaValidator(z.coerce.number({ error: 'Enter a number.' }).int().nonnegative());
  const strict = schemaValidator(z.number({ error: 'Enter a number.' }).int().nonnegative(), {
    toInput: (value) => (value.trim() === '' ? Number.NaN : Number(value)),
  });
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.caption}>
            <code>z.number()</code> with <code>toInput: Number</code>
          </p>
          <Field.Root validate={age}>
            <Field.Label>Age</Field.Label>
            <Input type="text" inputMode="numeric" defaultValue="16" />
            <Field.Error />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>
            <code>z.coerce.number()</code>: clear the field and leave it. The empty string becomes 0,
            which is valid.
          </p>
          <Field.Root validate={coerced}>
            <Field.Label>Quantity</Field.Label>
            <Input type="text" inputMode="numeric" defaultValue="2" />
            <Field.Error />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>
            <code>toInput</code> maps the empty string to <code>NaN</code>: clear the field and leave
            it.
          </p>
          <Field.Root validate={strict}>
            <Field.Label>Quantity</Field.Label>
            <Input type="text" inputMode="numeric" defaultValue="2" />
            <Field.Error />
          </Field.Root>
        </div>
      </div>
    </Example>
  );
}

export function ValidationOptionalExample() {
  const message = 'Enter a valid address, or leave it empty.';
  const optional = schemaValidator(z.email(message).optional());
  const orEmpty = schemaValidator(z.email(message).or(z.literal('')));
  const emptyIsUndefined = schemaValidator(z.email(message).optional(), {
    toInput: (value) => (value === '' ? undefined : value),
  });
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.caption}>
            <code>.optional()</code> alone: the empty string is still a string, so it fails.
          </p>
          <Field.Root validate={optional}>
            <Field.Label>Email</Field.Label>
            <Input type="text" inputMode="email" />
            <Field.Error />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>
            A union with <code>z.literal(&apos;&apos;)</code>.
          </p>
          <Field.Root validate={orEmpty}>
            <Field.Label>Email</Field.Label>
            <Input type="text" inputMode="email" />
            <Field.Error />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>
            <code>toInput</code> turns the empty string into <code>undefined</code>.
          </p>
          <Field.Root validate={emptyIsUndefined}>
            <Field.Label>Email</Field.Label>
            <Input type="text" inputMode="email" />
            <Field.Error />
          </Field.Root>
        </div>
      </div>
    </Example>
  );
}

export function ValidationChoiceExample() {
  const plans = ['basic', 'pro'] as const;
  const message = 'Choose basic or pro.';
  const withToInput = schemaValidator(z.enum(plans, message), { toInput: (value) => value });
  const withPipe = schemaValidator(z.string().pipe(z.enum(plans, message)));
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.caption}>
            <code>z.enum()</code> with <code>toInput: (value) =&gt; value</code>
          </p>
          <Field.Root validate={withToInput}>
            <Field.Label>Plan</Field.Label>
            <Input type="text" defaultValue="team" />
            <Field.Error />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>
            <code>z.string().pipe(z.enum())</code>
          </p>
          <Field.Root validate={withPipe}>
            <Field.Label>Plan</Field.Label>
            <Input type="text" defaultValue="team" />
            <Field.Error />
          </Field.Root>
        </div>
      </div>
    </Example>
  );
}

export function ValidationAsyncExample() {
  const rootRef = useRef<HTMLDivElement>(null);
  const validating = useAttribute(rootRef, 'data-validating');
  const [runs, setRuns] = useState({ started: 0, settled: 0 });
  const taken = ['ada', 'grace', 'linus'];
  // A deterministic stand-in for a request: the refinement answers after 900 ms.
  // A Standard Schema has no signal, so a run that a newer run replaces still
  // settles: the Field discards its late result, it cannot cancel it.
  const schema = schemaValidator(
    z
      .string()
      .min(3, 'Use at least 3 characters.')
      .refine(async (name) => {
        await new Promise((resolve) => setTimeout(resolve, 900));
        return !taken.includes(name.trim().toLowerCase());
      }, 'That username is taken.'),
  );
  // Counts the runs for the readout only; it returns the adapter's own promise.
  const validate = (value: string, context: { signal: AbortSignal }) => {
    setRuns((previous) => ({ ...previous, started: previous.started + 1 }));
    return Promise.resolve(schema(value, context)).then((message) => {
      setRuns((previous) => ({ ...previous, settled: previous.settled + 1 }));
      return message;
    });
  };
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root ref={rootRef} validate={validate} validateOn="change">
          <Field.Label>Username</Field.Label>
          <Input />
          <Field.Description>Taken: ada, grace, linus. The check takes 0.9 seconds.</Field.Description>
          <Field.Error />
        </Field.Root>
        <p className={styles.readout} aria-live="off">
          Field <code>data-validating</code>: <code>{validating ? 'present' : 'absent'}</code>. Runs
          started {runs.started}, settled {runs.settled}.
        </p>
      </div>
    </Example>
  );
}

export function ValidationComposeExample() {
  const rootRef = useRef<HTMLDivElement>(null);
  const validating = useAttribute(rootRef, 'data-validating');
  const [trace, setTrace] = useState('none yet');
  const calls: string[] = [];
  const record = (name: string) => {
    calls.push(name);
    setTrace(calls.join(', '));
  };
  const format = schemaValidator(
    z
      .string()
      .min(3, 'Use at least 3 characters.')
      .regex(/^[a-z0-9]+$/, 'Use lowercase letters and digits only.'),
  );
  const validate = composeValidators(
    (value, context) => {
      calls.length = 0;
      record('format');
      return format(value, context);
    },
    (value) => {
      record('reserved');
      return ['admin', 'root'].includes(value) ? 'That name is reserved.' : null;
    },
    (value, { signal }) =>
      new Promise<string | null>((resolve) => {
        record('availability');
        const timer = setTimeout(() => {
          resolve(['ada', 'grace'].includes(value) ? 'That username is taken.' : null);
        }, 900);
        // The plain validator owns the timer, so it can cancel it on abort.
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
          <Field.Label>Username</Field.Label>
          <Input />
          <Field.Description>
            Try ab, Ada, admin and ada. Taken: ada, grace. Reserved: admin, root.
          </Field.Description>
          <Field.Error />
        </Field.Root>
        <p className={styles.readout} aria-live="off">
          Validators called on the last run: <code>{trace}</code>. Field <code>data-validating</code>:{' '}
          <code>{validating ? 'present' : 'absent'}</code>.
        </p>
      </div>
    </Example>
  );
}

export function ValidationMessagesExample() {
  const password = z
    .string()
    .min(8, 'Use at least 8 characters.')
    .regex(/\d/, 'Add a digit.');
  const firstIssue = schemaValidator(password);
  const allIssues = schemaValidator(password, {
    message: (issues) => issues.map((issue) => issue.message).join(' '),
  });
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <p className={styles.caption}>The first issue (default)</p>
          <Field.Root validate={firstIssue}>
            <Field.Label>Password</Field.Label>
            <Input type="text" defaultValue="ab" />
            <Field.Error />
          </Field.Root>
        </div>
        <div className={styles.cell}>
          <p className={styles.caption}>
            <code>message</code> joins every issue
          </p>
          <Field.Root validate={allIssues}>
            <Field.Label>Password</Field.Label>
            <Input type="text" defaultValue="ab" />
            <Field.Error />
          </Field.Root>
        </div>
      </div>
    </Example>
  );
}

export function ValidationNativeFirstExample() {
  const [calls, setCalls] = useState(0);
  const schema = schemaValidator(z.string().min(3, 'Use at least 3 characters.'));
  // A pass-through wrapper that only counts calls: it returns the adapter's own
  // result, so the validator stays synchronous.
  const validate = (value: string, context: { signal: AbortSignal }) => {
    setCalls((previous) => previous + 1);
    return schema(value, context);
  };
  return (
    <Example>
      <div className={styles.stack}>
        <Field.Root required validate={validate}>
          <Field.Label>Display name</Field.Label>
          <Input />
          <Field.Description>
            Leave it empty and tab away: the browser&apos;s message appears. Then type ab.
          </Field.Description>
          <Field.Error />
        </Field.Root>
        <p className={styles.readout} aria-live="off">
          The schema has been called <code>{calls}</code> times.
        </p>
      </div>
    </Example>
  );
}

interface SignUp {
  email: string;
  name: string;
}

export function ValidationReactHookFormExample() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUp>({ mode: 'onBlur' });
  const [submitted, setSubmitted] = useState<SignUp | null>(null);
  return (
    <Example>
      <form
        className={styles.stack}
        noValidate
        onSubmit={handleSubmit((values) => setSubmitted(values))}
      >
        <Field.Root invalid={Boolean(errors.email)}>
          <Field.Label>Email</Field.Label>
          <Input
            type="text"
            inputMode="email"
            {...register('email', {
              required: 'Enter your email.',
              pattern: { value: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, message: 'Enter an address like ada@example.com.' },
            })}
          />
          <Field.Error>{errors.email?.message}</Field.Error>
        </Field.Root>
        <Field.Root invalid={Boolean(errors.name)}>
          <Field.Label>Name</Field.Label>
          <Input
            {...register('name', {
              required: 'Enter your name.',
              minLength: { value: 2, message: 'Use at least 2 characters.' },
            })}
          />
          <Field.Error>{errors.name?.message}</Field.Error>
        </Field.Root>
        <div className={styles.actions}>
          <Button type="submit">Create account</Button>
        </div>
        <p className={styles.readout} aria-live="polite">
          {submitted === null
            ? 'Nothing submitted yet.'
            : `Submitted: ${submitted.name} / ${submitted.email}`}
        </p>
      </form>
    </Example>
  );
}
