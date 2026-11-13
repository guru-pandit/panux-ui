import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Announce } from './Announce';

describe('Announce a11y', () => {
  it.each(['polite', 'assertive'] as const)(
    'has zero axe violations (%s, filled)',
    async (politeness) => {
      const { container } = render(<Announce politeness={politeness}>Saved</Announce>);
      expect(container.firstElementChild).toHaveTextContent('Saved');
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(['polite', 'assertive'] as const)(
    'has zero axe violations (%s, empty)',
    async (politeness) => {
      const { container } = render(<Announce politeness={politeness}>{''}</Announce>);
      expect(container.firstElementChild).toBeEmptyDOMElement();
      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
