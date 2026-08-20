import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Flex } from './Flex';
import { expectClassPrefix } from '../test-utils';

describe('Flex', () => {
  it('renders a div by default', () => {
    render(<Flex>content</Flex>);
    expect(screen.getByText('content').tagName).toBe('DIV');
  });

  it('applies the default variants', () => {
    render(<Flex data-testid="f">content</Flex>);
    const el = screen.getByTestId('f');
    expectClassPrefix(el, 'panux-direction-row');
    expectClassPrefix(el, 'panux-align-stretch');
    expectClassPrefix(el, 'panux-justify-start');
    expectClassPrefix(el, 'panux-gap-none');
    expectClassPrefix(el, 'panux-wrap-false');
  });

  it('applies explicit variants', () => {
    render(
      <Flex direction="column" align="center" justify="between" gap="lg" wrap data-testid="f">
        content
      </Flex>,
    );
    const el = screen.getByTestId('f');
    expectClassPrefix(el, 'panux-direction-column');
    expectClassPrefix(el, 'panux-align-center');
    expectClassPrefix(el, 'panux-justify-between');
    expectClassPrefix(el, 'panux-gap-lg');
    expectClassPrefix(el, 'panux-wrap-true');
  });

  it('renders as a different element via `as`', () => {
    render(<Flex as="nav">content</Flex>);
    expect(screen.getByText('content').tagName).toBe('NAV');
  });

  it('renders onto the child via asChild', () => {
    render(
      <Flex asChild>
        <nav>content</nav>
      </Flex>,
    );
    expect(screen.getByText('content').tagName).toBe('NAV');
  });

  it('forwards ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Flex ref={ref}>content</Flex>);
    expect(ref.current?.tagName).toBe('DIV');
  });
});
