import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { ComponentsIndex } from './ComponentsIndex';

/**
 * Zero-axe-violations gate for the `/docs/components` index — a new
 * client-side interactive surface (search + category filter + card grid)
 * that shipped with no a11y test in this pass. `docs-page-pattern.md` and
 * CLAUDE.md's Accessibility section hold the docs site to the same
 * zero-violation bar as the component library itself, across every
 * documented state, not just the default render.
 */
describe('ComponentsIndex a11y', () => {
  it('has zero axe violations in the default (all components, no query) state', async () => {
    const { container } = render(<ComponentsIndex />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in the "no results" empty state', async () => {
    const user = userEvent.setup();
    const { container } = render(<ComponentsIndex />);
    await user.type(container.querySelector('input[type="search"]')!, 'zzz-does-not-exist-zzz');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with a category filter applied', async () => {
    const user = userEvent.setup();
    const { container } = render(<ComponentsIndex />);
    const select = container.querySelector('select')!;
    await user.selectOptions(select, 'Typography');
    expect(await axe(container)).toHaveNoViolations();
  });
});
