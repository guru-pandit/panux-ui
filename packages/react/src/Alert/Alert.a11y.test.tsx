import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { STATUSES } from '../styles/statusScheme';
import { Alert } from './Alert';

/**
 * jsdom has no layout engine, so axe's `color-contrast` rule does not run: these assertions prove each
 * documented state renders with no structural violation (no live role by default, a named close button, a
 * decorative glyph). The paint contrast is gated by the token rows in `colors.feedback.test.ts`.
 */
const variants = ['subtle', 'solid', 'outline'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg'] as const;

const full = (props: React.ComponentProps<typeof Alert.Root> = {}) => (
  <Alert.Root {...props}>
    <Alert.Icon />
    <Alert.Title>Heading text</Alert.Title>
    <Alert.Description>Some detail about what happened.</Alert.Description>
  </Alert.Root>
);

describe('Alert a11y', () => {
  for (const status of STATUSES) {
    for (const variant of variants) {
      it(`status="${status}" variant="${variant}": zero axe violations`, async () => {
        const { container } = render(full({ status, variant }));
        expect(await axe(container)).toHaveNoViolations();
      });
    }
  }

  it.each(sizes)('size="%s": zero axe violations', async (size) => {
    const { container } = render(full({ size }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(radii)('radius="%s": zero axe violations', async (radius) => {
    const { container } = render(full({ radius }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('dismissible: zero axe violations', async () => {
    const { container } = render(
      <Alert.Root status="success">
        <Alert.Icon />
        <Alert.Title>Saved</Alert.Title>
        <Alert.CloseButton label="Dismiss" onDismiss={() => {}} />
      </Alert.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('role="alert" and role="status": zero axe violations', async () => {
    const { container } = render(
      <div>
        <Alert.Root status="error" role="alert">
          <Alert.Icon />
          <Alert.Title>Failed</Alert.Title>
        </Alert.Root>
        <Alert.Root status="info" role="status">
          <Alert.Title>Heads up</Alert.Title>
        </Alert.Root>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('title only and description only: zero axe violations', async () => {
    const { container } = render(
      <div>
        <Alert.Root>
          <Alert.Title>Title only</Alert.Title>
        </Alert.Root>
        <Alert.Root>
          <Alert.Description>Description only</Alert.Description>
        </Alert.Root>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('a heading title through asChild: zero axe violations', async () => {
    const { container } = render(
      <main>
        <h1>Page</h1>
        <Alert.Root>
          <Alert.Title asChild>
            <h2>Section alert</h2>
          </Alert.Title>
        </Alert.Root>
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('a custom icon and no icon: zero axe violations', async () => {
    const { container } = render(
      <div>
        <Alert.Root>
          <Alert.Icon>
            <svg viewBox="0 0 16 16" focusable="false">
              <path d="M2 2h12v12H2z" />
            </svg>
          </Alert.Icon>
          <Alert.Title>Custom icon</Alert.Title>
        </Alert.Root>
        <Alert.Root>
          <Alert.Title>No icon</Alert.Title>
        </Alert.Root>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['light', 'dark', 'contrast'] as const)(
    'inside data-theme="%s": zero axe violations',
    async (theme) => {
      const { container } = render(
        <div className="panux-ui-theme" data-theme={theme}>
          {full({ status: 'warning', variant: 'solid' })}
        </div>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
