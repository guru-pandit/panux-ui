'use client';

// Live demos for form.mdx. A client module: the demos hold state and handlers. The demo-source
// generator globs `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the Form API lives in FormDemoHelpers.tsx and is not
// shown in a Code tab: `FormAttributes` (the lifecycle attributes of the real <form>),
// `FocusReadout` (the real focused element), `Announced` (what the real polite announcer holds)
// and the layout classes in FormDemos.module.css. Every prop, schema and handler a reader would
// copy is in the demo's own source. The stand-ins for a server answer after a fixed delay, so the
// page behaves the same every time.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Fieldset } from '@panux-ui/react/fieldset';
import { Form, type FormRootProps } from '@panux-ui/react/form';
import { Group } from '@panux-ui/react/group';
import { Input } from '@panux-ui/react/input';
import { Textarea } from '@panux-ui/react/textarea';
import { schemaFormValidator } from '@panux-ui/react/validation';
import { Fragment, useActionState, useState, type CSSProperties } from 'react';
import { z } from 'zod';
import { Example } from './Example';
import { Announced, FocusReadout, FormAttributes } from './FormDemoHelpers';
import styles from './FormDemos.module.css';

type FormState = NonNullable<FormRootProps['state']>;

export function FormUsageExample() {
  const save = () => new Promise<void>((resolve) => setTimeout(resolve, 900));
  return (
    <Example>
      <Form.Root
        className={styles.stack}
        onAction={save}
        pendingLabel="Creating the account"
        successLabel="Account created"
        errorLabel="The account was not created"
        invalidLabel="The form has errors"
      >
        <Field.Root required>
          <Field.Label>Name</Field.Label>
          <Input name="name" autoComplete="name" />
          <Field.Error />
        </Field.Root>
        <Field.Root required>
          <Field.Label>Email</Field.Label>
          <Input name="email" type="text" inputMode="email" autoComplete="email" />
          <Field.Error />
        </Field.Root>
        <div className={styles.actions}>
          <Form.Submit>Create account</Form.Submit>
        </div>
        <FormAttributes />
      </Form.Root>
    </Example>
  );
}

export function FormLifecycleExample() {
  const states = ['idle', 'pending', 'success', 'error'] as const;
  return (
    <Example>
      <div className={styles.grid}>
        {states.map((state) => (
          <Form.Root
            key={state}
            className={styles.cell}
            state={state}
            onAction={() => undefined}
            pendingLabel="Saving"
            successLabel="Saved"
            errorLabel="Not saved"
          >
            <p className={styles.caption}>
              <code>state=&quot;{state}&quot;</code>
            </p>
            <div className={styles.actions}>
              <Form.Submit>Save</Form.Submit>
            </div>
            <FormAttributes />
          </Form.Root>
        ))}
      </div>
    </Example>
  );
}

export function FormAsyncActionExample() {
  const save = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));
  const send = () =>
    new Promise<void>((_, reject) => setTimeout(() => reject(new Error('Network error')), 1200));
  return (
    <Example>
      <div className={styles.cell}>
        <div className={styles.grid}>
          <Form.Root
            className={styles.cell}
            onAction={save}
            pendingLabel="Saving draft"
            successLabel="Draft saved"
            errorLabel="Save failed"
          >
            <p className={styles.caption}>Resolves after 1.2 seconds.</p>
            <div className={styles.actions}>
              <Form.Submit>Save draft</Form.Submit>
            </div>
            <FormAttributes />
          </Form.Root>
          <Form.Root
            className={styles.cell}
            onAction={send}
            resetAfter={3000}
            pendingLabel="Sending"
            successLabel="Sent"
            errorLabel="Send failed"
          >
            <p className={styles.caption}>
              Rejects after 1.2 seconds; <code>resetAfter</code> holds the error for 3 seconds.
            </p>
            <div className={styles.actions}>
              <Form.Submit variant="outline" colorScheme="danger">
                Send report
              </Form.Submit>
            </div>
            <FormAttributes />
          </Form.Root>
        </div>
        <Announced />
      </div>
    </Example>
  );
}

