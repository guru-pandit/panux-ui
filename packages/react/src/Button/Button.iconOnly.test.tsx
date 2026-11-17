import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { removeAnnouncer } from './__fixtures__/lifecycle';
import { Button } from './Button';
import { IconButton } from '../IconButton/IconButton';

/**
 * Family review (B1) gap tests for the reserved internal marker
 * `data-panux-icon-only`. Documented behaviour: a plain Button that is handed
 * the marker only drops its status label text; the marker is consumed and
 * never reaches the DOM; under asChild there are no layers so it is inert.
 */
afterEach(() => removeAnnouncer());

const marker = { 'data-panux-icon-only': '' } as Record<string, string>;

describe('Button: the reserved icon-only marker', () => {
  it.each(['pending', 'success', 'error'] as const)(
    'a plain Button given the marker drops the %s status text, keeps the layers, and does not emit the marker',
    (state) => {
      const { container } = render(
        <Button
          {...marker}
          state={state}
          pendingLabel="Saving"
          successLabel="Saved"
          errorLabel="Failed"
        >
          Save
        </Button>,
      );
      const button = screen.getByRole('button', { name: 'Save' });
      expect(button).not.toHaveAttribute('data-panux-icon-only');
      expect(container.textContent).toBe('Save');
      expect(button.children[0]?.children).toHaveLength(4);
    },
  );

  // D2: the failure must be visible without text, so the icon-only error
  // layer draws an exclamation mark (a stroke over a dot), not the cross.
  const CROSS = 'M4 4l8 8M12 4l-8 8';
  const EXCLAMATION = 'M8 3v6.5M8 13h.01';
  const errorGlyph = (container: HTMLElement) =>
    container.querySelector('[aria-hidden="true"]:last-child svg path')?.getAttribute('d');

  it('the icon-only error layer draws the exclamation mark, aria-hidden, and a plain Button keeps the cross', () => {
    const iconOnly = render(
      <Button {...marker} state="error" errorLabel="Failed">
        Save
      </Button>,
    );
    expect(errorGlyph(iconOnly.container)).toBe(EXCLAMATION);
    const svg = iconOnly.container.querySelector('[aria-hidden="true"]:last-child svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('viewBox', '0 0 16 16');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    iconOnly.unmount();
    const plain = render(
      <Button state="error" errorLabel="Failed">
        Save
      </Button>,
    );
    expect(errorGlyph(plain.container)).toBe(CROSS);
  });

  it('IconButton draws the exclamation mark in its error layer, and the check is unchanged', () => {
    const { container } = render(
      <IconButton label="Save" state="error">
        <svg aria-hidden="true" />
      </IconButton>,
    );
    expect(errorGlyph(container)).toBe(EXCLAMATION);
    const paths = Array.from(container.querySelectorAll('[aria-hidden="true"] path'), (p) =>
      p.getAttribute('d'),
    );
    expect(paths).toEqual(['M3 8.5l3.5 3.5L13 4.5', EXCLAMATION]);
  });

  it('without the marker the same Button draws the status text (the control)', () => {
    const { container } = render(
      <Button state="success" successLabel="Saved">
        Save
      </Button>,
    );
    expect(container.textContent).toContain('Saved');
  });

  it('any value of the marker (even an empty string, "false" or 0) counts as present', () => {
    for (const value of ['', 'false', 0, null]) {
      const { container, unmount } = render(
        <Button
          {...({ 'data-panux-icon-only': value } as Record<string, unknown>)}
          state="success"
          successLabel="Saved"
        >
          Save
        </Button>,
      );
      expect(container.textContent).toBe('Save');
      unmount();
    }
  });

  it('the plain path never emits the marker either', () => {
    render(<Button {...marker}>Save</Button>);
    expect(screen.getByRole('button')).not.toHaveAttribute('data-panux-icon-only');
  });

  it('asChild with the marker: no layers are drawn, the child keeps its content, and the marker is not forwarded', () => {
    render(
      <Button asChild {...marker} onAction={() => {}} pendingLabel="Saving">
        <a href="/x">Go</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Go' });
    expect(link).not.toHaveAttribute('data-panux-icon-only');
    expect(link.children).toHaveLength(0);
  });

  it('IconButton asChild: marker inert, aria-label on the anchor, no stray marker', () => {
    render(
      <IconButton asChild label="Share" state="pending" pendingLabel="Sharing">
        <a href="/s">
          <svg aria-hidden="true" />
        </a>
      </IconButton>,
    );
    const link = screen.getByRole('link', { name: 'Share' });
    expect(link).not.toHaveAttribute('data-panux-icon-only');
    expect(link).toHaveAttribute('aria-busy', 'true');
    expect(link.textContent).toBe('');
  });

  it('SSR: the marker is consumed in the plain and the lifecycle render, with forced states', () => {
    for (const extra of [{}, { onAction: () => {} }, { state: 'error' as const }]) {
      const html = renderToStaticMarkup(
        <Button {...marker} {...extra} errorLabel="Failed">
          x
        </Button>,
      );
      expect(html).not.toContain('data-panux-icon-only');
      expect(html).not.toContain('Failed');
    }
  });
});
