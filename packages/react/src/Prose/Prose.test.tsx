import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Prose, type ProseProps } from './Prose';
import { proseRecipe } from './Prose.css';

const { size: sizeClasses, measure: measureClasses } = proseRecipe.classNames.variants;

/**
 * jsdom has no cascade for the descendant selectors `Prose` emits, so nothing
 * here asserts how the content LOOKS; that is proven by the real-build guards in
 * `../../scripts/verify-css-scoping.test.ts`, the Storybook reference rendering
 * and `/e2e-qa` computed styles. These tests pin the component's own contract:
 * the element, the classes, ref and prop forwarding, asChild, and that Prose
 * leaves its children and the DOM alone.
 */

describe('Prose element and classes', () => {
  it('renders a div by default, carrying the recipe base class and the default size and measure steps', () => {
    render(<Prose data-testid="p">hello</Prose>);
    const el = screen.getByTestId('p');
    expect(el.tagName).toBe('DIV');
    expect(el.className).toBe(proseRecipe());
    expect(el.classList.contains(proseRecipe.classNames.base)).toBe(true);
    expect(el.classList.contains(sizeClasses.md)).toBe(true);
    expect(el.classList.contains(measureClasses.default)).toBe(true);
  });

  it.each(['article', 'section'] as const)('as="%s" renders that element', (as) => {
    render(
      <Prose as={as} data-testid="p">
        x
      </Prose>,
    );
    expect(screen.getByTestId('p').tagName).toBe(as.toUpperCase());
  });

  it.each(['md', 'lg'] as const)('size="%s" applies exactly that size step class', (size) => {
    render(
      <Prose size={size} data-testid="p">
        x
      </Prose>,
    );
    const el = screen.getByTestId('p');
    for (const [step, className] of Object.entries(sizeClasses)) {
      expect(el.classList.contains(className), `size ${step}`).toBe(step === size);
    }
  });

  it.each(['narrow', 'default', 'wide', 'none'] as const)(
    'measure="%s" applies exactly that measure step class',
    (measure) => {
      render(
        <Prose measure={measure} data-testid="p">
          x
        </Prose>,
      );
      const el = screen.getByTestId('p');
      for (const [step, className] of Object.entries(measureClasses)) {
        expect(el.classList.contains(className), `measure ${step}`).toBe(step === measure);
      }
    },
  );

  it('does not move the defaults out of the recipe: no size or measure given equals explicit md and default', () => {
    render(
      <>
        <Prose data-testid="a">x</Prose>
        <Prose size="md" measure="default" data-testid="b">
          x
        </Prose>
      </>,
    );
    expect(screen.getByTestId('a').className).toBe(screen.getByTestId('b').className);
  });

  it('className merge order: recipe class first, consumer className second', () => {
    render(
      <Prose className="mine" data-testid="p">
        x
      </Prose>,
    );
    expect(screen.getByTestId('p').className).toBe(`${proseRecipe()} mine`);
  });
});

describe('Prose children and attributes', () => {
  it('renders its children byte-identical to rendering them alone, with no wrapper element and no rewriting', () => {
    const children = (
      <>
        <h2 id="a">Title</h2>
        <p>
          One <a href="/x">link</a> and <code>code</code>.
        </p>
        <ul>
          <li>a</li>
        </ul>
      </>
    );
    render(<Prose data-testid="p">{children}</Prose>);
    expect(screen.getByTestId('p').innerHTML).toBe(renderToStaticMarkup(children));
  });

  it('adds no element around its children when they are React nodes', () => {
    render(
      <Prose data-testid="p">
        <p data-testid="child">text</p>
      </Prose>,
    );
    expect(screen.getByTestId('child').parentElement).toBe(screen.getByTestId('p'));
    expect(screen.getByTestId('p').children).toHaveLength(1);
  });

  it('emits no data-* attribute of its own', () => {
    const { container } = render(<Prose size="lg" measure="wide">x</Prose>);
    const el = container.firstElementChild as HTMLElement;
    const dataAttributes = Array.from(el.attributes).filter((a) => a.name.startsWith('data-'));
    expect(dataAttributes).toEqual([]);
  });

  it('spreads DOM props onto the element, including a passed-through data-prose-ignore, id, aria-label and handlers', () => {
    let clicked = false;
    render(
      <Prose
        id="doc"
        aria-label="Article body"
        data-prose-ignore=""
        data-testid="p"
        onClick={() => {
          clicked = true;
        }}
      >
        x
      </Prose>,
    );
    const el = screen.getByTestId('p');
    expect(el).toHaveAttribute('id', 'doc');
    expect(el).toHaveAttribute('aria-label', 'Article body');
    expect(el).toHaveAttribute('data-prose-ignore', '');
    el.click();
    expect(clicked).toBe(true);
  });

  it('a consumer style prop reaches the element', () => {
    render(
      <Prose style={{ marginInline: 'auto' }} data-testid="p">
        x
      </Prose>,
    );
    expect(screen.getByTestId('p').style.marginInline).toBe('auto');
  });
});

describe('Prose refs', () => {
  it('forwards a ref to the div', () => {
    const ref = createRef<HTMLElement>();
    render(<Prose ref={ref}>x</Prose>);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });

  it('forwards a ref to the article when as="article"', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Prose as="article" ref={ref}>
        x
      </Prose>,
    );
    expect(ref.current?.tagName).toBe('ARTICLE');
  });

  it('forwards a ref to the asChild child', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Prose asChild ref={ref}>
        <main data-testid="child">x</main>
      </Prose>,
    );
    expect(ref.current).toBe(screen.getByTestId('child'));
  });
});

