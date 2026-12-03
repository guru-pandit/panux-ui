import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deferred, removeAnnouncer, settle } from '../Button/__fixtures__/lifecycle';
import { IconButton, type IconButtonProps } from './IconButton';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never
 * runs under jest-axe: these assertions prove each state renders with no
 * structural violation (names, roles, ARIA validity, nested interactives).
 * IconButton's colors are Button's, whose WCAG 2.2 AA contrast guarantee is
 * gated numerically on the real resolved tokens in
 * `packages/tokens/src/primitives/colors.buttons.test.ts`.
 */

const VARIANTS = ['solid', 'subtle', 'outline', 'ghost'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

const icon = (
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

describe('IconButton a11y', { timeout: 20_000 }, () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    removeAnnouncer();
  });

  it('has zero axe violations: a bare icon button', async () => {
    const { container } = render(<IconButton label="Home">{icon}</IconButton>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES.flatMap((t) => VARIANTS.flatMap((v) => SCHEMES.map((c) => [t, v, c] as const))))(
    'has zero axe violations in %s theme with variant="%s" colorScheme="%s" (structural only)',
    async (theme, variant, colorScheme) => {
      const { container } = render(
        <Themed theme={theme}>
          <IconButton label="Home" variant={variant} colorScheme={colorScheme}>
            {icon}
          </IconButton>
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations: every size, and every radius', async () => {
    const { container } = render(
      <>
        {SIZES.map((size) => (
          <IconButton key={size} label={`Size ${size}`} size={size}>
            {icon}
          </IconButton>
        ))}
        {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
          <IconButton key={radius} label={`Radius ${radius}`} radius={radius}>
            {icon}
          </IconButton>
        ))}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: focused', async () => {
    const user = userEvent.setup();
    const { container } = render(<IconButton label="Home">{icon}</IconButton>);
    await user.tab();
    expect(document.activeElement).toBe(container.querySelector('button'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: disabled, plain and lifecycle', async () => {
    const { container } = render(
      <>
        <IconButton label="Plain" disabled>
          {icon}
        </IconButton>
        <IconButton label="Lifecycle" disabled onAction={() => {}}>
          {icon}
        </IconButton>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: every forced lifecycle state, with status labels', async () => {
    const { container } = render(
      <>
        {(['idle', 'pending', 'success', 'error'] as const).map((state) => (
          <IconButton
            key={state}
            label={`Save ${state}`}
            state={state}
            pendingLabel="Saving"
            successLabel="Saved"
            errorLabel="Failed"
          >
            {icon}
          </IconButton>
        ))}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // Label in Name (WCAG 2.5.3). axe-core ships the rule experimental (off by
  // default), so it is enabled explicitly. jsdom has no layout, so this proves
  // the structure; the real-Chromium run on the docs site is the layout proof.
  it('has zero axe violations with label-content-name-mismatch enabled: every non-idle state, with status labels', async () => {
    const { container } = render(
      <>
        {(['idle', 'pending', 'success', 'error'] as const).map((state) => (
          <IconButton
            key={state}
            label={`Add item ${state}`}
            state={state}
            pendingLabel="Adding item"
            successLabel="Added item"
            errorLabel="Could not add item"
          >
            {icon}
          </IconButton>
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
      <IconButton
        label="Save"
        onAction={() => d.promise}
        pendingLabel="Saving"
        successLabel="Saved"
      >
        {icon}
      </IconButton>,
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
      <IconButton label="Save" onAction={() => d.promise} errorLabel="Failed" resetAfter={500}>
        {icon}
      </IconButton>,
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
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
        <IconButton asChild label="Docs" variant="outline">
          <a href="/docs">{icon}</a>
        </IconButton>
        <IconButton asChild label="Disabled docs" disabled>
          <a href="/docs">{icon}</a>
        </IconButton>
        {(['pending', 'success', 'error'] as const).map((state) => (
          <IconButton key={state} asChild label={`Docs ${state}`} state={state}>
            <a href={`#${state}`}>{icon}</a>
          </IconButton>
        ))}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: an aria-labelledby override of the label', async () => {
    const { container } = render(
      <>
        <span id="heading">Close the dialog</span>
        <IconButton label="Close" aria-labelledby="heading">
          {icon}
        </IconButton>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: a toolbar group of icon buttons, in an RTL container', async () => {
    const { container } = render(
      <div dir="rtl" role="group" aria-label="Text formatting">
        <IconButton label="Bold" variant="ghost">
          {icon}
        </IconButton>
        <IconButton label="Italic" variant="ghost">
          {icon}
        </IconButton>
        <IconButton label="Underline" variant="ghost">
          {icon}
        </IconButton>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // Sanity check that this suite can fail: an IconButton rendered without a
  // label (through a cast, since the type forbids it) has no accessible name,
  // a real axe violation (`button-name`). Without this every "zero violations"
  // above could be vacuous.
  it('reports a violation for an icon button with no label (sanity: the axe harness can fail)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const props = {} as unknown as IconButtonProps;
    const { container } = render(<IconButton {...props}>{icon}</IconButton>);
    const results = await axe(container);
    expect(results.violations.map((v) => v.id)).toContain('button-name');
  });
});
