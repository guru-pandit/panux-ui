import { render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { PropsTable } from './PropsTable';

// Unlike PropsTable.test.tsx this reads the REAL generated tables
// (.generated/props-tables.json, rebuilt by `pretest`), so the Theming page's
// two tables cannot drift from `ThemeProvider.tsx` / `ThemeScript.tsx`.
function row(name: RegExp) {
  return within(screen.getByRole('row', { name })).getAllByRole('cell').map((cell) => cell.textContent);
}

describe('Theming page props tables (generated from the real sources)', () => {
  it('ThemeProvider: defaultTheme documents the "system" default and the four-value type', () => {
    render(<PropsTable component="ThemeProvider" />);
    const [name, def, type, description] = row(/^defaultTheme\?/);
    expect(name).toBe('defaultTheme?');
    expect(def).toBe("'system'");
    for (const value of ['light', 'dark', 'contrast', 'system']) expect(type).toContain(`"${value}"`);
    expect(description).toMatch(/nothing valid is stored/);
  });

  it('ThemeProvider: lists theme, onThemeChange, storageKey, nonce and themeOverride, and no stale "light" default anywhere', () => {
    render(<PropsTable component="ThemeProvider" />);
    for (const name of ['theme', 'onThemeChange', 'storageKey', 'nonce', 'themeOverride']) {
      expect(screen.getByRole('row', { name: new RegExp(`^${name}\\?`) })).toBeInTheDocument();
    }
    const defaults = screen
      .getAllByRole('row')
      .slice(1)
      .map((tr) => within(tr).getAllByRole('cell')[1]!.textContent);
    expect(defaults).not.toContain("'light'");
  });

  it('ThemeScript: documents storageKey, defaultTheme and nonce with their defaults', () => {
    render(<PropsTable component="ThemeScript" />);
    expect(row(/^storageKey\?/)[1]).toBe("'panux-ui-theme'");
    expect(row(/^defaultTheme\?/)[1]).toBe("'system'");
    expect(row(/^nonce\?/)[1]).toBe('—');
    expect(screen.getAllByRole('row')).toHaveLength(4); // header + 3 props
  });

  it('ThemeProvider: storageKey documents its default', () => {
    render(<PropsTable component="ThemeProvider" />);
    expect(row(/^storageKey\?/)[1]).toBe("'panux-ui-theme'");
  });

  it('ThemeProvider claims DOM prop forwarding and ThemeScript, which spreads nothing, does not', () => {
    const { unmount } = render(<PropsTable component="ThemeProvider" />);
    expect(screen.getByText(/forwards all standard DOM element props/)).toBeInTheDocument();
    unmount();
    render(<PropsTable component="ThemeScript" />);
    expect(screen.queryByText(/forwards all standard DOM element props/)).toBeNull();
  });

  it('both tables have zero axe violations', async () => {
    const { container } = render(
      <>
        <PropsTable component="ThemeProvider" />
        <PropsTable component="ThemeScript" />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
