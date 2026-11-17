import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IconButton as IconButtonType } from './IconButton';

/**
 * The empty-label development warning, its key, its production gate, and the
 * label-precedence pin. `warnOnce` keeps a process-global key set, so each case
 * loads a fresh module graph (`vi.resetModules`) to get its own once-only
 * state; that is why these tests live apart from IconButton.test.tsx. Only the
 * plain render path is used, which has no hooks, so the second module copy of
 * React cannot be reached.
 */
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.doUnmock('@panux-ui/core/warn');
});

async function freshIconButton(): Promise<typeof IconButtonType> {
  vi.resetModules();
  return (await import('./IconButton')).IconButton;
}

const icon = <svg aria-hidden="true" viewBox="0 0 16 16" />;

describe('IconButton: the empty-label warning, one case per fresh state', () => {
  it.each([
    ['a whitespace-only label', '   '],
    ['a tab and newline label', '\t\n'],
    ['an empty label', ''],
    ['a non-string label (untyped call)', 42 as unknown as string],
    ['an undefined label (untyped call)', undefined as unknown as string],
    ['a null label (untyped call)', null as unknown as string],
  ])('warns for %s', async (_name, label) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Fresh = await freshIconButton();
    render(<Fresh label={label}>{icon}</Fresh>);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/non-empty `label`/);
  });

  it('does not warn for a label with inner or edge whitespace around real text', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Fresh = await freshIconButton();
    render(<Fresh label="  Close  ">{icon}</Fresh>);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('IconButton: the empty-label warning key and its call-site production gate', () => {
  async function withMockedWarn() {
    const warnOnce = vi.fn();
    vi.resetModules();
    vi.doMock('@panux-ui/core/warn', () => ({ warnOnce }));
    const { IconButton } = await import('./IconButton');
    return { warnOnce, IconButton };
  }

  it("warns under the key 'IconButton:empty-label' in development", async () => {
    const { warnOnce, IconButton } = await withMockedWarn();
    render(<IconButton label="">{icon}</IconButton>);
    expect(warnOnce).toHaveBeenCalledTimes(1);
    expect(warnOnce.mock.calls[0]?.[0]).toBe('IconButton:empty-label');
  });

  it('does not even call warnOnce when NODE_ENV is production (the gate is at the call site)', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const { warnOnce, IconButton } = await withMockedWarn();
    render(<IconButton label="">{icon}</IconButton>);
    expect(warnOnce).not.toHaveBeenCalled();
  });
});

describe('IconButton: label precedence pins', () => {
  it('an empty label still wins over an untyped aria-label: the attribute is present and empty', async () => {
    const Fresh = await freshIconButton();
    const untyped = { 'aria-label': 'Sneaky' } as Record<string, string>;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Fresh label="" {...untyped}>
        {icon}
      </Fresh>,
    );
    expect(screen.getByRole('button')).toHaveAttribute('aria-label', '');
  });
});
