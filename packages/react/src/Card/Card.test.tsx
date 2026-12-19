import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Card,
  CardBody,
  CardDescription,
  CardFooter,
  CardHeader,
  CardRoot,
  CardTitle,
} from './Card';
import {
  cardBodyRecipe,
  cardDescriptionRecipe,
  cardFooterRecipe,
  cardHeaderRecipe,
  cardRootRecipe,
  cardTitleRecipe,
} from './Card.css';
import * as barrel from '../index';

const sample = (
  <Card.Root data-testid="root">
    <Card.Header data-testid="header">
      <Card.Title>Title</Card.Title>
      <Card.Description>About it</Card.Description>
    </Card.Header>
    <Card.Body data-testid="body">Body</Card.Body>
    <Card.Footer data-testid="footer">Footer</Card.Footer>
  </Card.Root>
);

describe('Card structure', () => {
  it('renders div, div, h3, p, div and div with the recipe classes', () => {
    render(sample);
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('DIV');
    expect(root).toHaveClass(cardRootRecipe());
    expect(screen.getByTestId('header').tagName).toBe('DIV');
    expect(screen.getByTestId('header')).toHaveClass(cardHeaderRecipe());
    const title = screen.getByRole('heading', { level: 3, name: 'Title' });
    expect(title).toHaveClass(cardTitleRecipe());
    expect(screen.getByText('About it').tagName).toBe('P');
    expect(screen.getByText('About it')).toHaveClass(cardDescriptionRecipe());
    expect(screen.getByTestId('body')).toHaveClass(cardBodyRecipe());
    expect(screen.getByTestId('footer')).toHaveClass(cardFooterRecipe());
  });

  it('is exported from the barrel, with the parts under both names', () => {
    expect(barrel.Card).toBe(Card);
    expect(barrel.CardRoot).toBe(CardRoot);
    expect(Card.Header).toBe(CardHeader);
    expect(Card.Title).toBe(CardTitle);
    expect(Card.Description).toBe(CardDescription);
    expect(Card.Body).toBe(CardBody);
    expect(Card.Footer).toBe(CardFooter);
  });

  it('merges a consumer className after the recipe class on every part', () => {
    render(
      <Card.Root className="r" data-testid="root">
        <Card.Header className="h" data-testid="header">
          <Card.Title className="t">T</Card.Title>
          <Card.Description className="d">D</Card.Description>
        </Card.Header>
        <Card.Body className="b" data-testid="body" />
        <Card.Footer className="f" data-testid="footer" />
      </Card.Root>,
    );
    expect(screen.getByTestId('root')).toHaveClass('r', cardRootRecipe());
    expect(screen.getByTestId('header')).toHaveClass('h', cardHeaderRecipe());
    expect(screen.getByText('T')).toHaveClass('t', cardTitleRecipe());
    expect(screen.getByText('D')).toHaveClass('d', cardDescriptionRecipe());
    expect(screen.getByTestId('body')).toHaveClass('b', cardBodyRecipe());
    expect(screen.getByTestId('footer')).toHaveClass('f', cardFooterRecipe());
  });

  it('spreads DOM props and data attributes on every part', () => {
    render(
      <Card.Root id="r" aria-label="Plan" data-testid="root">
        <Card.Header id="h" lang="de">
          <Card.Title id="t" title="x">
            T
          </Card.Title>
          <Card.Description id="d" data-x="1">
            D
          </Card.Description>
        </Card.Header>
        <Card.Body id="b" />
        <Card.Footer id="f" />
      </Card.Root>,
    );
    expect(screen.getByTestId('root')).toHaveAttribute('id', 'r');
    expect(screen.getByTestId('root')).toHaveAttribute('aria-label', 'Plan');
    expect(screen.getByText('T')).toHaveAttribute('title', 'x');
    expect(screen.getByText('D')).toHaveAttribute('data-x', '1');
    expect(screen.getByText('T').parentElement).toHaveAttribute('lang', 'de');
    for (const id of ['h', 'b', 'f']) expect(document.getElementById(id)).not.toBeNull();
  });
});

