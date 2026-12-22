import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Button } from '../Button/Button';
import { Icon } from './Icon';

/**
 * jsdom has no layout engine, so axe's `color-contrast` rule does not run: these
 * assertions prove each documented state renders with no structural violation. An
 * Icon is `currentColor`, so its contrast is that of the text around it.
 */
const path = <path d="M5 12h14" />;
const sizes = ['inherit', 'sm', 'md', 'lg'] as const;

describe('Icon a11y', () => {
  it.each(sizes)('decorative, size="%s": zero axe violations', async (size) => {
    const { container } = render(
      <p>
        Text <Icon size={size}>{path}</Icon>
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(sizes)('labelled, size="%s": zero axe violations', async (size) => {
    const { container } = render(
      <p>
        Text{' '}
        <Icon size={size} label="Add">
          {path}
        </Icon>
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('inside a named Button: zero axe violations', async () => {
    const { container } = render(
      <Button>
        <Icon>{path}</Icon>
        Save
      </Button>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('labelled inside a plain span: zero axe violations', async () => {
    const { container } = render(
      <span>
        <Icon label="Warning">{path}</Icon>
      </span>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('mirrored, asChild with a label: zero axe violations', async () => {
    const { container } = render(
      <div dir="rtl">
        <Icon asChild mirror label="Next">
          <svg>{path}</svg>
        </Icon>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Icon a11y: asChild and size states', () => {
  it.each(['inherit', 'sm', 'md', 'lg'] as const)(
    'size="%s" labelled and decorative',
    async (size) => {
      const { container } = render(
        <p>
          <Icon size={size}>
            <path d="M5 12h14" />
          </Icon>
          <Icon size={size} label="Add">
            <path d="M5 12h14" />
          </Icon>
        </p>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('a labelled asChild svg and a mirrored icon', async () => {
    const { container } = render(
      <div dir="rtl">
        <Icon asChild label="Next" mirror>
          <svg>
            <path d="M5 12h14" />
          </svg>
        </Icon>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
