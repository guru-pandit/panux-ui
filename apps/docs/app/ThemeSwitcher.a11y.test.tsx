import { ThemeProvider } from '@panux-ui/react';
import type { ThemeMode } from '@panux-ui/tokens';
import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { ThemeSwitcher } from './ThemeSwitcher';

describe('ThemeSwitcher a11y', () => {
  it.each<ThemeMode>(['light', 'dark', 'contrast'])(
    'has zero axe violations with %s selected',
    async (theme) => {
      const { container } = render(
        <ThemeProvider theme={theme} onThemeChange={() => {}}>
          <ThemeSwitcher />
        </ThemeProvider>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('sanity: the harness can fail (an unnamed radio button is reported as button-name)', async () => {
    const { container } = render(
      <div role="radiogroup" aria-label="Theme">
        <button type="button" role="radio" aria-checked="false" />
      </div>,
    );
    expect((await axe(container)).violations.map((v) => v.id)).toContain('button-name');
  });
});