export function FormValidationExample() {
  const [calls, setCalls] = useState(0);
  return (
    <Example>
      <Form.Root
        className={styles.stack}
        onAction={() => setCalls((previous) => previous + 1)}
        invalidLabel="The form has errors"
      >
        <Field.Root required>
          <Field.Label>Name</Field.Label>
          <Input name="name" />
          <Field.Error />
        </Field.Root>
        <Field.Root
          validate={(value) => (value.includes('@') ? null : 'Include an @ in the address.')}
        >
          <Field.Label>Email</Field.Label>
          <Input name="email" type="text" inputMode="email" defaultValue="ada.example.com" />
          <Field.Error />
        </Field.Root>
        <div className={styles.actions}>
          <Form.Submit>Join</Form.Submit>
        </div>
        <p className={styles.readout} aria-hidden="true">
          <code>onAction</code> has run <code>{calls}</code> times.
        </p>
        <FormAttributes />
        <FocusReadout />
        <Announced />
      </Form.Root>
    </Example>
  );
}

export function FormReturnedErrorsExample() {
  const register = async (formData: FormData) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    // A stand-in for the server: it answers with the messages by field name.
    if (formData.get('email') === 'ada@example.com') {
      return { email: 'That address is already registered.' };
    }
    return undefined;
  };
  return (
    <Example>
      <Form.Root
        className={styles.stack}
        onAction={register}
        successLabel="Registered"
        invalidLabel="The server rejected the form"
      >
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Input name="email" type="text" inputMode="email" defaultValue="ada@example.com" />
          <Field.Description>Registered already: ada@example.com.</Field.Description>
          <Field.Error />
        </Field.Root>
        <div className={styles.actions}>
          <Form.Submit>Register</Form.Submit>
        </div>
        <FormAttributes />
        <FocusReadout />
        <Announced />
      </Form.Root>
    </Example>
  );
}

export function FormErrorsPropExample() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (formData: FormData) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    // A stand-in for a server response, kept in state and handed to the `errors` prop.
    const next: Record<string, string> = {};
    if (formData.get('username') === 'ada') next.username = 'That username is taken.';
    if (String(formData.get('code')).length < 4) next.code = 'The invite code has 4 characters.';
    setErrors(next);
  };
  return (
    <Example>
      <Form.Root
        className={styles.stack}
        onAction={submit}
        errors={errors}
        invalidLabel="The server rejected the form"
      >
        <Field.Root>
          <Field.Label>Username</Field.Label>
          <Input name="username" defaultValue="ada" />
          <Field.Error />
        </Field.Root>
        <Field.Root>
          <Field.Label>Invite code</Field.Label>
          <Input name="code" defaultValue="PNX" />
          <Field.Error />
        </Field.Root>
        <div className={styles.actions}>
          <Form.Submit>Join</Form.Submit>
        </div>
        <p className={styles.readout} aria-hidden="true">
          errors: <code>{JSON.stringify(errors)}</code>
        </p>
        <FormAttributes />
        <FocusReadout />
      </Form.Root>
    </Example>
  );
}

export function FormSchemaExample() {
  const validate = schemaFormValidator(
    z
      .object({
        email: z.email('Enter an address like ada@example.com.'),
        password: z.string().min(8, 'Use at least 8 characters.'),
        confirm: z.string(),
      })
      .refine((value) => value.password === value.confirm, {
        message: 'The passwords differ.',
        path: ['confirm'],
      }),
  );
  const [created, setCreated] = useState(0);
  return (
    <Example>
      <Form.Root
        className={styles.stack}
        validate={validate}
        onAction={() => setCreated((previous) => previous + 1)}
        invalidLabel="The form has errors"
        successLabel="Account created"
      >
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Input name="email" type="text" inputMode="email" defaultValue="ada.example.com" />
          <Field.Error />
        </Field.Root>
        <Field.Root>
          <Field.Label>Password</Field.Label>
          <Input name="password" type="password" defaultValue="short" />
          <Field.Error />
        </Field.Root>
        <Field.Root>
          <Field.Label>Confirm password</Field.Label>
          <Input name="confirm" type="password" defaultValue="shorter" />
          <Field.Error />
        </Field.Root>
        <div className={styles.actions}>
          <Form.Submit>Create account</Form.Submit>
        </div>
        <p className={styles.readout} aria-hidden="true">
          Accounts created: <code>{created}</code>
        </p>
        <FocusReadout />
        <Announced />
      </Form.Root>
    </Example>
  );
}

