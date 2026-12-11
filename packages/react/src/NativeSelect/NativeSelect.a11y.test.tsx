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
import { describe, expect, it, vi } from 'vitest';
import { NativeSelect } from './NativeSelect';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under
 * jest-axe: these assertions prove each state renders with no structural violation (names,
 * roles, ARIA validity, label and description wiring). The contrast of the edge, the text, the
 * placeholder, the chevron, and the invalid and disabled states is gated numerically on the real
 * resolved tokens in `packages/tokens/src/primitives/colors.forms.test.ts` (light, dark, contrast).
 */

const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

const options = (
  <>
    <option value="de">Germany</option>
    <option value="fr">France</option>
  </>
);

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

// Heavy axe matrices: the 5 s default can time out in a loaded forced gate (see NumberInput.a11y.test.tsx).
vi.setConfig({ testTimeout: 30_000 });

describe('NativeSelect a11y', () => {
  it('has zero axe violations: default, named by aria-label', async () => {
    const { container } = render(<NativeSelect aria-label="Country">{options}</NativeSelect>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: with the placeholder option', async () => {
    const { container } = render(
      <NativeSelect aria-label="Country" placeholder="Choose a country">
        {options}
      </NativeSelect>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: optgroups and a disabled option', async () => {
    const { container } = render(
      <NativeSelect aria-label="Country">
        <optgroup label="Europe">
          <option value="de">Germany</option>
          <option value="fr" disabled>
            France
          </option>
        </optgroup>
        <optgroup label="Asia" disabled>
          <option value="jp">Japan</option>
        </optgroup>
      </NativeSelect>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: named by a Field label, with a description', async () => {
    const { container } = render(
      <FieldRoot>
        <FieldLabel>Country</FieldLabel>
        <FieldDescription>Where you live</FieldDescription>
        <NativeSelect placeholder="Choose">{options}</NativeSelect>
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: invalid, with a Field.Error and a description', async () => {
    const { container } = render(
      <FieldRoot invalid>
        <FieldLabel>Country</FieldLabel>
        <FieldDescription>Where you live</FieldDescription>
        <FieldError>Pick a country</FieldError>
        <NativeSelect placeholder="Choose">{options}</NativeSelect>
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: invalid by its own prop', async () => {
    const { container } = render(
      <NativeSelect aria-label="Country" invalid>
        {options}
      </NativeSelect>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: required', async () => {
    const { container } = render(
      <FieldRoot required>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect placeholder="Choose">{options}</NativeSelect>
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: disabled', async () => {
    const { container } = render(
      <NativeSelect aria-label="Country" disabled>
        {options}
      </NativeSelect>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: read-only (aria-readonly on a combobox is valid)', async () => {
    const { container } = render(
      <NativeSelect aria-label="Country" readOnly defaultValue="fr">
        {options}
      </NativeSelect>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: read-only and required', async () => {
    const { container } = render(
      <FieldRoot readOnly required>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect defaultValue="fr">{options}</NativeSelect>
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: focused', async () => {
    const user = userEvent.setup();
    const { container } = render(<NativeSelect aria-label="Country">{options}</NativeSelect>);
    await user.tab();
    expect(document.activeElement).toBe(container.querySelector('select'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: inside a disabled Fieldset', async () => {
    const { container } = render(
      <FieldsetRoot disabled>
        <FieldsetLegend>Group</FieldsetLegend>
        <NativeSelect aria-label="In group">{options}</NativeSelect>
      </FieldsetRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: asChild select child', async () => {
    const { container } = render(
      <NativeSelect asChild aria-label="Country">
        <select>{options}</select>
      </NativeSelect>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES.flatMap((t) => VARIANTS.flatMap((v) => SIZES.map((s) => [t, v, s] as const))))(
    'has zero axe violations in %s theme with variant="%s" size="%s"',
    async (theme, variant, size) => {
      const { container } = render(
        <Themed theme={theme}>
          <NativeSelect aria-label="Country" variant={variant} size={size} placeholder="Choose">
            {options}
          </NativeSelect>
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(THEMES.flatMap((t) => SCHEMES.flatMap((c) => VARIANTS.map((v) => [t, c, v] as const))))(
    'has zero axe violations in %s theme with colorScheme="%s" variant="%s": rest, invalid, disabled, read-only',
    async (theme, colorScheme, variant) => {
      const { container } = render(
        <Themed theme={theme}>
          <NativeSelect aria-label="Rest" colorScheme={colorScheme} variant={variant} placeholder="Rest">
            {options}
          </NativeSelect>
          <NativeSelect aria-label="Invalid" colorScheme={colorScheme} variant={variant} invalid>
            {options}
          </NativeSelect>
          <NativeSelect aria-label="Disabled" colorScheme={colorScheme} variant={variant} disabled>
            {options}
          </NativeSelect>
          <NativeSelect aria-label="Read-only" colorScheme={colorScheme} variant={variant} readOnly>
            {options}
          </NativeSelect>
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(THEMES)('has zero axe violations in a Field in the %s theme', async (theme) => {
    const { container } = render(
      <Themed theme={theme}>
        <FieldRoot>
          <FieldLabel>Country</FieldLabel>
          <NativeSelect placeholder="Choose">{options}</NativeSelect>
        </FieldRoot>
      </Themed>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('NativeSelect a11y in right to left', () => {
  it('has zero axe violations: default, placeholder, invalid and disabled under dir="rtl"', async () => {
    const { container } = render(
      <div dir="rtl" lang="ar">
        <NativeSelect aria-label="One">{options}</NativeSelect>
        <NativeSelect aria-label="Two" placeholder="Choose">{options}</NativeSelect>
        <NativeSelect aria-label="Three" invalid>{options}</NativeSelect>
        <NativeSelect aria-label="Four" disabled>{options}</NativeSelect>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
