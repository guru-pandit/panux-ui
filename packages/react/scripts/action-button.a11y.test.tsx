import { ActionButton } from '@panux-ui/core/action-button';
import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';

/**
 * Axe gate for `@panux-ui/core/action-button`. It lives in packages/react
 * because `jest-axe` is a devDependency of this package only, and `@panux-ui/core`
 * is already one of its dependencies (it resolves the built `dist` entry, so this
 * also checks the published subpath). jsdom has no layout engine, so axe's
 * `color-contrast` rule never runs here (same caveat as the component a11y
 * tests); the primitive ships no colours, and contrast belongs to the styled
 * Button that wraps it. Every state below is a structural check.
 */
describe('ActionButton a11y (@panux-ui/core/action-button)', () => {
  it.each(['idle', 'pending', 'success', 'error'] as const)(
    'has zero axe violations in the %s state',
    async (state) => {
      const { container } = render(
        <ActionButton state={state} pendingLabel="Saving" successLabel="Saved" errorLabel="Failed">
          Save
        </ActionButton>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations when disabled', async () => {
    const { container } = render(<ActionButton disabled>Save</ActionButton>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations when pending and disabled', async () => {
    const { container } = render(
      <ActionButton state="pending" disabled>
        Save
      </ActionButton>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations as an asChild link (idle, pending and disabled)', async () => {
    const { container } = render(
      <>
        <ActionButton asChild>
          <a href="/docs">Docs</a>
        </ActionButton>
        <ActionButton asChild state="pending">
          <a href="/docs">Docs pending</a>
        </ActionButton>
        <ActionButton asChild disabled>
          <a href="/docs">Docs disabled</a>
        </ActionButton>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with the announcer region present', async () => {
    const { container } = render(
      <ActionButton state="success" successLabel="Saved">
        Save
      </ActionButton>,
    );
    expect(await axe(document.body)).toHaveNoViolations();
    expect(container).toBeInTheDocument();
  });
});