export function FormControlledInvalidExample() {
  const [invalid, setInvalid] = useState(true);
  const [stuckRuns, setStuckRuns] = useState(0);
  const [clearedRuns, setClearedRuns] = useState(0);
  return (
    <Example>
      <div className={styles.grid}>
        <Form.Root
          className={styles.cell}
          onAction={() => setStuckRuns((previous) => previous + 1)}
          invalidLabel="The form has errors"
        >
          <p className={styles.caption}>
            <code>invalid</code> with no <code>onInvalidChange</code>
          </p>
          <Field.Root invalid>
            <Field.Label>Email</Field.Label>
            <Input name="email" defaultValue="ada@example.com" />
            <Field.Error>Enter an email address.</Field.Error>
          </Field.Root>
          <div className={styles.actions}>
            <Form.Submit>Send</Form.Submit>
          </div>
          <p className={styles.readout} aria-hidden="true">
            <code>onAction</code> has run <code>{stuckRuns}</code> times.
          </p>
          <FormAttributes />
        </Form.Root>
        <Form.Root
          className={styles.cell}
          onAction={() => setClearedRuns((previous) => previous + 1)}
          invalidLabel="The form has errors"
        >
          <p className={styles.caption}>
            <code>onInvalidChange</code> clears the prop
          </p>
          <Field.Root invalid={invalid} onInvalidChange={setInvalid}>
            <Field.Label>Email</Field.Label>
            <Input name="email" defaultValue="ada@example.com" />
            <Field.Error>Enter an email address.</Field.Error>
          </Field.Root>
          <div className={styles.actions}>
            <Form.Submit>Send</Form.Submit>
          </div>
          <p className={styles.readout} aria-hidden="true">
            <code>onAction</code> has run <code>{clearedRuns}</code> times.
          </p>
          <FormAttributes />
        </Form.Root>
      </div>
    </Example>
  );
}

export function FormSubmitSizesExample() {
  return (
    <Example>
      <Form.Root onAction={() => new Promise<void>((resolve) => setTimeout(resolve, 1200))}>
        <Group wrap>
          <Form.Submit size="sm">Small</Form.Submit>
          <Form.Submit size="md">Medium</Form.Submit>
          <Form.Submit size="lg">Large</Form.Submit>
        </Group>
      </Form.Root>
    </Example>
  );
}

export function FormSubmitVariantsExample() {
  return (
    <Example>
      <Form.Root onAction={() => new Promise<void>((resolve) => setTimeout(resolve, 1200))}>
        <Group wrap>
          <Form.Submit variant="solid">Solid</Form.Submit>
          <Form.Submit variant="subtle">Subtle</Form.Submit>
          <Form.Submit variant="outline">Outline</Form.Submit>
          <Form.Submit variant="ghost">Ghost</Form.Submit>
        </Group>
      </Form.Root>
    </Example>
  );
}

