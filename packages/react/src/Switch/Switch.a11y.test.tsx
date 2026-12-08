import { act, fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Field } from '../Field/Field';
import { Switch } from './Switch';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under
 * jest-axe: these assertions prove each state renders with no structural violation (names, roles,
 * ARIA validity, label and description wiring). The WCAG 2.2 AA contrast of the track edge and the
 * thumb in every scheme is gated numerically on the resolved tokens in
 * `packages/tokens/src/primitives/colors.forms.test.ts` (the "Toggles contrast" rows).
 */
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;
const LIFECYCLE = ['idle', 'pending', 'success', 'error'] as const;

function Toggle(props: Parameters<typeof Switch.Root>[0]) {
  return (
    <Switch.Root {...props}>
      <Switch.Input />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>Email alerts</Switch.Label>
    </Switch.Root>
  );
}

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

describe('Switch a11y', () => {
  const states: Array<[string, Parameters<typeof Switch.Root>[0]]> = [
    ['off', {}],
    ['on', { defaultChecked: true }],
    ['disabled', { disabled: true }],
    ['disabled and on', { disabled: true, defaultChecked: true }],
    ['read-only', { readOnly: true }],
    ['required', { required: true }],
    ['invalid', { invalid: true }],
    ['invalid and on', { invalid: true, defaultChecked: true }],
    ...LIFECYCLE.flatMap((state): Array<[string, Parameters<typeof Switch.Root>[0]]> => [
      [`lifecycle ${state}, off`, { state }],
      [`lifecycle ${state}, on`, { state, defaultChecked: true }],
    ]),
  ];

  it.each(states)('has zero axe violations: %s', async (_name, props) => {
    const { container } = render(<Toggle {...props} />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: named only by aria-label, with no visible label', async () => {
    const { container } = render(
      <Switch.Root>
        <Switch.Input aria-label="Dark mode" />
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations while an action is really pending, then after success and after an error', async () => {
    let settle!: (ok: boolean) => void;
    const action = () =>
      new Promise<void>((resolve, reject) => {
        settle = (ok) => (ok ? resolve() : reject(new Error('x')));
      });
    const { container } = render(
      <Toggle onAction={action} pendingLabel="Saving" successLabel="Saved" errorLabel="Failed" />,
    );
    await act(async () => void fireEvent.click(screen.getByRole('switch')));
    expect(container.querySelector('[data-state="pending"]')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    await act(async () => settle(true));
    expect(container.querySelector('[data-state="success"]')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    await act(async () => void fireEvent.click(screen.getByRole('switch')));
    await act(async () => settle(false));
    expect(container.querySelector('[data-state="error"]')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES.flatMap((t) => SIZES.map((s) => [t, s] as const)))(
    'has zero axe violations in %s theme with size="%s" (structural only)',
    async (theme, size) => {
      const { container } = render(
        <Themed theme={theme}>
          <Toggle size={size} defaultChecked />
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(RADII)('has zero axe violations with radius="%s"', async (radius) => {
    const { container } = render(<Toggle radius={radius} defaultChecked />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(SCHEMES)('has zero axe violations with colorScheme="%s", on and off', async (scheme) => {
    const { container } = render(
      <>
        <Toggle colorScheme={scheme} />
        <Toggle colorScheme={scheme} defaultChecked />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations inside a Field: label, description and the error message', async () => {
    const { container } = render(
      <Field.Root invalid>
        <Field.Label>Notifications</Field.Label>
        <Switch.Root>
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Root>
        <Field.Description>Sent weekly</Field.Description>
        <Field.Error>Required</Field.Error>
      </Field.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: a link inside the label', async () => {
    const { container } = render(
      <Switch.Root>
        <Switch.Input />
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Label>
          Share with the <a href="/team">team</a>
        </Switch.Label>
      </Switch.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
