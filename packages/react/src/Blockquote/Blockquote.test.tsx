import { render, screen } from '@testing-library/react';
import { createRef, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  Blockquote,
  BlockquoteCaption,
  BlockquoteContent,
  BlockquoteRoot,
  type BlockquoteRootProps,
} from './Blockquote';
import {
  blockquoteCaptionRecipe,
  blockquoteContentRecipe,
  blockquoteRootRecipe,
} from './Blockquote.css';

function Standard(props: BlockquoteRootProps) {
  return (
    <Blockquote.Root data-testid="root" {...props}>
      <Blockquote.Content data-testid="content">Stay hungry.</Blockquote.Content>
      <Blockquote.Caption data-testid="caption">Steve Jobs</Blockquote.Caption>
    </Blockquote.Root>
  );
}

describe('Blockquote structure and semantics', () => {
  it('renders a figure containing a blockquote and a figcaption', () => {
    render(<Standard />);
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('FIGURE');
    expect(screen.getByTestId('content').tagName).toBe('BLOCKQUOTE');
    expect(screen.getByTestId('caption').tagName).toBe('FIGCAPTION');
    expect(screen.getByTestId('content').parentElement).toBe(root);
    expect(screen.getByTestId('caption').parentElement).toBe(root);
  });

  it('is queryable by the implicit roles "figure" and "blockquote"', () => {
    render(<Standard />);
    expect(screen.getByRole('figure')).toBe(screen.getByTestId('root'));
    expect(screen.getByRole('blockquote')).toBe(screen.getByTestId('content'));
  });

  // jsdom's accessible-name computation (dom-accessibility-api) does not derive
  // a figure's name from its figcaption, so `getByRole('figure', { name })`
  // cannot be asserted here. This test pins the structure browsers use instead
  // (the figcaption is a direct child of the figure) and axe covers validity in
  // Blockquote.a11y.test.tsx; the computed name itself is for the real-browser
  // /e2e-qa pass.
  it('places the figcaption directly inside the figure it captions (structural; jsdom does not compute the figure name)', () => {
    render(<Standard />);
    const caption = screen.getByTestId('caption');
    expect(caption.closest('figure')).toBe(screen.getByRole('figure'));
    expect(caption.parentElement).toBe(screen.getByRole('figure'));
  });

  it('passes cite and lang through to the blockquote element', () => {
    render(
      <Blockquote.Root>
        <Blockquote.Content cite="https://example.com/source" lang="fr" data-testid="content">
          Je pense, donc je suis.
        </Blockquote.Content>
      </Blockquote.Root>,
    );
    const content = screen.getByTestId('content');
    expect(content).toHaveAttribute('cite', 'https://example.com/source');
    expect(content).toHaveAttribute('lang', 'fr');
  });

  it('keeps a caption placed first before the quotation, and last after it (DOM order is preserved)', () => {
    const { unmount } = render(
      <Blockquote.Root data-testid="root">
        <Blockquote.Caption>first</Blockquote.Caption>
        <Blockquote.Content>second</Blockquote.Content>
      </Blockquote.Root>,
    );
    expect(Array.from(screen.getByTestId('root').children).map((el) => el.tagName)).toEqual([
      'FIGCAPTION',
      'BLOCKQUOTE',
    ]);
    unmount();
    render(
      <Blockquote.Root data-testid="root">
        <Blockquote.Content>first</Blockquote.Content>
        <Blockquote.Caption>second</Blockquote.Caption>
      </Blockquote.Root>,
    );
    expect(Array.from(screen.getByTestId('root').children).map((el) => el.tagName)).toEqual([
      'BLOCKQUOTE',
      'FIGCAPTION',
    ]);
  });
});

