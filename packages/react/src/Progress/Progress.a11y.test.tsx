import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Progress } from './Progress';

/**
 * jsdom has no layout engine, so axe's `color-contrast` rule does not run: these assertions prove each
 * documented state renders with no structural violation (a progressbar with a name and its range).
 * The paint contrast is gated by the token rows in `colors.feedback.test.ts`.
 */
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

describe('Progress a11y', () => {
  it('determinate, named by a Label with a ValueText: zero axe violations', async () => {
    const { container } = render(
      <Progress.Root value={40}>
        <Progress.Label>Uploading</Progress.Label>
        <Progress.ValueText />
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('indeterminate: zero axe violations', async () => {
    const { container } = render(
      <Progress.Root value={null} aria-label="Loading">
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('complete: zero axe violations', async () => {
    const { container } = render(
      <Progress.Root value={100} aria-label="Done">
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('named by aria-label and by aria-labelledby: zero axe violations', async () => {
    const { container } = render(
      <div>
        <Progress.Root value={10} aria-label="By label" />
        <h2 id="heading">Disk usage</h2>
        <Progress.Root value={20} aria-labelledby="heading" />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('named by a Label inside a Fragment: zero axe violations', async () => {
    const { container } = render(
      <Progress.Root value={60}>
        <>
          <Progress.Label>Syncing</Progress.Label>
          <Progress.ValueText />
        </>
      </Progress.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(schemes)(
    'colorScheme="%s" with a ValueText: zero axe violations',
    async (colorScheme) => {
      const { container } = render(
        <Progress.Root value={55} colorScheme={colorScheme} aria-label={colorScheme}>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