describe('Card axes and data attributes', () => {
  it('has no data attribute by default and no data-state', () => {
    render(sample);
    const names = screen
      .getByTestId('root')
      .getAttributeNames()
      .filter((n) => n.startsWith('data-') && n !== 'data-testid');
    expect(names).toEqual([]);
  });

  it.each(['outline', 'subtle', 'elevated'] as const)(
    'variant="%s" adds its recipe class',
    (variant) => {
      render(<Card.Root variant={variant} data-testid="root" />);
      expect(screen.getByTestId('root')).toHaveClass(cardRootRecipe({ variant }));
    },
  );

  it.each(['sm', 'md', 'lg'] as const)('size="%s" adds its recipe class', (size) => {
    render(<Card.Root size={size} data-testid="root" />);
    expect(screen.getByTestId('root')).toHaveClass(cardRootRecipe({ size }));
  });

  it.each(['none', 'sm', 'md', 'lg', 'full'] as const)(
    'radius="%s" adds its recipe class',
    (radius) => {
      render(<Card.Root radius={radius} data-testid="root" />);
      expect(screen.getByTestId('root')).toHaveClass(cardRootRecipe({ radius }));
    },
  );

  it('interactive sets an empty data-interactive attribute, and false or absent sets none', () => {
    const { rerender } = render(<Card.Root interactive data-testid="root" />);
    expect(screen.getByTestId('root')).toHaveAttribute('data-interactive', '');
    rerender(<Card.Root interactive={false} data-testid="root" />);
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-interactive');
  });
});

describe('Card refs', () => {
  it('forwards a ref to every part element', () => {
    const root = createRef<HTMLDivElement>();
    const header = createRef<HTMLDivElement>();
    const title = createRef<HTMLHeadingElement>();
    const description = createRef<HTMLParagraphElement>();
    const body = createRef<HTMLDivElement>();
    const footer = createRef<HTMLDivElement>();
    render(
      <Card.Root ref={root}>
        <Card.Header ref={header}>
          <Card.Title ref={title}>T</Card.Title>
          <Card.Description ref={description}>D</Card.Description>
        </Card.Header>
        <Card.Body ref={body} />
        <Card.Footer ref={footer} />
      </Card.Root>,
    );
    expect(root.current?.tagName).toBe('DIV');
    expect(header.current?.tagName).toBe('DIV');
    expect(title.current?.tagName).toBe('H3');
    expect(description.current?.tagName).toBe('P');
    expect(body.current?.tagName).toBe('DIV');
    expect(footer.current?.tagName).toBe('DIV');
  });
});

describe('Card asChild', () => {
  it('every part renders onto its child, keeping classes, props and the ref', () => {
    const ref = createRef<HTMLHeadingElement>();
    render(
      <Card.Root asChild interactive variant="elevated">
        <article data-testid="root" className="child">
          <Card.Header asChild>
            <header data-testid="header">
              <Card.Title asChild ref={ref} className="mine">
                <h2 data-testid="title">T</h2>
              </Card.Title>
              <Card.Description asChild>
                <span data-testid="desc">D</span>
              </Card.Description>
            </header>
          </Card.Header>
          <Card.Body asChild>
            <section data-testid="body">B</section>
          </Card.Body>
          <Card.Footer asChild>
            <footer data-testid="footer">F</footer>
          </Card.Footer>
        </article>
      </Card.Root>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root).toHaveClass('child', cardRootRecipe({ variant: 'elevated' }));
    expect(root).toHaveAttribute('data-interactive', '');
    expect(screen.getByTestId('header').tagName).toBe('HEADER');
    expect(screen.getByTestId('header')).toHaveClass(cardHeaderRecipe());
    const title = screen.getByTestId('title');
    expect(title.tagName).toBe('H2');
    expect(title).toHaveClass('mine', cardTitleRecipe());
    expect(ref.current).toBe(title);
    expect(screen.getByTestId('desc')).toHaveClass(cardDescriptionRecipe());
    expect(screen.getByTestId('body').tagName).toBe('SECTION');
    expect(screen.getByTestId('footer').tagName).toBe('FOOTER');
  });
});

