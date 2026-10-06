import { ThemeProvider } from '@panux-ui/react';
import type { ThemeMode } from '@panux-ui/tokens';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeSwitcher } from './ThemeSwitcher';

function setup(theme: ThemeMode = 'light') {
  const onThemeChange = vi.fn();
  const utils = render(
    <ThemeProvider theme={theme} onThemeChange={onThemeChange}>
      <ThemeSwitcher />
    </ThemeProvider>,
  );
  return { onThemeChange, ...utils };
}

describe('ThemeSwitcher', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is a radiogroup named "Theme" with Light, Dark and Contrast radios', () => {
    setup();
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual([
      'Light',
      'Dark',
      'Contrast',
    ]);
  });

  it('checks the radio matching the current theme', () => {
    setup('dark');
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
  });

  it('only the checked radio is a tab stop (roving tabindex)', () => {
    setup('contrast');
    expect(screen.getByRole('radio', { name: 'Contrast' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveAttribute('tabindex', '-1');
  });

  it('calls onThemeChange when a radio is clicked', async () => {
    const user = userEvent.setup();
    const { onThemeChange } = setup('light');
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(onThemeChange).toHaveBeenCalledWith('dark');
  });

  it('ArrowRight and ArrowDown select and focus the next radio, wrapping at the end', async () => {
    const user = userEvent.setup();
    const { onThemeChange } = setup('light');
    screen.getByRole('radio', { name: 'Light' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(onThemeChange).toHaveBeenLastCalledWith('dark');
    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(onThemeChange).toHaveBeenLastCalledWith('contrast');
    await user.keyboard('{ArrowRight}');
    expect(onThemeChange).toHaveBeenLastCalledWith('light');
  });

  it('ArrowLeft and ArrowUp select the previous radio, wrapping at the start', async () => {
    const user = userEvent.setup();
    const { onThemeChange } = setup('light');
    screen.getByRole('radio', { name: 'Light' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(onThemeChange).toHaveBeenLastCalledWith('contrast');
    await user.keyboard('{ArrowUp}');
    expect(onThemeChange).toHaveBeenLastCalledWith('dark');
  });

  it('arrow, Home and End keys preventDefault so the page does not scroll', () => {
    setup('light');
    const radio = screen.getByRole('radio', { name: 'Light' });
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End']) {
      // fireEvent returns false when the event was cancelled
      expect(fireEvent.keyDown(radio, { key }), key).toBe(false);
    }
    expect(fireEvent.keyDown(radio, { key: 'a' })).toBe(true);
    expect(fireEvent.keyDown(radio, { key: 'Tab' })).toBe(true);
  });

  it('before hydration (server markup) nothing is checked but the first radio is still the one tab stop', () => {
    const html = renderToString(
      <ThemeProvider theme="dark" onThemeChange={() => {}}>
        <ThemeSwitcher />
      </ThemeProvider>,
    );
    const host = document.createElement('div');
    host.innerHTML = html;
    const tabIndexes = Array.from(host.querySelectorAll('[role="radio"]')).map((r) =>
      r.getAttribute('tabindex'),
    );
    expect(tabIndexes).toEqual(['0', '-1', '-1']);
  });

  it('is controlled: arrow keys ask for a change but the checked radio only follows the theme prop', async () => {
    const user = userEvent.setup();
    const { onThemeChange } = setup('light');
    screen.getByRole('radio', { name: 'Light' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(onThemeChange).toHaveBeenCalledWith('dark');
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked();
  });

  it('Space and Enter on a focused radio select it (native button activation)', async () => {
    const user = userEvent.setup();
    const { onThemeChange } = setup('light');
    screen.getByRole('radio', { name: 'Contrast' }).focus();
    await user.keyboard('{Enter}');
    expect(onThemeChange).toHaveBeenLastCalledWith('contrast');
    screen.getByRole('radio', { name: 'Dark' }).focus();
    await user.keyboard(' ');
    expect(onThemeChange).toHaveBeenLastCalledWith('dark');
  });

  it('Home selects the first radio and End the last', async () => {
    const user = userEvent.setup();
    const { onThemeChange } = setup('dark');
    screen.getByRole('radio', { name: 'Dark' }).focus();
    await user.keyboard('{End}');
    expect(onThemeChange).toHaveBeenLastCalledWith('contrast');
    await user.keyboard('{Home}');
    expect(onThemeChange).toHaveBeenLastCalledWith('light');
  });

  it('server render and hydration render agree (nothing checked until hydrated), with no console.error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const tree = (
      <ThemeProvider theme="dark" onThemeChange={() => {}}>
        <ThemeSwitcher />
      </ThemeProvider>
    );
    const html = renderToString(tree);
    expect(html).not.toContain('aria-checked="true"');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    await act(async () => {
      hydrateRoot(container, tree);
    });

    expect(error).not.toHaveBeenCalled();
    expect(container.querySelector('[aria-label="Dark"]')).toHaveAttribute('aria-checked', 'true');
    container.remove();
  });
});
