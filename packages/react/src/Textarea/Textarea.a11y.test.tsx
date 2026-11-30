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
import { Field } from '../Field/Field';
import { Textarea } from './Textarea';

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
const RESIZES = ['none', 'vertical', 'horizontal', 'both'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

describe('Textarea a11y', () => {
  it('has zero axe violations: default, named by aria-label', async () => {
    const { container } = render(<Textarea aria-label="Email" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: named by a Field label, with a description', async () => {
    const { container } = render(
      <FieldRoot>
        <FieldLabel>Email</FieldLabel>
        <FieldDescription>We never share it</FieldDescription>
        <Textarea />
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES.flatMap((t) => VARIANTS.flatMap((v) => SIZES.map((s) => [t, v, s] as const))))(
    'has zero axe violations in %s theme with variant="%s" size="%s" (structural only)',
    async (theme, variant, size) => {
      const { container } = render(
        <Themed theme={theme}>
          <Textarea aria-label="Email" variant={variant} size={size} placeholder="you@example.com" />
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
          <Textarea aria-label="Rest" colorScheme={colorScheme} variant={variant} placeholder="Rest" />
          <Textarea aria-label="Invalid" colorScheme={colorScheme} variant={variant} invalid defaultValue="x" />
          <Textarea aria-label="Disabled" colorScheme={colorScheme} variant={variant} disabled />
          <Textarea aria-label="Read-only" colorScheme={colorScheme} variant={variant} readOnly defaultValue="x" />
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
        <Textarea colorScheme={colorScheme} />
      </FieldRoot>,
    );
    await user.tab();
    expect(document.activeElement).toBe(container.querySelector('textarea'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: focused', async () => {
    const user = userEvent.setup();
    const { container } = render(<Textarea aria-label="Email" />);
    await user.tab();
    expect(document.activeElement).toBe(container.querySelector('textarea'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: disabled', async () => {
    const { container } = render(<Textarea aria-label="Email" disabled />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: read-only', async () => {
    const { container } = render(<Textarea aria-label="Email" readOnly defaultValue="fixed" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: required', async () => {
    const { container } = render(
      <FieldRoot required>
        <FieldLabel>Email</FieldLabel>
        <Textarea />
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
        <Textarea defaultValue="nope" />
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: invalid by its own prop', async () => {
    const { container } = render(<Textarea aria-label="Email" invalid />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: after a failed blur validation shows the error', async () => {
    const user = userEvent.setup();
    const { container, findByText } = render(
      <FieldRoot validate={(value) => (value ? null : 'Required')}>
        <FieldLabel>Name</FieldLabel>
        <Textarea />
        <FieldError />
      </FieldRoot>,
    );
    await user.click(container.querySelector('textarea')!);
    await user.tab();
    await findByText('Required');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: inside a disabled Fieldset', async () => {
    const { container } = render(
      <FieldsetRoot disabled>
        <FieldsetLegend>Group</FieldsetLegend>
        <Textarea aria-label="In group" />
      </FieldsetRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(RESIZES)('has zero axe violations: resize="%s"', async (resize) => {
    const { container } = render(<Textarea aria-label="Message" resize={resize} rows={4} />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: autoGrow, empty and with several lines of text', async () => {
    const { container } = render(
      <>
        <Textarea aria-label="Empty" autoGrow />
        <Textarea aria-label="Filled" autoGrow defaultValue={'one\ntwo\nthree'} />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['stacked', 'floating', 'inline', 'inside'] as const)(
    'has zero axe violations: inside a Field with labelPlacement="%s", with a description and an error',
    async (labelPlacement) => {
      const { container } = render(
        <Field.Root labelPlacement={labelPlacement} invalid>
          <Field.Label>Message</Field.Label>
          <Field.Description>Tell us more</Field.Description>
          <Textarea defaultValue="short" />
          <Field.Error>Write at least ten characters</Field.Error>
        </Field.Root>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations: asChild textarea child', async () => {
    const { container } = render(
      <Textarea asChild aria-label="Email">
        <textarea />
      </Textarea>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
