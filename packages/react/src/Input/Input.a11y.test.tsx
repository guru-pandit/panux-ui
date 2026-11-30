import {
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetLegend,
  FieldsetRoot,
} from '@panux-ui/core/field';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Input } from './Input';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never
 * runs under jest-axe: these assertions prove each state renders with no
 * structural violation (names, roles, ARIA validity, label and description
 * wiring). The WCAG 2.2 AA contrast guarantee of the control edge, text,
 * placeholder, invalid and disabled states is gated separately and numerically
 * on the real resolved tokens in
 * `packages/tokens/src/primitives/colors.forms.test.ts` (light, dark and
 * contrast).
 */

const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

describe('Input a11y', () => {
  it('has zero axe violations: default, named by aria-label', async () => {
    const { container } = render(<Input aria-label="Email" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: named by a Field label, with a description', async () => {
    const { container } = render(
      <FieldRoot>
        <FieldLabel>Email</FieldLabel>
        <FieldDescription>We never share it</FieldDescription>
        <Input />
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES.flatMap((t) => VARIANTS.flatMap((v) => SIZES.map((s) => [t, v, s] as const))))(
    'has zero axe violations in %s theme with variant="%s" size="%s" (structural only)',
    async (theme, variant, size) => {
      const { container } = render(
        <Themed theme={theme}>
          <Input aria-label="Email" variant={variant} size={size} placeholder="you@example.com" />
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  // Every colorScheme x variant x state, in each theme. The scheme changes colour only, so a
  // structural violation would come from the markup (names, ARIA); the scheme contrast itself
  // is gated numerically in colors.forms.test.ts (3 modes x 5 schemes).
  it.each(
    THEMES.flatMap((t) => SCHEMES.flatMap((c) => VARIANTS.map((v) => [t, c, v] as const))),
  )(
    'has zero axe violations in %s theme with colorScheme="%s" variant="%s": rest, invalid, disabled, read-only',
    async (theme, colorScheme, variant) => {
      const { container } = render(
        <Themed theme={theme}>
          <Input aria-label="Rest" colorScheme={colorScheme} variant={variant} placeholder="Rest" />
          <Input aria-label="Invalid" colorScheme={colorScheme} variant={variant} invalid defaultValue="x" />
          <Input aria-label="Disabled" colorScheme={colorScheme} variant={variant} disabled />
          <Input aria-label="Read-only" colorScheme={colorScheme} variant={variant} readOnly defaultValue="x" />
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(SCHEMES)('has zero axe violations: colorScheme="%s" focused and inside a Field', async (colorScheme) => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldRoot>
        <FieldLabel>Email</FieldLabel>
        <Input colorScheme={colorScheme} />
      </FieldRoot>,
    );
    await user.tab();
    expect(document.activeElement).toBe(container.querySelector('input'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: focused', async () => {
    const user = userEvent.setup();
    const { container } = render(<Input aria-label="Email" />);
    await user.tab();
    expect(document.activeElement).toBe(container.querySelector('input'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: disabled', async () => {
    const { container } = render(<Input aria-label="Email" disabled />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: read-only', async () => {
    const { container } = render(<Input aria-label="Email" readOnly defaultValue="fixed" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: required', async () => {
    const { container } = render(
      <FieldRoot required>
        <FieldLabel>Email</FieldLabel>
        <Input />
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: invalid, with a Field.Error and a description', async () => {
    const { container } = render(
      <FieldRoot invalid>
        <FieldLabel>Email</FieldLabel>
        <FieldDescription>We never share it</FieldDescription>
        <FieldError>Enter a valid email</FieldError>
        <Input defaultValue="nope" />
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: invalid by its own prop', async () => {
    const { container } = render(<Input aria-label="Email" invalid />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: after a failed blur validation shows the error', async () => {
    const user = userEvent.setup();
    const { container, findByText } = render(
      <FieldRoot validate={(value) => (value ? null : 'Required')}>
        <FieldLabel>Name</FieldLabel>
        <Input />
        <FieldError />
      </FieldRoot>,
    );
    await user.click(container.querySelector('input')!);
    await user.tab();
    await findByText('Required');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: inside a disabled Fieldset, and with every input type', async () => {
    const { container } = render(
      <>
        <FieldsetRoot disabled>
          <FieldsetLegend>Group</FieldsetLegend>
          <Input aria-label="In group" />
        </FieldsetRoot>
        {(['email', 'password', 'search', 'tel', 'url', 'number', 'date', 'time'] as const).map(
          (type) => (
            <Input key={type} type={type} aria-label={type} />
          ),
        )}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: asChild input child', async () => {
    const { container } = render(
      <Input asChild aria-label="Email">
        <input />
      </Input>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