export function FormSubmitColorsExample() {
  const variants = ['solid', 'subtle', 'outline', 'ghost'] as const;
  const colorSchemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
  return (
    <Example>
      <Form.Root
        className={styles.colorForm}
        onAction={() => new Promise<void>((resolve) => setTimeout(resolve, 1200))}
      >
        <div
          className={styles.colorScroll}
          role="group"
          aria-label="Form.Submit colors, scrollable"
          tabIndex={0}
        >
          <div className={styles.colorGrid}>
            <span />
            {colorSchemes.map((colorScheme) => (
              <span key={colorScheme} className={styles.colorHead}>
                {colorScheme}
              </span>
            ))}
            {variants.map((variant) => (
              <Fragment key={variant}>
                <span className={styles.colorHead}>{variant}</span>
                {colorSchemes.map((colorScheme) => (
                  <Form.Submit
                    key={colorScheme}
                    size="sm"
                    variant={variant}
                    colorScheme={colorScheme}
                  >
                    Submit
                  </Form.Submit>
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      </Form.Root>
    </Example>
  );
}

export function FormSubmitRadiusExample() {
  return (
    <Example>
      <Form.Root onAction={() => new Promise<void>((resolve) => setTimeout(resolve, 1200))}>
        <Group wrap>
          <Form.Submit radius="none">none</Form.Submit>
          <Form.Submit radius="sm">sm</Form.Submit>
          <Form.Submit radius="md">md</Form.Submit>
          <Form.Submit radius="lg">lg</Form.Submit>
          <Form.Submit radius="full">full</Form.Submit>
        </Group>
      </Form.Root>
    </Example>
  );
}

export function FormSubmitDisabledExample() {
  return (
    <Example>
      <Form.Root
        onAction={() => new Promise<void>((resolve) => setTimeout(resolve, 1200))}
        successLabel="Saved"
      >
        <Group wrap>
          <Form.Submit>Save</Form.Submit>
          <Form.Submit disabled>Save (disabled)</Form.Submit>
        </Group>
      </Form.Root>
    </Example>
  );
}

export function FormAsChildExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Form.Root
          asChild
          onAction={() => new Promise<void>((resolve) => setTimeout(resolve, 1200))}
          pendingLabel="Sending"
          successLabel="Sent"
        >
          <form className={styles.card} aria-label="Contact us">
            <p className={styles.caption}>
              <code>Form.Root asChild</code> on a <code>&lt;form&gt;</code> that carries a class
            </p>
            <Field.Root>
              <Field.Label>Message</Field.Label>
              <Textarea name="message" rows={2} defaultValue="Hello" />
            </Field.Root>
            <div className={styles.actions}>
              <Form.Submit>Send</Form.Submit>
            </div>
            <FormAttributes />
          </form>
        </Form.Root>
        <Form.Root
          className={styles.cell}
          onAction={() => new Promise<void>((resolve) => setTimeout(resolve, 1200))}
          pendingLabel="Saving"
          successLabel="Saved"
        >
          <p className={styles.caption}>
            <code>Form.Submit asChild</code> on a <code>&lt;button&gt;</code>
          </p>
          <div className={styles.actions}>
            <Form.Submit asChild variant="outline">
              <button name="intent" value="save">
                Save
              </button>
            </Form.Submit>
          </div>
          <FormAttributes />
        </Form.Root>
      </div>
    </Example>
  );
}

export function FormControlledExample() {
  const states = ['idle', 'pending', 'success', 'error'] as const;
  const [shown, setShown] = useState<FormState>('idle');
  const [reported, setReported] = useState('nothing yet');
  const [lastUncontrolled, setLastUncontrolled] = useState('nothing yet');
  const send = () => new Promise<void>((resolve) => setTimeout(resolve, 900));
  return (
    <Example>
      <div className={styles.grid}>
        <Form.Root
          className={styles.cell}
          onAction={send}
          onStateChange={setLastUncontrolled}
          pendingLabel="Sending"
          successLabel="Sent"
        >
          <p className={styles.caption}>Uncontrolled: the Form keeps the state.</p>
          <div className={styles.actions}>
            <Form.Submit>Send</Form.Submit>
          </div>
          <p className={styles.readout} aria-hidden="true">
            Last state reported: <code>{lastUncontrolled}</code>
          </p>
          <FormAttributes />
        </Form.Root>
        <Form.Root
          className={styles.cell}
          state={shown}
          onStateChange={setReported}
          onAction={send}
        >
          <p className={styles.caption}>
            Controlled: <code>state</code> is what you set. Submitting reports through{' '}
            <code>onStateChange</code> and displays nothing new.
          </p>
          <Group wrap>
            {states.map((state) => (
              <Button
                key={state}
                type="button"
                size="sm"
                variant={shown === state ? 'solid' : 'outline'}
                colorScheme="neutral"
                aria-pressed={shown === state}
                onClick={() => setShown(state)}
              >
                {state}
              </Button>
            ))}
          </Group>
          <div className={styles.actions}>
            <Form.Submit>Send</Form.Submit>
          </div>
          <p className={styles.readout} aria-hidden="true">
            Last state reported: <code>{reported}</code>
          </p>
          <FormAttributes />
        </Form.Root>
      </div>
    </Example>
  );
}

export function FormActionArmExample() {
  // A function action, the shape of a Server Action: React runs it on submit, and `useActionState`
  // supplies the result and the pending flag that `state` shows.
  const [result, formAction, isPending] = useActionState(
    async (_previous: 'idle' | 'success' | 'error', formData: FormData) => {
      await new Promise((resolve) => setTimeout(resolve, 900));
      return String(formData.get('email')).endsWith('@example.com') ? 'success' : 'error';
    },
    'idle',
  );
  return (
    <Example>
      <Form.Root
        className={styles.stack}
        action={formAction}
        state={isPending ? 'pending' : result}
        pendingLabel="Subscribing"
        successLabel="Subscribed"
        errorLabel="Not subscribed: use an example.com address"
      >
        <Field.Root required>
          <Field.Label>Email</Field.Label>
          <Input name="email" type="text" inputMode="email" defaultValue="ada@example.org" />
          <Field.Description>Only example.com addresses are accepted here.</Field.Description>
          <Field.Error />
        </Field.Root>
        <div className={styles.actions}>
          <Form.Submit>Subscribe</Form.Submit>
        </div>
        <FormAttributes />
        <Announced />
      </Form.Root>
    </Example>
  );
}

export function FormCompositionExample() {
  const [saved, setSaved] = useState<string | null>(null);
  const save = async (formData: FormData) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    setSaved(`${String(formData.get('name'))} / ${String(formData.get('bio')).length} characters`);
  };
  return (
    <Example>
      <Form.Root
        className={styles.stack}
        onAction={save}
        pendingLabel="Saving the profile"
        successLabel="Profile saved"
        errorLabel="The profile was not saved"
        invalidLabel="The profile has errors"
      >
        <Fieldset.Root>
          <Fieldset.Legend>Profile</Fieldset.Legend>
          <Fieldset.Description>Shown on your public page.</Fieldset.Description>
          <Field.Root required>
            <Field.Label>Name</Field.Label>
            <Input name="name" autoComplete="name" />
            <Field.Error />
          </Field.Root>
          <Field.Root>
            <Field.Label>Bio</Field.Label>
            <Textarea name="bio" rows={3} />
          </Field.Root>
        </Fieldset.Root>
        <Group>
          <Form.Submit>Save</Form.Submit>
          <Button type="reset" variant="outline" colorScheme="neutral">
            Reset
          </Button>
        </Group>
        <p className={styles.readout} aria-hidden="true">
          {saved === null ? 'Nothing saved yet.' : `Saved: ${saved}`}
        </p>
      </Form.Root>
    </Example>
  );
}

export function FormClassNameStylingExample() {
  return (
    <Example>
      <Form.Root className={styles.card} onAction={() => undefined}>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Input name="email" type="text" inputMode="email" />
        </Field.Root>
        <div className={styles.actions}>
          <Form.Submit>Subscribe</Form.Submit>
        </div>
      </Form.Root>
    </Example>
  );
}

export function FormStylingExample() {
  const send = async (formData: FormData) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    if (formData.get('email') === 'fail@example.com') throw new Error('Rejected');
  };
  return (
    <Example>
      <div className={styles.grid}>
        <Form.Root
          className={styles.stateCard}
          onAction={send}
          pendingLabel="Sending"
          successLabel="Sent"
          errorLabel="Send failed"
          invalidLabel="Enter an email"
        >
          <p className={styles.caption}>
            The border follows <code>data-state</code>, <code>data-invalid</code> and{' '}
            <code>data-validating</code>. Send <code>fail@example.com</code> to see the error.
          </p>
          <Field.Root required>
            <Field.Label>Email</Field.Label>
            <Input name="email" type="text" inputMode="email" />
            <Field.Error />
          </Field.Root>
          <div className={styles.actions}>
            <Form.Submit>Send</Form.Submit>
          </div>
          <FormAttributes />
        </Form.Root>
        <Form.Root className={styles.cell} onAction={send}>
          <p className={styles.caption}>
            Per-instance Button variables on <code>Form.Submit</code>: it is a Button.
          </p>
          <div className={styles.actions}>
            <Form.Submit
              style={
                {
                  '--panux-button-radius': 'var(--panux-radius-full)',
                  '--panux-button-padding-inline': 'var(--panux-space-8)',
                } as CSSProperties
              }
            >
              Wider and rounder
            </Form.Submit>
          </div>
        </Form.Root>
      </div>
    </Example>
  );
}
