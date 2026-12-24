import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The development warnings (Progress:value-out-of-range, Progress:unnamed), their once-only keys, the
 * asChild skip of the naming warning (the range warning also fires under asChild) and the production gate. `warnOnce` keeps a process-global key set, so each case loads
 * a fresh module graph (`vi.resetModules`); Progress uses `useId`, so React and Testing Library are
 * loaded from the same fresh graph (a second copy of React would make the hook call invalid).
 */
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

async function fresh() {
  vi.resetModules();
  const { render } = await import('@testing-library/react');
  const { Progress } = await import('./Progress');
  return { render, Progress };
}

const messages = (warn: { mock: { calls: unknown[][] } }) =>
  warn.mock.calls.map((c) => String(c[0]));

describe('Progress:value-out-of-range', () => {
  it('warns once, stating the received value and the fix, however many render', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(
      <>
        <Progress.Root value={150} aria-label="a" />
        <Progress.Root value={-1} aria-label="b" />
      </>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    const text = messages(warn)[0];
    expect(text).toContain('value 150');
    expect(text).toMatch(/min 0 and max 100/);
    expect(text).toMatch(/clamped/);
  });

  it.each([
    ['a non-finite value', { value: Number.NaN }, 'NaN'],
    ['min >= max', { value: 5, min: 10, max: 10 }, 'value 5'],
  ])('warns for %s', async (_n, props, expected) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(<Progress.Root aria-label="a" {...props} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toContain(expected);
  });

  it.each([
    ['in range', { value: 50 }],
    ['at the edges', { value: 100 }],
    ['null', { value: null }],
    ['omitted', {}],
  ])('does not warn for a value that is %s', async (_n, props) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(<Progress.Root aria-label="a" {...props} />);
    expect(warn).not.toHaveBeenCalled();
  });

  it('also warns under asChild (the value is still clamped onto the child)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(
      <Progress.Root asChild value={500} aria-label="a">
        <section />
      </Progress.Root>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toContain('500');
  });

  it('is not emitted in production mode', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(<Progress.Root value={500} aria-label="a" />);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('Progress:unnamed', () => {
  it('warns once for an unnamed bar', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(
      <>
        <Progress.Root value={1} />
        <Progress.Root value={2} />
      </>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toMatch(/aria-label.*aria-labelledby.*Progress\.Label/);
  });

  it('does not warn for aria-label, aria-labelledby, a direct Label or a Label in one Fragment', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(
      <>
        <Progress.Root value={1} aria-label="a" />
        <Progress.Root value={1} aria-labelledby="x" />
        <Progress.Root value={1}>
          <Progress.Label>L</Progress.Label>
        </Progress.Root>
        <Progress.Root value={1}>
          <>
            <Progress.Label>L</Progress.Label>
          </>
        </Progress.Root>
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns for a Label nested in another element (not a direct child)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(
      <Progress.Root value={1}>
        <div>
          <Progress.Label>L</Progress.Label>
        </div>
      </Progress.Root>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(messages(warn)[0]).toMatch(/nested in another element/);
  });

  it('is skipped under asChild and not emitted in production mode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { render, Progress } = await fresh();
    render(
      <Progress.Root asChild value={1}>
        <section />
      </Progress.Root>,
    );
    expect(warn).not.toHaveBeenCalled();
    vi.stubEnv('NODE_ENV', 'production');
    const prod = await fresh();
    prod.render(<prod.Progress.Root value={1} />);
    expect(warn).not.toHaveBeenCalled();
  });
});
