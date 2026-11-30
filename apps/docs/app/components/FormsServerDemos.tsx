// Live demos for input.mdx, field.mdx, textarea.mdx and fieldset.mdx that render in a SERVER
// module (no "use client"): the G5 proof, inside a real Next build, that `Input`, `Textarea`
// and `Fieldset` can be imported into a Server Component and rendered there, including with
// `asChild` (which attaches the shared Slot) and with native constraints only (required,
// readOnly, name, type, maxLength, rows). `next build` therefore proves the import graph and the
// prerender; the pin test `serverDemos.test.ts` fails if a directive, a hook or
// a handler is added here, so the proof cannot be silenced by turning this file
// into a client module. Only `Example` (the preview chrome) is a client
// component, and only serialisable props cross to it. The demo-source generator
// globs `app/components/*Demos.tsx`, so this file needs no extra registration
// (see scripts/generate-demo-source.mjs).

import { Field } from '@panux-ui/react/field';
import { Fieldset } from '@panux-ui/react/fieldset';
import { Input } from '@panux-ui/react/input';
import { Stack } from '@panux-ui/react/stack';
import { Textarea } from '@panux-ui/react/textarea';
import { Example } from './Example';

export function InputServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Input
          aria-label="Email"
          type="email"
          name="email"
          placeholder="you@example.com"
          required
        />
        <Input
          aria-label="Plan"
          variant="subtle"
          name="plan"
          defaultValue="Team"
          readOnly
          maxLength={20}
        />
        <Input asChild aria-label="Search">
          <input type="search" placeholder="Search the docs" />
        </Input>
      </Stack>
    </Example>
  );
}

export function FieldServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Field.Root required>
          <Field.Label>Email</Field.Label>
          <Input type="email" name="email" />
          <Field.Description>We only use it to send the receipt.</Field.Description>
        </Field.Root>
        <Field.Root labelPlacement="floating">
          <Field.Label>Plan</Field.Label>
          <Input name="plan" defaultValue="Team" maxLength={20} />
        </Field.Root>
      </Stack>
    </Example>
  );
}

export function TextareaServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Textarea
          aria-label="Message"
          name="message"
          placeholder="Write a message"
          rows={3}
          required
        />
        <Textarea
          aria-label="Notes"
          variant="subtle"
          name="notes"
          defaultValue="Read-only notes"
          readOnly
          maxLength={200}
        />
        <Textarea asChild aria-label="Comment">
          <textarea rows={2} placeholder="Comment" />
        </Textarea>
        <Field.Root labelPlacement="floating">
          <Field.Label>Bio</Field.Label>
          <Textarea name="bio" rows={3} defaultValue="Wrote the first program." />
        </Field.Root>
      </Stack>
    </Example>
  );
}

export function FieldsetServerRenderedExample() {
  return (
    <Example>
      <Fieldset.Root>
        <Fieldset.Legend>Profile</Fieldset.Legend>
        <Fieldset.Description>Shown on your public page.</Fieldset.Description>
        <Field.Root>
          <Field.Label>Name</Field.Label>
          <Input name="name" defaultValue="Ada Lovelace" />
        </Field.Root>
        <Field.Root>
          <Field.Label>Bio</Field.Label>
          <Textarea name="bio" rows={3} />
        </Field.Root>
      </Fieldset.Root>
    </Example>
  );
}
