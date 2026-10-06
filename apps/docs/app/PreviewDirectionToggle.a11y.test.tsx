import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { PreviewDirectionToggle } from './PreviewDirectionToggle';
import { setPreviewDirection } from './previewDirection';

describe('PreviewDirectionToggle a11y', () => {
  afterEach(() => {
    setPreviewDirection('ltr');
    window.localStorage.clear();
  });

  it('has zero axe violations unpressed', async () => {
    const { container } = render(<PreviewDirectionToggle />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations pressed', async () => {
    const user = userEvent.setup();
    const { container } = render(<PreviewDirectionToggle />);
    await user.click(screen.getByRole('button', { name: 'RTL previews' }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('sanity: the harness can fail (an unnamed toggle button is reported as button-name)', async () => {
    const { container } = render(<button type="button" aria-pressed="false" />);
    expect((await axe(container)).violations.map((v) => v.id)).toContain('button-name');
  });
});
