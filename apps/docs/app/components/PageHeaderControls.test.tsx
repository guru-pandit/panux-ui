import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageHeaderControls } from './PageHeaderControls';

/**
 * Coverage for the per-page status badge + Source/Recipe/Storybook link row
 * — no test file existed for this component before this pass (Phase 2
 * (Typography) Step 0 review fix pass finding). See docs-page-pattern.md
 * §3.1 for what this component replaces.
 */
describe('PageHeaderControls', () => {
  it('renders nothing when every prop is absent', () => {
    const { container } = render(<PageHeaderControls />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each(['stable', 'beta', 'experimental'] as const)('renders the "%s" status badge with correct text', (status) => {
    render(<PageHeaderControls status={status} />);
    const badge = screen.getByText(status);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute('data-status', status);
  });

  it('renders no badge when `status` is absent but another prop is present', () => {
    render(<PageHeaderControls source="https://example.com/source" />);
    expect(screen.queryByText(/stable|beta|experimental/)).not.toBeInTheDocument();
  });

  it('renders the Source link with the given href when `source` is set', () => {
    render(<PageHeaderControls source="https://example.com/source" />);
    const link = screen.getByRole('link', { name: 'Source' });
    expect(link).toHaveAttribute('href', 'https://example.com/source');
  });

  it('renders no Source link when `source` is absent', () => {
    render(<PageHeaderControls status="stable" />);
    expect(screen.queryByRole('link', { name: 'Source' })).not.toBeInTheDocument();
  });

  it('renders the Recipe link with the given href when `recipe` is set', () => {
    render(<PageHeaderControls recipe="https://example.com/recipe" />);
    const link = screen.getByRole('link', { name: 'Recipe' });
    expect(link).toHaveAttribute('href', 'https://example.com/recipe');
  });

  it('renders no Recipe link when `recipe` is absent', () => {
    render(<PageHeaderControls status="stable" />);
    expect(screen.queryByRole('link', { name: 'Recipe' })).not.toBeInTheDocument();
  });

  it('renders the Storybook link with the given href when `storybook` is set', () => {
    render(<PageHeaderControls storybook="https://example.com/storybook" />);
    const link = screen.getByRole('link', { name: 'Storybook' });
    expect(link).toHaveAttribute('href', 'https://example.com/storybook');
  });

  it('renders no Storybook link when `storybook` is absent', () => {
    render(<PageHeaderControls status="stable" />);
    expect(screen.queryByRole('link', { name: 'Storybook' })).not.toBeInTheDocument();
  });

  it('renders every external link with target="_blank" and rel="noopener noreferrer"', () => {
    render(
      <PageHeaderControls
        source="https://example.com/source"
        recipe="https://example.com/recipe"
        storybook="https://example.com/storybook"
      />,
    );
    for (const name of ['Source', 'Recipe', 'Storybook']) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('renders all four controls together when every prop is set', () => {
    render(
      <PageHeaderControls
        status="beta"
        source="https://example.com/source"
        recipe="https://example.com/recipe"
        storybook="https://example.com/storybook"
      />,
    );
    expect(screen.getByText('beta')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Source' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Recipe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Storybook' })).toBeInTheDocument();
  });
});