describe('Card interactive (the link is a child of Title)', () => {
  it('keeps the heading role with the link inside it', () => {
    render(
      <Card.Root interactive>
        <Card.Header>
          <Card.Title>
            <a href="/plans/pro">Pro plan</a>
          </Card.Title>
        </Card.Header>
      </Card.Root>,
    );
    const heading = screen.getByRole('heading', { level: 3 });
    const link = screen.getByRole('link', { name: 'Pro plan' });
    expect(heading).toContainElement(link);
  });

  it('Tab reaches the title link and then a nested button, in source order', async () => {
    const user = userEvent.setup();
    render(
      <Card.Root interactive>
        <Card.Header>
          <Card.Title>
            <a href="/x">Open</a>
          </Card.Title>
        </Card.Header>
        <Card.Footer>
          <button type="button">Save</button>
        </Card.Footer>
      </Card.Root>,
    );
    await user.tab();
    expect(screen.getByRole('link', { name: 'Open' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('Enter on the title button activates it, and the nested button activates on its own', async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    const save = vi.fn();
    render(
      <Card.Root interactive>
        <Card.Header>
          <Card.Title>
            <button type="button" onClick={open}>
              Open
            </button>
          </Card.Title>
        </Card.Header>
        <Card.Footer>
          <button type="button" onClick={save}>
            Save
          </button>
        </Card.Footer>
      </Card.Root>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(1);
    await user.tab();
    await user.keyboard(' ');
    expect(save).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe('Card misuse', () => {
  it('parts outside a Root still render with their recipe class and do not throw', () => {
    render(
      <>
        <Card.Header data-testid="h">x</Card.Header>
        <Card.Title>y</Card.Title>
        <Card.Description>z</Card.Description>
        <Card.Body data-testid="b">b</Card.Body>
        <Card.Footer data-testid="f">f</Card.Footer>
      </>,
    );
    expect(screen.getByTestId('h')).toHaveClass(cardHeaderRecipe());
    expect(screen.getByText('y')).toHaveClass(cardTitleRecipe());
    expect(screen.getByText('z')).toHaveClass(cardDescriptionRecipe());
    expect(screen.getByTestId('b')).toHaveClass(cardBodyRecipe());
    expect(screen.getByTestId('f')).toHaveClass(cardFooterRecipe());
  });

  it('a static Card renders no data-interactive even with a link in the Title', () => {
    render(
      <Card.Root data-testid="root">
        <Card.Title>
          <a href="/x">Plain</a>
        </Card.Title>
      </Card.Root>,
    );
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-interactive');
  });
});

describe('Card interactive: heading element and structure the overlay CSS depends on', () => {
  it('Title asChild with another heading level still contains the link, and the heading role and level follow the child', () => {
    render(
      <Card.Root interactive>
        <Card.Title asChild>
          <h2>
            <a href="/x">Open</a>
          </h2>
        </Card.Title>
      </Card.Root>,
    );
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toContainElement(screen.getByRole('link', { name: 'Open' }));
    expect(heading).toHaveClass(cardTitleRecipe());
  });

  it('the title link is a descendant of the Title and the nested controls sit outside it (the selectors rely on this)', () => {
    render(
      <Card.Root interactive>
        <Card.Header>
          <Card.Title>
            <a href="/x">Open</a>
          </Card.Title>
        </Card.Header>
        <Card.Body>
          <a href="/y">Docs</a>
        </Card.Body>
        <Card.Footer>
          <button type="button">Save</button>
        </Card.Footer>
      </Card.Root>,
    );
    const heading = screen.getByRole('heading', { level: 3 });
    expect(heading).toContainElement(screen.getByRole('link', { name: 'Open' }));
    expect(heading).not.toContainElement(screen.getByRole('link', { name: 'Docs' }));
    expect(heading).not.toContainElement(screen.getByRole('button', { name: 'Save' }));
  });

  it('Footer is a plain last child: the Card does not reorder or wrap its parts', () => {
    render(sample);
    const kids = Array.from(screen.getByTestId('root').children).map((el) =>
      el.getAttribute('data-testid'),
    );
    expect(kids).toEqual(['header', 'body', 'footer']);
  });

  it('interactive and a consumer data-interactive prop: the consumer value wins (spread last)', () => {
    render(<Card.Root interactive data-interactive="custom" data-testid="root" />);
    expect(screen.getByTestId('root')).toHaveAttribute('data-interactive', 'custom');
  });
});
