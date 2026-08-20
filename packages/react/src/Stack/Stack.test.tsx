import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Stack } from './Stack';
import { expectClassPrefix } from '../test-utils';

describe('Stack', () => {
  it('renders a div by default', () => {
    render(<Stack>content</Stack>);
    expect(screen.getByText('content').tagName).toBe('DIV');
  });

  it('applies the vertical direction by default', () => {
    render(<Stack data-testid="stack">content</Stack>);
    expectClassPrefix(screen.getByTestId('stack'), 'panux-direction-vertical');
  });

  it('applies the horizontal direction variant', () => {
    render(
      <Stack direction="horizontal" data-testid="stack">
        content
      </Stack>,
    );
    expectClassPrefix(screen.getByTestId('stack'), 'panux-direction-horizontal');
  });

  it('applies gap/align/wrap variants', () => {
    render(
      <Stack gap="lg" align="center" wrap data-testid="stack">
        content
      </Stack>,
    );
    const el = screen.getByTestId('stack');
    expectClassPrefix(el, 'panux-gap-lg');
    expectClassPrefix(el, 'panux-align-center');
    expectClassPrefix(el, 'panux-wrap-true');
  });

  it('renders as a different element via `as`', () => {
    render(<Stack as="section">content</Stack>);
    expect(screen.getByText('content').tagName).toBe('SECTION');
  });

  it('renders onto the child via asChild', () => {
    render(
      <Stack asChild>
        <ul>content</ul>
      </Stack>,
    );
    expect(screen.getByText('content').tagName).toBe('UL');
  });

  it('forwards ref to the underlying DOM node', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Stack ref={ref}>content</Stack>);
    expect(ref.current?.tagName).toBe('DIV');
  });

  it('merges a consumer className with the recipe className', () => {
    render(
      <Stack className="custom" data-testid="stack">
        content
      </Stack>,
    );
    const el = screen.getByTestId('stack');
    expect(el).toHaveClass('custom');
    expectClassPrefix(el, 'panux-direction-vertical');
  });
});
