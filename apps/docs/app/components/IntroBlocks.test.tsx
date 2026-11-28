import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { deriveFacts, loadFacts } from '../_landing/facts';
import type { ComponentRegistryEntry } from '../../lib/component-registry';
import { BuiltInventory, SectionCard, SectionCards, Step, Steps } from './IntroBlocks';

const entry = (
  slug: string,
  category: ComponentRegistryEntry['category'],
): ComponentRegistryEntry => ({ slug, name: slug.toUpperCase(), category, description: '' });

describe('Steps', () => {
  it('renders a real ordered list with one list item per step', () => {
    render(
      <Steps>
        <Step>
          <p>Install</p>
        </Step>
        <Step>
          <p>Import</p>
        </Step>
      </Steps>,
    );
    const list = screen.getByRole('list');
    expect(list.tagName).toBe('OL');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Install').closest('li')).not.toBeNull();
  });

  it('puts no numeral text in the DOM: the list itself carries the numbering', () => {
    const { container } = render(
      <Steps>
        <Step>
          <p>Only</p>
        </Step>
      </Steps>,
    );
    expect(container.textContent).toBe('Only');
  });
});

describe('SectionCards', () => {
  it('makes the whole card one link whose name is its title and text', () => {
    render(
      <SectionCards>
        <SectionCard href="/docs/styling" title="Styling">
          Three ways to change a component.
        </SectionCard>
        <SectionCard href="/docs/theming" title="Theming">
          Modes and tokens.
        </SectionCard>
      </SectionCards>,
    );
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute('href', '/docs/styling');
    expect(links[0]).toHaveAccessibleName('Styling Three ways to change a component.');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('hides the decorative arrow from assistive technology', () => {
    const { container } = render(
      <SectionCards>
        <SectionCard href="/x" title="X">
          Text
        </SectionCard>
      </SectionCards>,
    );
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('BuiltInventory', () => {
  const facts = deriveFacts({
    registry: [entry('a', 'Layout'), entry('b', 'Layout'), entry('c', 'Buttons')],
    spec: { components: [] },
    budgets: {},
  });

  it('states the count and categories from the facts it is given', () => {
    render(<BuiltInventory facts={facts} />);
    expect(
      screen.getByText(/3 components are built and documented today, in 2 categories/),
    ).toBeInTheDocument();
  });

  it('lists each component as a link to its docs page, grouped by category', () => {
    render(<BuiltInventory facts={facts} />);
    expect(screen.getByRole('link', { name: 'A' })).toHaveAttribute('href', '/docs/components/a');
    expect(screen.getByRole('link', { name: 'C' })).toHaveAttribute('href', '/docs/components/c');
    const text = document.body.textContent ?? '';
    expect(text).toMatch(/Layout\s*2\s*components/);
    expect(text).toMatch(/Buttons\s*1\s*component(?!s)/);
  });

  it('uses the singular for one component in one category', () => {
    render(
      <BuiltInventory
        facts={deriveFacts({
          registry: [entry('a', 'Layout')],
          spec: { components: [] },
          budgets: {},
        })}
      />,
    );
    expect(
      screen.getByText(/1 component is built and documented today, in 1 category/),
    ).toBeInTheDocument();
  });

  it('renders no tile for a category the registry has no entry for (Forms before its first component)', () => {
    render(<BuiltInventory facts={facts} />);
    expect(screen.queryByText(/Forms/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0);
  });

  it('renders a Forms tile once an entry carries the category', () => {
    render(
      <BuiltInventory
        facts={deriveFacts({
          registry: [entry('a', 'Layout'), entry('i', 'Forms')],
          spec: { components: [] },
          budgets: {},
        })}
      />,
    );
    expect(document.body.textContent).toMatch(/Forms\s*1\s*component(?!s)/);
  });

  it('derives from the real registry when no facts are passed', () => {
    const real = loadFacts();
    render(<BuiltInventory />);
    expect(
      screen.getByText(new RegExp(`^${real.componentCount} components are built`)),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(real.componentCount);
  });
});
