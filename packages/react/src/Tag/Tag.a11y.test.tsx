import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Tag } from './Tag';

/**
 * jsdom has no layout engine, so axe-core's `color-contrast` rule does not run under
 * jest-axe: these assertions prove each documented state renders with no structural
 * violation. The contrast of every scheme x variant pairing and of the focus ring is
 * gated numerically in `packages/tokens/src/primitives/colors.dataDisplay.test.ts`
 * (light, dark and contrast).
 */
const variants = ['solid', 'subtle', 'outline'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const combos = variants.flatMap((v) => schemes.map((s) => [v, s] as const));

describe('Tag a11y', () => {
  it.each(combos)(
    'has zero axe violations: variant="%s" colorScheme="%s"',
    async (variant, scheme) => {
      const { container } = render(
        <p>
          <Tag.Root variant={variant} colorScheme={scheme}>
            <Tag.Label>Design</Tag.Label>
          </Tag.Root>
        </p>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(combos)('removable: variant="%s" colorScheme="%s"', async (variant, scheme) => {
    const { container } = render(
      <Tag.Root variant={variant} colorScheme={scheme}>
        <Tag.Label>Design</Tag.Label>
        <Tag.RemoveButton label="Remove Design" />
      </Tag.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['sm', 'md', 'lg'] as const)('size="%s" with a disabled remove button', async (size) => {
    const { container } = render(
      <Tag.Root size={size}>
        <Tag.Label>Locked</Tag.Label>
        <Tag.RemoveButton label="Remove Locked" disabled />
      </Tag.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // jsdom cannot measure colour contrast, so axe's color-contrast rule does not run here: the dim that
  // failed it in a real browser (ISSUE-D2-2) is pinned absent by the CSS guard (rule "has") and the Tag.css
  // source pins. This run checks the disabled markup in every variant and scheme for the other rules.
  it.each(['solid', 'subtle', 'outline'] as const)(
    'variant="%s" with a disabled remove button, every scheme (the Disabled demo markup)',
    async (variant) => {
      const { container } = render(
        <div>
          {(['accent', 'neutral', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
            <Tag.Root key={colorScheme} variant={variant} colorScheme={colorScheme}>
              <Tag.Label>Locked</Tag.Label>
              <Tag.RemoveButton label={`Remove ${colorScheme}`} disabled />
            </Tag.Root>
          ))}
        </div>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('in a named Group', async () => {
    const { container } = render(
      <Tag.Group aria-label="Selected filters">
        {['a', 'b', 'c'].map((n) => (
          <Tag.Root key={n}>
            <Tag.Label>{n}</Tag.Label>
            <Tag.RemoveButton label={`Remove ${n}`} />
          </Tag.Root>
        ))}
      </Tag.Group>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('as a list through asChild', async () => {
    const { container } = render(
      <Tag.Group asChild aria-label="Topics">
        <ul>
          <li>
            <Tag.Root>
              <Tag.Label>one</Tag.Label>
            </Tag.Root>
          </li>
        </ul>
      </Tag.Group>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('a link tag through asChild', async () => {
    const { container } = render(
      <Tag.Root asChild variant="outline" colorScheme="accent">
        <a href="/topics/design">
          <Tag.Label>Design</Tag.Label>
        </a>
      </Tag.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('inside a dark and a high-contrast theme container', async () => {
    for (const theme of ['dark', 'contrast']) {
      const { container, unmount } = render(
        <div className="panux-ui-theme" data-theme={theme}>
          <Tag.Root variant="solid" colorScheme="danger">
            <Tag.Label>Failed</Tag.Label>
            <Tag.RemoveButton label="Dismiss Failed" />
          </Tag.Root>
        </div>,
      );
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });
});