describe('Blockquote.Root axes', () => {
  it('applies the default recipe classes byte-for-byte on a default instance', () => {
    render(<Standard />);
    expect(screen.getByTestId('root').className).toBe(blockquoteRootRecipe());
  });

  it('default instance matches an explicit variant="rule" colorScheme="neutral" size="md" instance (pins defaultVariants externally)', () => {
    const { unmount } = render(<Standard />);
    const defaultClassName = screen.getByTestId('root').className;
    unmount();
    render(<Standard variant="rule" colorScheme="neutral" size="md" />);
    expect(screen.getByTestId('root').className).toBe(defaultClassName);
  });

  it.each(['rule', 'subtle', 'plain'] as const)('applies the variant="%s" class', (variant) => {
    render(<Standard variant={variant} />);
    expect(screen.getByTestId('root').className).toBe(blockquoteRootRecipe({ variant }));
  });

  it.each(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const)(
    'applies the colorScheme="%s" class',
    (colorScheme) => {
      render(<Standard colorScheme={colorScheme} />);
      expect(screen.getByTestId('root').className).toBe(blockquoteRootRecipe({ colorScheme }));
    },
  );

  it.each(['sm', 'md', 'lg'] as const)('applies the size="%s" class', (size) => {
    render(<Standard size={size} />);
    expect(screen.getByTestId('root').className).toBe(blockquoteRootRecipe({ size }));
  });

  it('the default and the non-default variant, colorScheme and size steps checked here each produce a distinct class list', () => {
    const lists = [
      blockquoteRootRecipe(),
      blockquoteRootRecipe({ variant: 'subtle' }),
      blockquoteRootRecipe({ variant: 'plain' }),
      blockquoteRootRecipe({ colorScheme: 'muted' }),
      blockquoteRootRecipe({ colorScheme: 'danger' }),
      blockquoteRootRecipe({ size: 'sm' }),
      blockquoteRootRecipe({ size: 'lg' }),
    ];
    expect(new Set(lists).size).toBe(lists.length);
  });

  it('never forwards variant, colorScheme or size as raw DOM attributes', () => {
    render(<Standard variant="subtle" colorScheme="danger" size="lg" />);
    const root = screen.getByTestId('root');
    expect(root).not.toHaveAttribute('variant');
    expect(root).not.toHaveAttribute('colorscheme');
    expect(root).not.toHaveAttribute('size');
  });
});

describe('Blockquote part recipes', () => {
  it('Content and Caption carry only their own base recipe class — no axis classes', () => {
    render(<Standard variant="subtle" colorScheme="danger" size="lg" />);
    expect(screen.getByTestId('content').className).toBe(blockquoteContentRecipe());
    expect(screen.getByTestId('caption').className).toBe(blockquoteCaptionRecipe());
  });
});

describe('Blockquote compound shape', () => {
  it('the namespace object has exactly Root, Content and Caption', () => {
    expect(Object.keys(Blockquote).sort()).toEqual(['Caption', 'Content', 'Root']);
  });

  it('the namespace parts are the named part exports', () => {
    expect(Blockquote.Root).toBe(BlockquoteRoot);
    expect(Blockquote.Content).toBe(BlockquoteContent);
    expect(Blockquote.Caption).toBe(BlockquoteCaption);
  });

  it('the namespace object is not callable (no bare Blockquote component)', () => {
    expect(typeof Blockquote).toBe('object');
  });

  it.each([
    ['BlockquoteRoot', BlockquoteRoot],
    ['BlockquoteContent', BlockquoteContent],
    ['BlockquoteCaption', BlockquoteCaption],
  ] as const)('%s keeps its function name and sets no static displayName', (name, Part) => {
    // The props-table generator keys on the function name, so a static
    // displayName would rename the table (see generate-props-tables.mjs).
    expect((Part as { displayName?: string }).displayName).toBeUndefined();
    expect((Part as unknown as { render: { name: string } }).render.name).toBe(name);
  });
});

describe('Blockquote refs', () => {
  it('forwards the Root ref to the figure element', () => {
    const ref = createRef<HTMLElement>();
    render(<Blockquote.Root ref={ref}>x</Blockquote.Root>);
    expect(ref.current?.tagName).toBe('FIGURE');
  });

  it('forwards the Content ref to the blockquote element', () => {
    const ref = createRef<HTMLQuoteElement>();
    render(<Blockquote.Content ref={ref}>x</Blockquote.Content>);
    expect(ref.current?.tagName).toBe('BLOCKQUOTE');
  });

  it('forwards the Caption ref to the figcaption element', () => {
    const ref = createRef<HTMLElement>();
    render(<Blockquote.Caption ref={ref}>x</Blockquote.Caption>);
    expect(ref.current?.tagName).toBe('FIGCAPTION');
  });
});

