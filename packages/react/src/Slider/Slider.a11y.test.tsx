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
import { Slider, type SliderRootProps } from './Slider';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under
 * jest-axe: these assertions prove each state renders with no structural violation (names,
 * roles, ARIA validity, label and description wiring). The contrast of the thumb, range and track
 * edge in each state is gated numerically on the real resolved tokens in
 * `packages/tokens/src/primitives/colors.forms.test.ts`.
 */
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

function Single(props: SliderRootProps & { label?: string }) {
  const { label = 'Volume', ...root } = props;
  return (
    <Slider.Root defaultValue={[40]} {...root}>
      <Slider.Track>
        <Slider.Range />
      </Slider.Track>
      <Slider.Thumb aria-label={label} />
    </Slider.Root>
  );
}

function Pair(props: SliderRootProps) {
  return (
    <Slider.Root defaultValue={[20, 70]} aria-label="Price" {...props}>
      <Slider.Track>
        <Slider.Range />
      </Slider.Track>
      <Slider.Thumb aria-label="Minimum price" />
      <Slider.Thumb aria-label="Maximum price" />
    </Slider.Root>
  );
}

// Heavy axe matrices: the 5 s default can time out in a loaded forced gate (see NumberInput.a11y.test.tsx).
vi.setConfig({ testTimeout: 30_000 });

describe('Slider a11y', () => {
  it('has zero axe violations: single thumb, named by its aria-label', async () => {
    const { container } = render(<Single />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: a range with thumb aria-labels, and a vertical slider', async () => {
    const { container } = render(
      <>
        <Pair />
        <Single orientation="vertical" label="Vertical" />
        <Pair orientation="vertical" aria-label="Vertical price" />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: with a value text', async () => {
    const { container } = render(
      <Single formatOptions={{ style: 'percent' }} min={0} max={1} step={0.01} defaultValue={[0.4]} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: disabled, read-only, required and invalid', async () => {
    const { container } = render(
      <>
        <Single disabled label="A" />
        <Single readOnly label="B" />
        <Single required label="C" />
        <Single invalid label="D" />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: every size and scheme', async () => {
    const { container } = render(
      <>
        {SIZES.flatMap((size) =>
          SCHEMES.map((colorScheme) => (
            <Single key={`${size}${colorScheme}`} size={size} colorScheme={colorScheme} label={`${size} ${colorScheme}`} />
          )),
        )}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: in a Field with a description, then with an error', async () => {
    const { container } = render(
      <FieldRoot invalid>
        <FieldLabel>Volume</FieldLabel>
        <FieldDescription>How loud</FieldDescription>
        <Slider.Root defaultValue={[5]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>
        <FieldError>Too loud</FieldError>
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: a range in a Field, named by the label and its thumb labels', async () => {
    const { container } = render(
      <FieldRoot>
        <FieldLabel>Price</FieldLabel>
        <Slider.Root defaultValue={[1, 9]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb aria-label="Minimum" />
          <Slider.Thumb aria-label="Maximum" />
        </Slider.Root>
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: in a Fieldset, disabled', async () => {
    const { container } = render(
      <FieldsetRoot disabled>
        <FieldsetLegend>Audio</FieldsetLegend>
        <FieldRoot>
          <FieldLabel>Volume</FieldLabel>
          <Slider.Root defaultValue={[5]}>
            <Slider.Track />
            <Slider.Thumb />
          </Slider.Root>
        </FieldRoot>
      </FieldsetRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations after interaction (stepped to the maximum)', async () => {
    const user = userEvent.setup();
    const { container, getByRole } = render(<Single />);
    await user.tab();
    await user.keyboard('{End}');
    expect(getByRole('slider').getAttribute('aria-valuenow')).toBe('100');
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES)('has zero axe violations: states in the %s theme', async (theme) => {
    const { container } = render(
      <Themed theme={theme}>
        <Single label="One" />
        <Pair />
        <Single invalid label="Two" />
        <Single disabled label="Three" />
        <Single readOnly label="Four" orientation="vertical" />
      </Themed>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Slider a11y in right to left', () => {
  it('has zero axe violations: a single slider, a range and a disabled one under dir="rtl"', async () => {
    const { container } = render(
      <div dir="rtl" lang="ar">
        <Slider.Root defaultValue={[30]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb aria-label="Volume" />
        </Slider.Root>
        <Slider.Root defaultValue={[10, 60]} aria-label="Range" disabled>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb aria-label="Minimum" />
          <Slider.Thumb aria-label="Maximum" />
        </Slider.Root>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
