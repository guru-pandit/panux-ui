import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { PageHeaderControls } from './PageHeaderControls';

/**
 * Zero-axe-violations gate for the per-page status badge + Source/Recipe/
 * Storybook link row — same-pass sibling of ComponentsIndex.a11y.test.tsx,
 * which already had one; this component didn't (Phase 2 (Typography) Step 0
 * review fix pass finding). CLAUDE.md's Accessibility section holds every
 * documented state to the same zero-violation bar, not just the default
 * render — see docs-page-pattern.md §3.1 for what this component replaces.
 */
describe('PageHeaderControls a11y', () => {
  it('has zero axe violations with every control present (badge + all three links)', async () => {
    const { container } = render(
      <PageHeaderControls
        status="stable"
        source="https://example.com/source"
        recipe="https://example.com/recipe"
        storybook="https://example.com/storybook"
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in the status-only state (badge, no links)', async () => {
    const { container } = render(<PageHeaderControls status="experimental" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in the links-only state (no badge)', async () => {
    const { container } = render(
      <PageHeaderControls source="https://example.com/source" recipe="https://example.com/recipe" />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // Not run through axe: with every prop absent, PageHeaderControls renders
  // `null` (see PageHeaderControls.tsx and the "renders nothing when every
  // prop is absent" case in PageHeaderControls.test.tsx) — an empty
  // `container` has no elements for axe to scan, so a call here would only
  // assert on an empty result set, not exercise anything meaningful.
});
