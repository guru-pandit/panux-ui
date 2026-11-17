import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deferred, removeAnnouncer, settle } from '../Button/__fixtures__/lifecycle';
import { CloseButton, type CloseButtonProps } from './CloseButton';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never
 * runs under jest-axe: these assertions prove each state renders with no
 * structural violation (names, roles, ARIA validity, nested interactives).
 * CloseButton's colors are Button's, whose WCAG 2.2 AA contrast guarantee is
 * gated numerically on the real resolved tokens in
 * `packages/tokens/src/primitives/colors.buttons.test.ts`.
 */

const VARIANTS = ['solid', 'subtle', 'outline', 'ghost'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

const custom = (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16">
    <path d="M8 1 1 8h2v7h4v-4h2v4h4V8h2z" />
  </svg>
);

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

describe('CloseButton a11y', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    removeAnnouncer();
  });

  it('has zero axe violations: a bare close button, and the X is not part of the name', async () => {
    const { container } = render(<CloseButton label="Close" />);
    expect(await axe(container)).toHaveNoViolations();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it.each(THEMES.flatMap((t) => VARIANTS.flatMap((v) => SCHEMES.map((c) => [t, v, c] as const))))(
    'has zero axe violations in %s theme with variant="%s" colorScheme="%s" (structural only)',
    async (theme, variant, colorScheme) => {
      const { container } = render(
        <Themed theme={theme}>
          <CloseButton label="Close" variant={variant} colorScheme={colorScheme} />
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations: every size, every radius and a custom icon', async () => {
    const { container } = render(
      <>
        {SIZES.map((size) => (
          <CloseButton key={size} label={`Size ${size}`} size={size} />
        ))}
        {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
          <CloseButton key={radius} label={`Radius ${radius}`} radius={radius} />
        ))}
        <CloseButton label="Custom icon">{custom}</CloseButton>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: focused', async () => {
    const user = userEvent.setup();
    const { container } = render(<CloseButton label="Close" />);
    await user.tab();
    expect(document.activeElement).toBe(container.querySelector('button'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: disabled, plain and lifecycle', async () => {
    const { container } = render(
      <>
        <CloseButton label="Plain" disabled />
        <CloseButton label="Lifecycle" disabled onAction={() => {}} />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: every forced lifecycle state, with status labels', async () => {
    const { container } = render(
      <>
        {(['idle', 'pending', 'success', 'error'] as const).map((state) => (
          <CloseButton
            key={state}
            label={`Dismiss ${state}`}
            state={state}
            pendingLabel="Dismissing"
            successLabel="Dismissed"
            errorLabel="Failed"
          />
        ))}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // Label in Name (WCAG 2.5.3): the rule is experimental in axe-core, so it is
  // enabled explicitly (see IconButton.a11y.test.tsx).
  it('has zero axe violations with label-content-name-mismatch enabled: every state, with status labels', async () => {
    const { container } = render(
      <>
        {(['idle', 'pending', 'success', 'error'] as const).map((state) => (
          <CloseButton
            key={state}
            label={`Dismiss notice ${state}`}
            state={state}
            pendingLabel="Dismissing notice"
            successLabel="Dismissed notice"
            errorLabel="Could not dismiss notice"
          />
        ))}
      </>,
    );
    expect(
      await axe(container, { rules: { 'label-content-name-mismatch': { enabled: true } } }),
    ).toHaveNoViolations();
  });

  it('has zero axe violations while pending, then success, through a real action', async () => {
    const d = deferred();
    const user = userEvent.setup();
    const { container } = render(
      <CloseButton
        label="Dismiss"
        onAction={() => d.promise}
        pendingLabel="Dismissing"
        successLabel="Dismissed"
      />,
    );
    await user.click(container.querySelector('button')!);
    expect(container.querySelector('button')).toHaveAttribute('data-state', 'pending');
    expect(await axe(container)).toHaveNoViolations();
    d.resolve();
    await settle();
    expect(container.querySelector('button')).toHaveAttribute('data-state', 'success');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations after a rejected action (error), then back to idle', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const d = deferred();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { container } = render(
      <CloseButton
        label="Dismiss"
        onAction={() => d.promise}
        errorLabel="Failed"
        resetAfter={500}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    d.reject(new Error('nope'));
    await settle();
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'error');
    expect(await axe(container)).toHaveNoViolations();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'idle');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: asChild link, enabled and disabled, and in every forced state', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <>
        <CloseButton asChild label="Back" variant="outline">
          <a href="/list">{custom}</a>
        </CloseButton>
        <CloseButton asChild label="Disabled back" disabled>
          <a href="/list">{custom}</a>
        </CloseButton>
        {(['pending', 'success', 'error'] as const).map((state) => (
          <CloseButton key={state} asChild label={`Back ${state}`} state={state}>
            <a href={`#${state}`}>{custom}</a>
          </CloseButton>
        ))}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: a dismissible panel with a labelled region, in an RTL container', async () => {
    const { container } = render(
      <div dir="rtl">
        <section aria-label="Notice">
          <p>Your changes were saved.</p>
          <CloseButton label="Dismiss notice" />
        </section>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // Sanity check that this suite can fail: a CloseButton rendered without a
  // label (through a cast, since the type forbids it) has no accessible name,
  // a real axe violation (`button-name`). Without this every "zero violations"
  // above could be vacuous.
  it('reports a violation for a close button with no label (sanity: the axe harness can fail)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const props = {} as unknown as CloseButtonProps;
    const { container } = render(<CloseButton {...props} />);
    const results = await axe(container);
    expect(results.violations.map((v) => v.id)).toContain('button-name');
  });
});