describe('Prose asChild', () => {
  it('renders the child element with the recipe classes and no wrapper', () => {
    const { container } = render(
      <Prose asChild size="lg">
        <article data-testid="child">x</article>
      </Prose>,
    );
    const child = screen.getByTestId('child');
    expect(container.firstElementChild).toBe(child);
    expect(child.tagName).toBe('ARTICLE');
    expect(child.classList.contains(proseRecipe.classNames.base)).toBe(true);
    expect(child.classList.contains(sizeClasses.lg)).toBe(true);
  });

  it('asChild takes priority over `as`', () => {
    render(
      <Prose asChild as="section">
        <aside data-testid="child">x</aside>
      </Prose>,
    );
    expect(screen.getByTestId('child').tagName).toBe('ASIDE');
  });

  it('asChild: className order is recipe, then consumer, then child', () => {
    render(
      <Prose asChild className="consumer">
        <div className="child" data-testid="child">
          x
        </div>
      </Prose>,
    );
    expect(screen.getByTestId('child').className).toBe(`${proseRecipe()} consumer child`);
  });
});

// ---------------------------------------------------------------------------
// Independent test review: gap tests.
// ---------------------------------------------------------------------------

describe('Prose public surface', () => {
  // Survived: removing `Prose` from the package barrel. Nothing imported it from
  // `../index`, so only the subpath export was covered.
  it('is exported from the package barrel, as the same component the subpath entry exports', async () => {
    const barrel = await import('../index');
    expect(barrel.Prose).toBe(Prose);
  });

  it('does not leak size, measure, as or asChild onto the DOM node as attributes', () => {
    const { container } = render(
      <Prose size="lg" measure="wide" as="article">
        x
      </Prose>,
    );
    const el = container.firstElementChild as HTMLElement;
    const names = Array.from(el.attributes).map((attribute) => attribute.name);
    expect(names).toEqual(['class']);
  });

  it('does not leak asChild-only props onto the child either', () => {
    const { container } = render(
      <Prose asChild size="lg" measure="narrow" as="section">
        <main>x</main>
      </Prose>,
    );
    const el = container.firstElementChild as HTMLElement;
    expect(Array.from(el.attributes).map((attribute) => attribute.name)).toEqual(['class']);
  });

  it.each([undefined, ''])('className=%j adds no stray token and no literal "undefined" to the class list', (className) => {
    const { container } = render(<Prose className={className}>x</Prose>);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toBe(proseRecipe());
    expect(el.className).not.toMatch(/undefined|null/);
  });

  it('a consumer className and an inline style coexist with the recipe classes without replacing them', () => {
    render(
      <Prose className="a b" style={{ color: 'red' }} data-testid="p">
        x
      </Prose>,
    );
    const el = screen.getByTestId('p');
    expect(el.classList.contains(proseRecipe.classNames.base)).toBe(true);
    expect(el.classList.contains('a')).toBe(true);
    expect(el.classList.contains('b')).toBe(true);
    expect(el.style.color).toBe('red');
  });

  it('merges a consumer onClick on the asChild child with the one passed to Prose (child handler still runs)', () => {
    const order: string[] = [];
    render(
      <Prose asChild onClick={() => order.push('prose')}>
        <article data-testid="c" onClick={() => order.push('child')}>
          x
        </article>
      </Prose>,
    );
    screen.getByTestId('c').click();
    expect(order.sort()).toEqual(['child', 'prose']);
  });

  it('renders with no children without throwing', () => {
    const { container } = render(<Prose />);
    expect(container.firstElementChild?.childNodes).toHaveLength(0);
  });

  it('has a display name that shows in React DevTools', () => {
    expect(Prose.displayName ?? (Prose as unknown as { render: { name: string } }).render.name).toBe('Prose');
  });
});

describe('Prose prop types', () => {
  it('as, size and measure are exactly the documented unions', () => {
    expectTypeOf<NonNullable<ProseProps['as']>>().toEqualTypeOf<'div' | 'article' | 'section'>();
    expectTypeOf<NonNullable<ProseProps['size']>>().toEqualTypeOf<'md' | 'lg'>();
    expectTypeOf<NonNullable<ProseProps['measure']>>().toEqualTypeOf<
      'narrow' | 'default' | 'wide' | 'none'
    >();
  });

  // These run under `pnpm typecheck` (tsc includes test files); at runtime they only
  // prove the elements still render. A `@ts-expect-error` that stops erroring fails the typecheck.
  it('rejects a value outside a union and every prop the component deliberately does not have', () => {
    const elements = [
      // @ts-expect-error -- `as` is div, article or section; any other element goes through asChild
      <Prose key="as" as="span">x</Prose>,
      // @ts-expect-error -- size has no sm step
      <Prose key="size" size="sm">x</Prose>,
      // @ts-expect-error -- measure has no medium step
      <Prose key="measure" measure="medium">x</Prose>,
      // @ts-expect-error -- no colorScheme
      <Prose key="cs" colorScheme="accent">x</Prose>,
      // @ts-expect-error -- no variant
      <Prose key="variant" variant="subtle">x</Prose>,
      // @ts-expect-error -- no radius
      <Prose key="radius" radius="md">x</Prose>,
      // @ts-expect-error -- no truncate
      <Prose key="truncate" truncate>x</Prose>,
      // @ts-expect-error -- no raw-HTML prop
      <Prose key="html" html="<p>x</p>">x</Prose>,
    ];
    expect(elements).toHaveLength(8);
  });
});