describe('Blockquote asChild', () => {
  it('Root renders onto the child with no wrapper, class order recipe then consumer then child, ref merged', () => {
    const ref = createRef<HTMLElement>();
    const childRef = createRef<HTMLElement>();
    const { container } = render(
      <Blockquote.Root asChild className="consumer" ref={ref} variant="subtle">
        <section className="child" data-testid="host" ref={childRef}>
          x
        </section>
      </Blockquote.Root>,
    );
    const host = screen.getByTestId('host');
    expect(container.firstElementChild).toBe(host);
    expect(host.tagName).toBe('SECTION');
    expect(host.className).toBe(`${blockquoteRootRecipe({ variant: 'subtle' })} consumer child`);
    expect(ref.current).toBe(host);
    expect(childRef.current).toBe(host);
  });

  it('Content renders onto the child with no wrapper, class order recipe then consumer then child, ref merged', () => {
    const ref = createRef<HTMLQuoteElement>();
    const childRef = createRef<HTMLQuoteElement>();
    const { container } = render(
      <Blockquote.Content asChild className="consumer" ref={ref} cite="https://example.com">
        <q className="child" data-testid="host" ref={childRef}>
          x
        </q>
      </Blockquote.Content>,
    );
    const host = screen.getByTestId('host');
    expect(container.firstElementChild).toBe(host);
    expect(host.className).toBe(`${blockquoteContentRecipe()} consumer child`);
    expect(host).toHaveAttribute('cite', 'https://example.com');
    expect(ref.current).toBe(host);
    expect(childRef.current).toBe(host);
  });

  it('Caption renders onto the child with no wrapper, class order recipe then consumer then child, ref merged', () => {
    const ref = createRef<HTMLElement>();
    const childRef = createRef<HTMLParagraphElement>();
    const { container } = render(
      <Blockquote.Caption asChild className="consumer" ref={ref}>
        <p className="child" data-testid="host" ref={childRef}>
          x
        </p>
      </Blockquote.Caption>,
    );
    const host = screen.getByTestId('host');
    expect(container.firstElementChild).toBe(host);
    expect(host.tagName).toBe('P');
    expect(host.className).toBe(`${blockquoteCaptionRecipe()} consumer child`);
    expect(ref.current).toBe(host);
    expect(childRef.current).toBe(host);
  });
});

