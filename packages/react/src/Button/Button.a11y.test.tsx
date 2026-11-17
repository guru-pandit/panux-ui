import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { deferred, removeAnnouncer, settle } from './__fixtures__/lifecycle';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never
 * runs under jest-axe: these assertions prove each state renders with no
 * structural violation (names, roles, ARIA validity, nested interactives).
 * Button's WCAG 2.2 AA contrast guarantee is gated separately and numerically on
 * the real resolved tokens in
 * `packages/tokens/src/primitives/colors.buttons.test.ts` (every variant x
 * colorScheme x light/dark/contrast pairing; the focus ring is in colors.test.ts).
 */

const VARIANTS = ['solid', 'subtle', 'outline', 'ghost'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

describe('Button a11y', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('has zero axe violations: a bare button', async () => {
    const { container } = render(<Button>Save</Button>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES.flatMap((t) => VARIANTS.flatMap((v) => SCHEMES.map((c) => [t, v, c] as const))))(
    'has zero axe violations in %s theme with variant="%s" colorScheme="%s" (structural only)',
    async (theme, variant, colorScheme) => {
      const { container } = render(
        <Themed theme={theme}>
          <Button variant={variant} colorScheme={colorScheme}>
            Save
          </Button>
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations: focused', async () => {
    const user = userEvent.setup();
    const { container } = render(<Button>Save</Button>);
    await user.tab();
    expect(document.activeElement).toBe(container.querySelector('button'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: disabled, plain and lifecycle', async () => {
    const { container } = render(
      <>
        <Button disabled>Plain</Button>
        <Button disabled onAction={() => {}}>
          Lifecycle
        </Button>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: every forced lifecycle state, with labels', async () => {
    const { container } = render(
      <>
        {(['idle', 'pending', 'success', 'error'] as const).map((state) => (
          <Button
            key={state}
            state={state}
            pendingLabel="Saving"
            successLabel="Saved"
            errorLabel="Failed"
          >
            {`Save ${state}`}
          </Button>
        ))}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // axe-core's label-content-name-mismatch rule (experimental, so enabled here)
  // only applies to an element whose name is an explicit aria-label or
  // aria-labelledby. A Button takes its name from its content, so the rule does
  // not apply to it even though status text is visible in a non-idle state;
  // the brief label-in-name difference is documented, not claimed as a pass of
  // 2.5.3. An icon-only button is the case with an aria-label (IconButton).
  it('reports no label-content-name-mismatch for a non-idle Button with status labels (the rule does not apply to a name taken from content)', async () => {
    const { container } = render(
      <>
        {(['pending', 'success', 'error'] as const).map((state) => (
          <Button
            key={state}
            state={state}
            pendingLabel="Saving"
            successLabel="Saved"
            errorLabel="Failed"
          >
            Save
          </Button>
        ))}
      </>,
    );
    expect(
      await axe(container, { rules: { 'label-content-name-mismatch': { enabled: true } } }),
    ).toHaveNoViolations();
  });

  it('has zero axe violations while pending, then success, through a real action', async () => {
    removeAnnouncer();
    const d = deferred();
    const user = userEvent.setup();
    const { container } = render(
      <Button onAction={() => d.promise} pendingLabel="Saving" successLabel="Saved">
        Save
      </Button>,
    );
    await user.click(container.querySelector('button')!);
    expect(container.querySelector('button')).toHaveAttribute('data-state', 'pending');
    expect(await axe(container)).toHaveNoViolations();
    d.resolve();
    await settle();
    expect(container.querySelector('button')).toHaveAttribute('data-state', 'success');
    expect(await axe(container)).toHaveNoViolations();
    removeAnnouncer();
  });

  it('has zero axe violations: asChild link, enabled and disabled', async () => {
    const { container } = render(
      <>
        <Button asChild variant="outline">
          <a href="/docs">Docs</a>
        </Button>
        <Button asChild disabled>
          <a href="/docs">Disabled docs</a>
        </Button>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: an asChild link in every forced lifecycle state, enabled and disabled', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <>
        {(['idle', 'pending', 'success', 'error'] as const).map((state) => (
          <Button key={state} asChild state={state} variant="outline">
            <a href={`#${state}`}>{`Docs ${state}`}</a>
          </Button>
        ))}
        <Button asChild disabled state="pending">
          <a href="#disabled">Disabled pending</a>
        </Button>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: an asChild link through a real action, pending then success', async () => {
    const d = deferred();
    const user = userEvent.setup();
    const { container } = render(
      <Button asChild onAction={() => d.promise}>
        <a href="#top">Save</a>
      </Button>,
    );
    await user.click(screen.getByRole('link'));
    expect(screen.getByRole('link')).toHaveAttribute('data-state', 'pending');
    expect(await axe(container)).toHaveNoViolations();
    d.resolve();
    await settle();
    expect(screen.getByRole('link')).toHaveAttribute('data-state', 'success');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: an asChild link after a rejected action (error)', async () => {
    const d = deferred();
    const user = userEvent.setup();
    const { container } = render(
      <Button asChild onAction={() => d.promise}>
        <a href="#top">Save</a>
      </Button>,
    );
    await user.click(screen.getByRole('link'));
    d.reject(new Error('nope'));
    await settle();
    expect(screen.getByRole('link')).toHaveAttribute('data-state', 'error');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations after a rejected action, with labels, then back to idle', async () => {
    removeAnnouncer();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const d = deferred();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { container } = render(
      <Button onAction={() => d.promise} pendingLabel="Saving" errorLabel="Failed" resetAfter={500}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    await user.click(button);
    d.reject(new Error('nope'));
    await settle();
    expect(button).toHaveAttribute('data-state', 'error');
    // The error layer is aria-hidden and the name is still the label alone.
    expect(screen.getByRole('button', { name: 'Save' })).toBe(button);
    expect(await axe(container)).toHaveNoViolations();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(await axe(container)).toHaveNoViolations();
    vi.useRealTimers();
    removeAnnouncer();
  });

  it('has zero axe violations: with a leading icon and an icon-only button with an aria-label', async () => {
    const icon = (
      <svg aria-hidden="true" viewBox="0 0 16 16">
        <path d="M8 1 1 8h2v7h4v-4h2v4h4V8h2z" />
      </svg>
    );
    const { container } = render(
      <>
        <Button>
          {icon}
          Home
        </Button>
        <Button aria-label="Home">{icon}</Button>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: inside a form, and in an RTL container', async () => {
    const { container } = render(
      <form dir="rtl">
        <Button type="submit">Send</Button>
        <Button type="reset" variant="ghost">
          Reset
        </Button>
      </form>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // Sanity check that this suite can fail: a button with no accessible name is
  // a real axe violation (`button-name`). Without this every "zero violations"
  // above could be vacuous.
  it('reports a violation for an empty button (sanity: the axe harness can fail)', async () => {
    const { container } = render(<Button />);
    const results = await axe(container);
    expect(results.violations.map((v) => v.id)).toContain('button-name');
  });
});
