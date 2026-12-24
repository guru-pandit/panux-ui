import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The development warnings (Alert:unknown-status, Alert:close-empty-label), their once-only keys, that
 * both also fire under asChild and the production gate. `warnOnce` keeps a process-global key set, so each case loads a
 * fresh module graph (`vi.resetModules`); React and Testing Library come from the same fresh graph.
 */
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

async function fresh() {
  vi.resetModules();
  const { render, screen } = await import('@testing-library/react');
  const { Alert } = await import('./Alert');
  return { render, screen, Alert };
}

const messages = (warn: { mock: { calls: unknown[][] } }) =>
  warn.mock.calls.map((c) => String(c[0]));

describe('Alert:unknown-status', () => {
  it('warns once, naming the value, and falls back to info', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, screen, Alert } = await fresh();
    render(
      <>
        <Alert.Root status={'loud' as 'info'} data-testid="a" />
        <Alert.Root status={'quiet' as 'info'} data-testid="b" />
      </>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toContain('"loud"');
    expect(messages(warn)[0]).toMatch(/info, success, warning or error/);
    expect(screen.getByTestId('a')).toHaveAttribute('data-status', 'info');
    expect(screen.getByTestId('b')).toHaveAttribute('data-status', 'info');
  });

  it.each([undefined, 'info', 'success', 'warning', 'error'] as const)(
    'does not warn for status %s',
    async (status) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { render, Alert } = await fresh();
      render(<Alert.Root status={status} />);
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it('also warns under asChild (the attribute falls back to info)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, screen, Alert } = await fresh();
    render(
      <Alert.Root asChild status={'loud' as 'info'}>
        <section data-testid="s" />
      </Alert.Root>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toContain('"loud"');
    expect(screen.getByTestId('s')).toHaveAttribute('data-status', 'info');
  });

  it('is not emitted in production mode', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Alert } = await fresh();
    render(<Alert.Root status={'loud' as 'info'} />);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('Alert:close-empty-label', () => {
  it.each([
    ['an empty label', ''],
    ['a whitespace label', '   '],
    ['a missing label', undefined],
  ])('warns once for %s and still renders the button', async (_n, label) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, screen, Alert } = await fresh();
    const props = { label } as { label: string };
    const { rerender } = render(<Alert.CloseButton {...props} />);
    rerender(<Alert.CloseButton {...props} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toMatch(/Alert\.CloseButton needs a non-empty `label`/);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('does not warn for a real label', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Alert } = await fresh();
    render(<Alert.CloseButton label="Dismiss" />);
    expect(warn).not.toHaveBeenCalled();
  });

  it('also warns under asChild (the label is still the aria-label)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Alert } = await fresh();
    render(
      <Alert.CloseButton asChild label="">
        <a href="#x">x</a>
      </Alert.CloseButton>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toMatch(/Alert\.CloseButton needs a non-empty `label`/);
  });

  it('is not emitted in production mode', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Alert } = await fresh();
    render(<Alert.CloseButton label="" />);
    expect(warn).not.toHaveBeenCalled();
  });
});