describe('Blockquote DOM props and className', () => {
  type AnyPart = ComponentType<Record<string, unknown>>;
  const parts: Array<[string, AnyPart]> = [
    ['Root', Blockquote.Root as unknown as AnyPart],
    ['Content', Blockquote.Content as unknown as AnyPart],
    ['Caption', Blockquote.Caption as unknown as AnyPart],
  ];

  it.each(parts)('%s spreads id, title, lang, aria-*, data-* and handlers', (_name, Part) => {
    const onClick = vi.fn();
    render(
      <Part
        id="x"
        title="a title"
        lang="de"
        aria-label="label"
        data-custom="v"
        onClick={onClick}
        data-testid="part"
      >
        text
      </Part>,
    );
    const el = screen.getByTestId('part');
    expect(el).toHaveAttribute('id', 'x');
    expect(el).toHaveAttribute('title', 'a title');
    expect(el).toHaveAttribute('lang', 'de');
    expect(el).toHaveAttribute('aria-label', 'label');
    expect(el).toHaveAttribute('data-custom', 'v');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('forwards a consumer style prop untouched', () => {
    render(<Standard style={{ color: 'rebeccapurple' }} />);
    expect(screen.getByTestId('root').style.color).toBe('rebeccapurple');
  });

  const recipeClasses: Array<[string, AnyPart, () => string]> = [
    ['Root', Blockquote.Root as unknown as AnyPart, () => blockquoteRootRecipe()],
    ['Content', Blockquote.Content as unknown as AnyPart, () => blockquoteContentRecipe()],
    ['Caption', Blockquote.Caption as unknown as AnyPart, () => blockquoteCaptionRecipe()],
  ];

  it.each(recipeClasses)(
    'className merge order on %s: recipe class first, consumer className second',
    (_name, Part, recipeClass) => {
      render(
        <Part className="consumer-class" data-testid="part">
          x
        </Part>,
      );
      expect(screen.getByTestId('part').className).toBe(`${recipeClass()} consumer-class`);
    },
  );

  it('emits no data-* attribute of its own on any part', () => {
    render(<Standard variant="subtle" colorScheme="danger" size="lg" />);
    for (const id of ['root', 'content', 'caption']) {
      const own = Array.from(screen.getByTestId(id).attributes)
        .map((attr) => attr.name)
        .filter((name) => name.startsWith('data-') && name !== 'data-testid');
      expect(own, id).toEqual([]);
    }
  });
});

// The presentational-compound exception (api-conventions.md §Compound
// Sub-Component Contract): there is no context, so a part outside a Root does
// not throw. The built-output half (no "use client") is the real-build test
// titled 'blockquote.js carries no "use client" directive (no context, no
// hooks, no client-only API of its own) (G10)' in scripts/verify-css-scoping.test.ts.
describe('Blockquote parts without a Root', () => {
  it('Content renders without a Root and does not throw', () => {
    expect(() => render(<Blockquote.Content>x</Blockquote.Content>)).not.toThrow();
    expect(screen.getByRole('blockquote')).toBeInTheDocument();
  });

  it('Caption renders without a Root and does not throw', () => {
    expect(() => render(<Blockquote.Caption>x</Blockquote.Caption>)).not.toThrow();
    expect(screen.getByText('x').tagName).toBe('FIGCAPTION');
  });
});

describe('Blockquote nesting', () => {
  it('a nested Root keeps its own recipe classes (its own variables reset every value)', () => {
    render(
      <Blockquote.Root variant="subtle" colorScheme="danger" data-testid="outer">
        <Blockquote.Content>
          outer
          <Blockquote.Root data-testid="inner">
            <Blockquote.Content>inner</Blockquote.Content>
          </Blockquote.Root>
        </Blockquote.Content>
      </Blockquote.Root>,
    );
    expect(screen.getByTestId('outer').className).toBe(
      blockquoteRootRecipe({ variant: 'subtle', colorScheme: 'danger' }),
    );
    expect(screen.getByTestId('inner').className).toBe(blockquoteRootRecipe());
  });
});

describe('Blockquote server rendering', () => {
  it('renders to a static string on the server without throwing', () => {
    expect(() =>
      renderToStaticMarkup(
        <Blockquote.Root>
          <Blockquote.Content cite="https://example.com">x</Blockquote.Content>
          <Blockquote.Caption>y</Blockquote.Caption>
        </Blockquote.Root>,
      ),
    ).not.toThrow();
  });

  it('renders to a static string on the server without throwing — asChild on every part', () => {
    expect(() =>
      renderToStaticMarkup(
        <Blockquote.Root asChild>
          <div>
            <Blockquote.Content asChild>
              <q>x</q>
            </Blockquote.Content>
            <Blockquote.Caption asChild>
              <p>y</p>
            </Blockquote.Caption>
          </div>
        </Blockquote.Root>,
      ),
    ).not.toThrow();
  });
});

// Type-level negative checks. Each @ts-expect-error is its own isolated JSX
// expression (same precedent as Mark.test.tsx) so one bad line cannot mask the
// next; they fail `tsc --noEmit` if any of these props is ever accepted.
describe('Blockquote — type-level negative checks (compile-time only)', () => {
  it('Content and Caption accept no axis props', () => {
    function check() {
      return (
        <>
          {/* @ts-expect-error — Content has no `variant` prop */}
          <Blockquote.Content variant="subtle">x</Blockquote.Content>
          {/* @ts-expect-error — Content has no `colorScheme` prop */}
          <Blockquote.Content colorScheme="danger">x</Blockquote.Content>
          {/* @ts-expect-error — Content has no `size` prop */}
          <Blockquote.Content size="lg">x</Blockquote.Content>
          {/* @ts-expect-error — Caption has no `variant` prop */}
          <Blockquote.Caption variant="subtle">x</Blockquote.Caption>
          {/* @ts-expect-error — Caption has no `colorScheme` prop */}
          <Blockquote.Caption colorScheme="danger">x</Blockquote.Caption>
          {/* @ts-expect-error — Caption has no `size` prop */}
          <Blockquote.Caption size="lg">x</Blockquote.Caption>
        </>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('no part accepts truncate, align, lineClamp, radius or as', () => {
    function check() {
      return (
        <>
          {/* @ts-expect-error — Root has no `truncate` prop */}
          <Blockquote.Root truncate>x</Blockquote.Root>
          {/* @ts-expect-error — Root has no `lineClamp` prop */}
          <Blockquote.Root lineClamp={2}>x</Blockquote.Root>
          {/* @ts-expect-error — Root has no `align` prop */}
          <Blockquote.Root align="center">x</Blockquote.Root>
          {/* @ts-expect-error — Root has no `radius` prop (the variable is the escape hatch) */}
          <Blockquote.Root radius="lg">x</Blockquote.Root>
          {/* @ts-expect-error — Root has no `as` prop */}
          <Blockquote.Root as="div">x</Blockquote.Root>
          {/* @ts-expect-error — Content has no `truncate` prop */}
          <Blockquote.Content truncate>x</Blockquote.Content>
          {/* @ts-expect-error — Content has no `as` prop */}
          <Blockquote.Content as="div">x</Blockquote.Content>
          {/* @ts-expect-error — Caption has no `lineClamp` prop */}
          <Blockquote.Caption lineClamp={2}>x</Blockquote.Caption>
          {/* @ts-expect-error — Caption has no `as` prop */}
          <Blockquote.Caption as="div">x</Blockquote.Caption>
        </>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('Root rejects values outside the three hand-declared unions', () => {
    function check() {
      return (
        <>
          {/* @ts-expect-error — not a variant */}
          <Blockquote.Root variant="outline">x</Blockquote.Root>
          {/* @ts-expect-error — not a colorScheme */}
          <Blockquote.Root colorScheme="info">x</Blockquote.Root>
          {/* @ts-expect-error — not a size */}
          <Blockquote.Root size="xl">x</Blockquote.Root>
        </>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('Content cite is a string', () => {
    function check() {
      // @ts-expect-error — cite is a string URL, not a URL object
      return <Blockquote.Content cite={new URL('https://example.com')}>x</Blockquote.Content>;
    }
    void check;
    expect(true).toBe(true);
  });
});

// The package surface: the root barrel (`@panux-ui/react`) re-exports the
// namespace, the three named parts and the three prop types, as the same
// bindings as the component module. The `./blockquote` subpath's built exports
// are pinned by the real-build test titled
// 'blockquote.js exports the namespace and the three named parts, and nothing else (G14)'
// in scripts/verify-css-scoping.test.ts.
describe('Blockquote package surface (src/index.ts barrel)', () => {
  it('re-exports Blockquote, BlockquoteRoot, BlockquoteContent and BlockquoteCaption as the same bindings', async () => {
    const barrel = await import('../index');
    expect(barrel.Blockquote).toBe(Blockquote);
    expect(barrel.BlockquoteRoot).toBe(BlockquoteRoot);
    expect(barrel.BlockquoteContent).toBe(BlockquoteContent);
    expect(barrel.BlockquoteCaption).toBe(BlockquoteCaption);
  });

  it('re-exports the three prop types (compile-time only)', () => {
    // Type-only: `tsc --noEmit` fails if the barrel stops exporting any of them.
    const root: import('../index').BlockquoteRootProps = { variant: 'subtle' };
    const content: import('../index').BlockquoteContentProps = { cite: 'https://example.com' };
    const caption: import('../index').BlockquoteCaptionProps = { asChild: false };
    expect([root, content, caption]).toHaveLength(3);
  });
});
