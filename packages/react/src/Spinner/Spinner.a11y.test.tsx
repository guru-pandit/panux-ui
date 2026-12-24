import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Button } from '../Button/Button';
import { Spinner } from './Spinner';

/**
 * jsdom has no layout engine, so axe's `color-contrast` rule does not run: these assertions prove each
 * documented state renders with no structural violation. A Spinner is `currentColor`, so its contrast is that of
 * the text around it (the Spinner-on-canvas 3:1 row is in `colors.feedback.test.ts`).
 */
const sizes = ['inherit', 'sm', 'md', 'lg'] as const;

describe('Spinner a11y', () => {
  it.each(sizes)('decorative, size="%s": zero axe violations', async (size) => {
    const { container } = render(
      <p>
        Loading <Spinner size={size} />
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(sizes)('labelled, size="%s": zero axe violations', async (size) => {
    const { container } = render(<Spinner size={size} label="Loading results" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('an empty label (decorative): zero axe violations', async () => {
    const { container } = render(
      <p>
        Saving <Spinner label="" />
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('inside a named button: zero axe violations', async () => {
    const { container } = render(
      <Button>
        <Spinner />
        Save
      </Button>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('labelled inside a busy region: zero axe violations', async () => {
    const { container } = render(
      <div aria-busy="true">
        <Spinner label="Loading comments" />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('as a child element with a label: zero axe violations', async () => {
    const { container } = render(
      <Spinner asChild label="Loading">
        <div />
      </Spinner>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
