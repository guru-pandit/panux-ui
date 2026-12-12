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
import { SegmentedControl, type SegmentedControlRootProps } from './SegmentedControl';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under
 * jest-axe: these assertions prove each state renders with no structural violation (names,
 * roles, ARIA validity, label and description wiring). The contrast of the block, the segment
 * text and the track edge in each state is gated numerically on the real resolved tokens in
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

function View(props: SegmentedControlRootProps & { disabledItem?: string }) {
  const { disabledItem, ...root } = props;
  return (
    <SegmentedControl.Root name="view" aria-label="View" defaultValue="list" {...root}>
      {['list', 'grid', 'board'].map((value) => (
        <SegmentedControl.Item key={value} value={value} disabled={value === disabledItem}>
          {value}
        </SegmentedControl.Item>
      ))}
    </SegmentedControl.Root>
  );
}

// Heavy axe matrices: the 5 s default can time out in a loaded forced gate (see NumberInput.a11y.test.tsx).
vi.setConfig({ testTimeout: 30_000 });

describe('SegmentedControl a11y', () => {
  it('has zero axe violations: named by aria-label, one segment selected', async () => {
    const { container } = render(<View />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: nothing selected, and a vertical group', async () => {
    const { container } = render(
      <>
        <View defaultValue="" aria-label="None selected" />
        <View orientation="vertical" aria-label="Vertical" />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in every group state: invalid, required, disabled, read-only', async () => {
    const { container } = render(
      <>
        <View invalid aria-label="Invalid" />
        <View required aria-label="Required" />
        <View disabled aria-label="Disabled" />
        <View readOnly aria-label="Read only" />
        <View disabledItem="grid" aria-label="One disabled segment" />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: icon-only segments named by aria-label, and icon plus text', async () => {
    const { container } = render(
      <>
        <SegmentedControl.Root aria-label="Align" defaultValue="l">
          {['l', 'c', 'r'].map((value) => (
            <SegmentedControl.Item key={value} value={value} aria-label={`Align ${value}`}>
              <svg aria-hidden="true" width="16" height="16" />
            </SegmentedControl.Item>
          ))}
        </SegmentedControl.Root>
        <SegmentedControl.Root aria-label="Layout" defaultValue="a">
          <SegmentedControl.Item value="a">
            <svg aria-hidden="true" width="16" height="16" />
            List
          </SegmentedControl.Item>
          <SegmentedControl.Item value="b">
            <svg aria-hidden="true" width="16" height="16" />
            Grid
          </SegmentedControl.Item>
        </SegmentedControl.Root>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: every size, scheme and variant', async () => {
    const { container } = render(
      <>
        {SIZES.map((size) => (
          <View key={size} size={size} aria-label={`Size ${size}`} />
        ))}
        {SCHEMES.map((colorScheme) => (
          <View key={colorScheme} colorScheme={colorScheme} variant="outline" aria-label={`Scheme ${colorScheme}`} />
        ))}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES)('has zero axe violations in the %s theme', async (theme) => {
    const { container } = render(
      <Themed theme={theme}>
        <View aria-label="Themed" />
        <View variant="outline" disabled aria-label="Themed disabled" />
      </Themed>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in a right-to-left context', async () => {
    const { container } = render(
      <div dir="rtl" lang="ar">
        <View aria-label="العرض" />
        <View orientation="vertical" aria-label="عمودي" />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations inside a Field: named by the Field label, described, with an error', async () => {
    const user = userEvent.setup();
    const { container, findByText } = render(
      <FieldRoot validate={() => 'Pick another'}>
        <FieldLabel>View</FieldLabel>
        <FieldDescription>How rows are shown</FieldDescription>
        <FieldError />
        <View aria-label={undefined} />
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
    await user.click(await findByText('grid'));
    expect(await findByText('Pick another')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations inside a Fieldset', async () => {
    const { container } = render(
      <FieldsetRoot>
        <FieldsetLegend>Display</FieldsetLegend>
        <View aria-label="View" />
      </FieldsetRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with asChild on both parts', async () => {
    const { container } = render(
      <SegmentedControl.Root asChild aria-label="x" defaultValue="a">
        <div>
          <SegmentedControl.Item value="a" asChild>
            <b>Alpha</b>
          </SegmentedControl.Item>
          <SegmentedControl.Item value="b">Beta</SegmentedControl.Item>
        </div>
      </SegmentedControl.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
