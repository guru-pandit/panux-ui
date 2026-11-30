import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Textarea } from '../Textarea/Textarea';
import { Fieldset } from './Fieldset';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs
 * under jest-axe: these assertions prove every documented state renders with no
 * structural violation (group name, roles, ARIA validity, describedby wiring). The
 * WCAG 2.2 AA contrast of the legend (`fg.default`), the description and the muted
 * disabled legend (`fg.muted`) and the error (`danger.text`) is gated numerically on
 * the real resolved tokens in `packages/tokens/src/primitives/colors.forms.test.ts`
 * ("Fieldset text"), and the layout is measured in real browsers (PROGRESS, "F1 Step 9
 * evidence").
 */
const THEMES = ['light', 'dark', 'contrast'] as const;

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

const FIELDS = (
  <>
    <Field.Root>
      <Field.Label>Name</Field.Label>
      <Input />
    </Field.Root>
    <Field.Root>
      <Field.Label>Bio</Field.Label>
      <Textarea />
    </Field.Root>
  </>
);

const STATES = {
  default: (
    <Fieldset.Root>
      <Fieldset.Legend>Profile</Fieldset.Legend>
    </Fieldset.Root>
  ),
  description: (
    <Fieldset.Root>
      <Fieldset.Legend>Profile</Fieldset.Legend>
      <Fieldset.Description>Shown on your public page.</Fieldset.Description>
      {FIELDS}
    </Fieldset.Root>
  ),
  disabled: (
    <Fieldset.Root disabled>
      <Fieldset.Legend>Profile</Fieldset.Legend>
      <Fieldset.Description>Locked while saving.</Fieldset.Description>
      {FIELDS}
    </Fieldset.Root>
  ),
  'invalid with error': (
    <Fieldset.Root invalid>
      <Fieldset.Legend>Profile</Fieldset.Legend>
      <Fieldset.Description>Shown on your public page.</Fieldset.Description>
      {FIELDS}
      <Fieldset.Error>Fill in at least one field.</Fieldset.Error>
    </Fieldset.Root>
  ),
  'disabled and invalid': (
    <Fieldset.Root disabled invalid>
      <Fieldset.Legend>Profile</Fieldset.Legend>
      {FIELDS}
      <Fieldset.Error>Fill in at least one field.</Fieldset.Error>
    </Fieldset.Root>
  ),
  nested: (
    <Fieldset.Root>
      <Fieldset.Legend>Account</Fieldset.Legend>
      <Fieldset.Root disabled>
        <Fieldset.Legend>Address</Fieldset.Legend>
        {FIELDS}
      </Fieldset.Root>
    </Fieldset.Root>
  ),
  'control in the legend': (
    <Fieldset.Root disabled>
      <Fieldset.Legend>
        <Input aria-label="Group name" />
      </Fieldset.Legend>
      {FIELDS}
    </Fieldset.Root>
  ),
} satisfies Record<string, ReactNode>;

describe('Fieldset a11y', () => {
  it.each(
    THEMES.flatMap((theme) => Object.keys(STATES).map((state) => [theme, state] as const)),
  )('has zero axe violations in the %s theme: %s (structural only)', async (theme, state) => {
    const { container } = render(
      <Themed theme={theme}>{STATES[state as keyof typeof STATES]}</Themed>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with an asChild root (role group), an asChild legend and asChild description and error', async () => {
    const { container } = render(
      <Fieldset.Root asChild invalid>
        <section role="group">
          <Fieldset.Legend asChild>
            <h3>Profile</h3>
          </Fieldset.Legend>
          <Fieldset.Description asChild>
            <p>Shown on your public page.</p>
          </Fieldset.Description>
          {FIELDS}
          <Fieldset.Error asChild>
            <p>Fill in at least one field.</p>
          </Fieldset.Error>
        </section>
      </Fieldset.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
