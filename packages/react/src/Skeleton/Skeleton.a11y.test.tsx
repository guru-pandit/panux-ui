import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Skeleton } from './Skeleton';

/**
 * jsdom has no layout engine, so axe's `color-contrast` rule does not run: these assertions prove each
 * documented state renders with no structural violation. The fill is decorative (about 1.11:1) and not gated.
 */
const variants = ['text', 'rect', 'circle'] as const;

describe('Skeleton a11y', () => {
  it.each(variants)('loading, variant="%s": zero axe violations', async (variant) => {
    const { container } = render(
      <div aria-busy="true">
        <Skeleton variant={variant} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('loading with a focusable child inside (inert and aria-hidden): zero axe violations', async () => {
    const { container } = render(
      <div aria-busy="true">
        <Skeleton>
          <button type="button">Save</button>
          <a href="/x">Link</a>
        </Skeleton>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('not loading: zero axe violations', async () => {
    const { container } = render(
      <Skeleton loading={false}>
        <button type="button">Save</button>
      </Skeleton>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('inside a paragraph (a span is valid phrasing content): zero axe violations', async () => {
    const { container } = render(
      <p>
        <Skeleton variant="text" />
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('as a child element, loading and not: zero axe violations', async () => {
    const { container } = render(
      <div aria-busy="false">
        <Skeleton asChild>
          <div />
        </Skeleton>
        <Skeleton asChild loading={false}>
          <p>Loaded</p>
        </Skeleton>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
