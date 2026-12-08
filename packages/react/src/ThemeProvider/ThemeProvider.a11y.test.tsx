import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { axe } from 'jest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from './ThemeProvider';

// jsdom computes no layout or contrast, so these prove structure only (the
// root div and the inline script add no landmark or ARIA problem). Contrast
// per mode is asserted numerically in packages/tokens/src/primitives/colors.test.ts.
describe('ThemeProvider a11y', () => {
  afterEach(() => window.localStorage.clear());

  it.each(['light', 'dark', 'contrast', 'system'] as const)('has zero axe violations when controlled to "%s"', async (theme) => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <main>
          <h1>Title</h1>
          <button type="button">Action</button>
        </main>
      </ThemeProvider>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['light', 'dark', 'contrast'] as const)('has zero axe violations when uncontrolled with a stored "%s"', async (stored) => {
    window.localStorage.setItem('panux-ui-theme', stored);
    const { container } = render(
      <ThemeProvider>
        <main>
          <h1>Title</h1>
          <button type="button">Action</button>
        </main>
      </ThemeProvider>,
    );
    expect(container.querySelector('.panux-ui-theme')).toHaveAttribute('data-theme', stored);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in the server markup that carries the inline script', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    host.innerHTML = renderToString(
      <ThemeProvider>
        <main>
          <h1>Title</h1>
          <button type="button">Action</button>
        </main>
      </ThemeProvider>,
    );
    expect(host.querySelector('script')).not.toBeNull();
    expect(await axe(host)).toHaveNoViolations();
    host.remove();
  });
});
