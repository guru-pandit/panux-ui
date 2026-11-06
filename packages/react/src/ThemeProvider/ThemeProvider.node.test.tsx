// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeProvider';

function Probe() {
  const { theme, resolvedTheme, systemTheme } = useTheme();
  return <output>{`${theme}|${resolvedTheme}|${systemTheme}`}</output>;
}

describe('ThemeProvider with no window (server, worker, edge)', () => {
  it('runs in an environment without window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders without throwing; the markup is the server snapshot (defaultTheme, "system" renders as light)', () => {
    const html = renderToString(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(html).toContain('data-theme="light"');
    expect(html).toContain('system|light|light');
  });

  it.each(['light', 'dark', 'contrast'] as const)('an uncontrolled defaultTheme="%s" renders that mode', (mode) => {
    const html = renderToString(<ThemeProvider defaultTheme={mode} storageKey="k" />);
    expect(html).toContain(`data-theme="${mode}"`);
  });

  it('a controlled "system" renders light on the server', () => {
    expect(renderToString(<ThemeProvider theme="system" />)).toContain('data-theme="light"');
  });

  it('a controlled mode renders that mode', () => {
    expect(renderToString(<ThemeProvider theme="contrast" />)).toContain('data-theme="contrast"');
  });
});
