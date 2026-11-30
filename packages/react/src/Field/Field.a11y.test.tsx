import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Input } from '../Input/Input';
import { Field } from './Field';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs
 * under jest-axe: these assertions prove every placement and state renders with no
 * structural violation (names, roles, ARIA validity, label and description wiring).
 * The WCAG 2.2 AA contrast of the label (`fg.muted`), the description, the error
 * text (`danger.text`) and the disabled text is gated numerically on the real
 * resolved tokens in `packages/tokens/src/primitives/colors.forms.test.ts`, and the
 * overlaid label geometry is measured in real browsers (PROGRESS, "F1 Step 7 evidence").
 */
const PLACEMENTS = ['stacked', 'floating', 'inline', 'inside'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;
const STATES = ['empty', 'filled', 'invalid', 'disabled', 'required'] as const;
type State = (typeof STATES)[number];
type Placement = (typeof PLACEMENTS)[number];

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

function Example({ placement, state }: { placement: Placement; state: State }) {
  return (
    <Field.Root
      labelPlacement={placement}
      invalid={state === 'invalid'}
      disabled={state === 'disabled'}
      required={state === 'required'}
    >
      <Field.Label>Email</Field.Label>
      <Input
        type="email"
        placeholder="you@example.com"
        defaultValue={state === 'filled' ? 'ada@example.com' : undefined}
      />
      <Field.Description>We never share it</Field.Description>
      <Field.Error>Enter a valid email address</Field.Error>
    </Field.Root>
  );
}

describe('Field a11y', () => {
  it.each(
    THEMES.flatMap((theme) =>
      PLACEMENTS.flatMap((placement) => STATES.map((state) => [theme, placement, state] as const)),
    ),
  )(
    'has zero axe violations in the %s theme: labelPlacement="%s", %s (structural only)',
    async (theme, placement, state) => {
      const { container } = render(
        <Themed theme={theme}>
          <Example placement={placement} state={state} />
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations with a custom required indicator, a label asChild and an asChild description', async () => {
    const { container } = render(
      <Field.Root required>
        <Field.Label requiredIndicator="(required)">Name</Field.Label>
        <Input />
        <Field.Description asChild>
          <p>Help</p>
        </Field.Description>
      </Field.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with a label that is not a native label (aria-labelledby)', async () => {
    const { container } = render(
      <Field.Root>
        <Field.Label asChild>
          <span>Name</span>
        </Field.Label>
        <Input />
      </Field.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
