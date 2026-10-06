import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, forwardRef, type ComponentPropsWithoutRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Link } from './Link';
import { linkRecipe } from './Link.css';

// A router-link-shaped component: renders a real anchor and forwards ref and
// props, which is what `as={RouterLink}` is documented to accept.
const RouterLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'>>(
  function RouterLink(props, ref) {
    return <a ref={ref} data-router="yes" {...props} />;
  },
);

describe('Link — element, role, name', () => {
  it('renders an anchor with role "link", its accessible name, and href', () => {
    render(<Link href="/docs">Docs</Link>);
    const el = screen.getByRole('link', { name: 'Docs' });
    expect(el.tagName).toBe('A');
    expect(el).toHaveAttribute('href', '/docs');
  });

  it('never forwards `variant`/`colorScheme`/`external` as raw DOM attributes', () => {
    render(
      <Link href="/x" variant="standalone" colorScheme="danger" external data-testid="l">
        x
      </Link>,
    );
    const el = screen.getByTestId('l');
    expect(el).not.toHaveAttribute('variant');
    expect(el).not.toHaveAttribute('colorscheme');
    expect(el).not.toHaveAttribute('external');
  });

  it('forwards ref to the anchor', () => {
    const ref = createRef<HTMLAnchorElement>();
    render(
      <Link href="/x" ref={ref}>
        x
      </Link>,
    );
    expect(ref.current?.tagName).toBe('A');
  });

  it('forwards ref onto the asChild target', () => {
    const ref = createRef<HTMLAnchorElement>();
    render(
      <Link asChild ref={ref}>
        <a href="/x">x</a>
      </Link>,
    );
    expect(ref.current?.tagName).toBe('A');
    expect(ref.current).toHaveAttribute('href', '/x');
  });
});

describe('Link — recipe classes and prop forwarding', () => {
  it('default instance carries the default recipe class, byte-for-byte', () => {
    render(
      <Link href="/x" data-testid="l">
        x
      </Link>,
    );
    expect(screen.getByTestId('l').className).toBe(linkRecipe());
  });

  it('className merge order: recipe class first, consumer className second', () => {
    render(
      <Link href="/x" className="consumer-class" data-testid="l">
        x
      </Link>,
    );
    expect(screen.getByTestId('l').className).toBe(`${linkRecipe()} consumer-class`);
  });

  it('all 12 variant x colorScheme combinations render their own distinct recipe class', () => {
    const seen = new Set<string>();
    for (const variant of ['inline', 'standalone'] as const) {
      for (const colorScheme of [
        'neutral',
        'muted',
        'accent',
        'danger',
        'success',
        'warning',
      ] as const) {
        const { unmount } = render(
          <Link href="/x" variant={variant} colorScheme={colorScheme} data-testid="l">
            x
          </Link>,
        );
        const className = screen.getByTestId('l').className;
        expect(className).toBe(linkRecipe({ variant, colorScheme }));
        seen.add(className);
        unmount();
      }
    }
    expect(seen.size).toBe(12);
  });

  it('forwards style, aria-*, id, title, lang, hrefLang, data-* and event handlers', async () => {
    const onClick = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <Link
        href="/x"
        style={{ letterSpacing: '1px' }}
        aria-label="Named"
        aria-describedby="desc"
        id="my-link"
        title="a title"
        lang="fr"
        hrefLang="fr"
        data-custom="value"
        onClick={onClick}
      >
        x
      </Link>,
    );
    const el = screen.getByRole('link', { name: 'Named' });
    expect(el.style.letterSpacing).toBe('1px');
    expect(el).toHaveAttribute('aria-describedby', 'desc');
    expect(el).toHaveAttribute('id', 'my-link');
    expect(el).toHaveAttribute('title', 'a title');
    expect(el).toHaveAttribute('lang', 'fr');
    expect(el).toHaveAttribute('hreflang', 'fr');
    expect(el).toHaveAttribute('data-custom', 'value');
    await userEvent.click(el);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('Link — as and asChild', () => {
  it('renders as a component via `as` and forwards ref and props to it', () => {
    const ref = createRef<HTMLAnchorElement>();
    render(
      <Link as={RouterLink} href="/x" ref={ref} data-testid="l">
        x
      </Link>,
    );
    const el = screen.getByTestId('l');
    expect(el.tagName).toBe('A');
    expect(el).toHaveAttribute('data-router', 'yes');
    expect(el.className).toBe(linkRecipe());
    expect(ref.current).toBe(el);
  });

  it('renders onto the child via asChild, not a wrapper element', () => {
    const { container } = render(
      <Link asChild>
        <a href="/x" className="child-class">
          x
        </a>
      </Link>,
    );
    expect(container.children).toHaveLength(1);
    const el = screen.getByRole('link');
    expect(el.tagName).toBe('A');
    expect(el.className).toBe(`${linkRecipe()} child-class`);
  });

  it('asChild works with a router-like component child', () => {
    render(
      <Link asChild>
        <RouterLink href="/x">x</RouterLink>
      </Link>,
    );
    const el = screen.getByRole('link');
    expect(el).toHaveAttribute('data-router', 'yes');
    expect(el.className).toBe(linkRecipe());
  });

  it('asChild wins over `as` when both are given', () => {
    render(
      <Link asChild as={RouterLink}>
        <a href="/x">x</a>
      </Link>,
    );
    expect(screen.getByRole('link')).not.toHaveAttribute('data-router');
  });
});

describe('Link — external matrix (Q5 external contract)', () => {
  type Case = {
    name: string;
    props: ComponentPropsWithoutRef<'a'> & { external?: boolean };
    external: boolean;
    rel: string | null;
  };

  const cases: Case[] = [
    { name: 'no target, external unset', props: {}, external: false, rel: null },
    {
      name: 'target="_self", external unset',
      props: { target: '_self' },
      external: false,
      rel: null,
    },
    {
      name: 'target="_blank", external unset (inferred)',
      props: { target: '_blank' },
      external: true,
      rel: 'noopener noreferrer',
    },
    {
      name: 'target="_BLANK" (case-insensitive inference)',
      props: { target: '_BLANK' },
      external: true,
      rel: 'noopener noreferrer',
    },
    {
      name: 'external true, no target',
      props: { external: true },
      external: true,
      rel: 'noopener noreferrer',
    },
    {
      name: 'external false wins over target="_blank": no data-external, no rel',
      props: { external: false, target: '_blank' },
      external: false,
      rel: null,
    },
    {
      name: 'external true with a consumer rel: the consumer rel is untouched',
      props: { external: true, rel: 'nofollow' },
      external: true,
      rel: 'nofollow',
    },
    {
      name: 'target="_blank" with a consumer rel: the consumer rel is untouched',
      props: { target: '_blank', rel: 'me' },
      external: true,
      rel: 'me',
    },
    {
      name: 'an empty-string rel counts as supplied: no rel is added',
      props: { external: true, rel: '' },
      external: true,
      rel: '',
    },
  ];

  it.each(cases)('$name', ({ props, external, rel }) => {
    render(
      <Link href="/x" data-testid="l" {...props}>
        x
      </Link>,
    );
    const el = screen.getByTestId('l');
    if (external) {
      expect(el).toHaveAttribute('data-external', '');
    } else {
      expect(el).not.toHaveAttribute('data-external');
    }
    if (rel === null) {
      expect(el).not.toHaveAttribute('rel');
    } else {
      expect(el).toHaveAttribute('rel', rel);
    }
  });

  it('a rel={undefined} key does not erase the added rel', () => {
    render(
      <Link href="/x" external rel={undefined} data-testid="l">
        x
      </Link>,
    );
    expect(screen.getByTestId('l')).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('never sets target itself, even when external is true', () => {
    render(
      <Link href="/x" external data-testid="l">
        x
      </Link>,
    );
    expect(screen.getByTestId('l')).not.toHaveAttribute('target');
  });

  it('passes a consumer target through unchanged', () => {
    render(
      <Link href="/x" target="_blank" data-testid="l">
        x
      </Link>,
    );
    expect(screen.getByTestId('l')).toHaveAttribute('target', '_blank');
  });

  it('does not infer external from an absolute href (no origin comparison)', () => {
    render(
      <Link href="https://example.com/away" data-testid="l">
        x
      </Link>,
    );
    const el = screen.getByTestId('l');
    expect(el).not.toHaveAttribute('data-external');
    expect(el).not.toHaveAttribute('rel');
  });

  describe('under asChild, the child element target/rel props are read too', () => {
    it('child target="_blank" infers external and adds rel', () => {
      render(
        <Link asChild>
          <a href="/x" target="_blank" data-testid="l">
            x
          </a>
        </Link>,
      );
      const el = screen.getByTestId('l');
      expect(el).toHaveAttribute('data-external', '');
      expect(el).toHaveAttribute('rel', 'noopener noreferrer');
    });

    it('child target="_BLANK" infers external case-insensitively', () => {
      render(
        <Link asChild>
          <a href="/x" target="_BLANK" data-testid="l">
            x
          </a>
        </Link>,
      );
      expect(screen.getByTestId('l')).toHaveAttribute('data-external', '');
    });

    it("child's own rel is kept and no rel is added over it", () => {
      render(
        <Link asChild>
          <a href="/x" target="_blank" rel="nofollow" data-testid="l">
            x
          </a>
        </Link>,
      );
      const el = screen.getByTestId('l');
      expect(el).toHaveAttribute('data-external', '');
      expect(el).toHaveAttribute('rel', 'nofollow');
    });

    it("child's empty-string rel counts as supplied", () => {
      render(
        <Link asChild>
          <a href="/x" target="_blank" rel="" data-testid="l">
            x
          </a>
        </Link>,
      );
      expect(screen.getByTestId('l')).toHaveAttribute('rel', '');
    });

    it('explicit external={false} beats a child target="_blank"', () => {
      render(
        <Link asChild external={false}>
          <a href="/x" target="_blank" data-testid="l">
            x
          </a>
        </Link>,
      );
      const el = screen.getByTestId('l');
      expect(el).not.toHaveAttribute('data-external');
      expect(el).not.toHaveAttribute('rel');
    });

    it('explicit external on the Link applies to a child with no target', () => {
      render(
        <Link asChild external>
          <a href="/x" data-testid="l">
            x
          </a>
        </Link>,
      );
      const el = screen.getByTestId('l');
      expect(el).toHaveAttribute('data-external', '');
      expect(el).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  it('emits only data-external of its own, and nothing else, on an external link', () => {
    render(
      <Link href="/x" external data-testid="l">
        x
      </Link>,
    );
    const own = Array.from(screen.getByTestId('l').attributes)
      .map((attr) => attr.name)
      .filter((name) => name.startsWith('data-') && name !== 'data-testid');
    expect(own).toEqual(['data-external']);
  });

  it('emits no data-* attribute of its own on a non-external link', () => {
    render(
      <Link href="/x" data-testid="l">
        x
      </Link>,
    );
    const own = Array.from(screen.getByTestId('l').attributes)
      .map((attr) => attr.name)
      .filter((name) => name.startsWith('data-') && name !== 'data-testid');
    expect(own).toEqual([]);
  });
});

describe('Link — keyboard', () => {
  it('Tab focuses the link and Shift+Tab leaves it', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Link href="/x">link</Link>
        <button type="button">after</button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'before' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('link', { name: 'link' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('link', { name: 'link' })).toHaveFocus();
  });

  it('Enter activates the link (fires click)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <Link href="/x" onClick={onClick}>
        link
      </Link>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Space does not activate the link (native anchor behavior, unlike a button)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <Link href="/x" onClick={onClick}>
        link
      </Link>,
    );
    await user.tab();
    await user.keyboard(' ');
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Link — SSR', () => {
  it('renders to a static string on the server without throwing', () => {
    expect(() => renderToStaticMarkup(<Link href="/x">x</Link>)).not.toThrow();
  });

  it('renders to a static string on the server without throwing, asChild', () => {
    expect(() =>
      renderToStaticMarkup(
        <Link asChild>
          <a href="/x">x</a>
        </Link>,
      ),
    ).not.toThrow();
  });

  it('server markup carries data-external and rel for an explicit external link', () => {
    const html = renderToStaticMarkup(
      <Link href="/x" external>
        x
      </Link>,
    );
    expect(html).toContain('data-external=""');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('server markup carries data-external and rel for an INFERRED external link (target="_blank" only)', () => {
    const html = renderToStaticMarkup(
      <Link href="/x" target="_blank">
        x
      </Link>,
    );
    expect(html).toContain('data-external=""');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');
  });
});

// `warnOnce` de-dupes by key across the whole test file (module-level `Set`
// in `@panux-ui/core`'s warn.ts), and it never records a key for a call
// suppressed in production. Order matters and is deliberate: the production
// test runs first (records nothing), then the dev test observes the one real
// `console.warn`, then a repeat render proves the once-only dedupe. No other
// test in this file renders a non-anchor string `as`, so nothing consumes the
// key earlier.
describe('Link — non-anchor `as` warning (Link:non-anchor-as)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('is silent in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Link as="button">x</Link>);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('fires once in development for a non-anchor HTML tag, then dedupes', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { unmount } = render(<Link as="button">x</Link>);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('<Link as="button">'));
    unmount();
    render(<Link as="span">y</Link>);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('never warns for the default anchor, an explicit as="a", a component, or asChild', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <>
        <Link href="/a">a</Link>
        <Link as="a" href="/b">
          b
        </Link>
        <Link as={RouterLink} href="/c">
          c
        </Link>
        <Link asChild as="span">
          <a href="/d">d</a>
        </Link>
      </>,
    );
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

// Type-level negative checks. Each is its own isolated JSX expression so one
// bad line cannot mask the next; the `@ts-expect-error` lines fail
// `tsc --noEmit` if any of these props is ever accidentally accepted. Same
// precedent as Code.test.tsx.
describe('Link — rejected props (compile-time only)', () => {
  it('rejects `size`', () => {
    function check() {
      // prettier-ignore
      // @ts-expect-error — Link has no `size` prop
      return <Link href="/x" size="md">x</Link>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `weight`', () => {
    function check() {
      // prettier-ignore
      // @ts-expect-error — Link has no `weight` prop
      return <Link href="/x" weight="bold">x</Link>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `truncate`', () => {
    function check() {
      // prettier-ignore
      // @ts-expect-error — Link has no `truncate` prop
      return <Link href="/x" truncate>x</Link>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `align`', () => {
    function check() {
      // prettier-ignore
      // @ts-expect-error — Link has no `align` prop
      return <Link href="/x" align="center">x</Link>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `lineClamp`', () => {
    function check() {
      // prettier-ignore
      // @ts-expect-error — Link has no `lineClamp` prop
      return <Link href="/x" lineClamp={2}>x</Link>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `announce`', () => {
    function check() {
      // prettier-ignore
      // @ts-expect-error — Link has no `announce` prop
      return <Link href="/x" announce={{ start: 'a', end: 'b' }}>x</Link>;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects `disabled`', () => {
    function check() {
      // prettier-ignore
      // @ts-expect-error — Link has no `disabled` prop
      return <Link href="/x" disabled>x</Link>;
    }
    void check;
    expect(true).toBe(true);
  });
});

// Gap tests added by the Phase 3 test review of Link.
describe('Link — gap tests (test review)', () => {
  // Regression: Slot's mergeProps treats a child's explicit `rel={undefined}` as
  // unset (no clone in Link any more), so Slot keeps the rel Link adds (or Link's own rel).
  it('asChild: a child that declares `rel={undefined}` alongside target="_blank" still ends up with rel="noopener noreferrer"', () => {
    render(
      <Link asChild>
        <a href="/x" target="_blank" rel={undefined} data-testid="l">
          x
        </a>
      </Link>,
    );
    const el = screen.getByTestId('l');
    expect(el).toHaveAttribute('data-external', '');
    expect(el).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('asChild: a Link rel is kept when the child declares `rel={undefined}` (external and not external)', () => {
    render(
      <>
        <Link asChild rel="nofollow" target="_blank">
          <a href="/x" rel={undefined} data-testid="ext">
            x
          </a>
        </Link>
        <Link asChild rel="nofollow">
          <a href="/y" rel={undefined} data-testid="int">
            y
          </a>
        </Link>
        <Link asChild rel="nofollow" target="_blank">
          <a href="/z" data-testid="nokey">
            z
          </a>
        </Link>
      </>,
    );
    expect(screen.getByTestId('ext')).toHaveAttribute('rel', 'nofollow');
    expect(screen.getByTestId('int')).toHaveAttribute('rel', 'nofollow');
    expect(screen.getByTestId('nokey')).toHaveAttribute('rel', 'nofollow');
  });

  it('asChild: a child rel={undefined} keeps data-*, onClick, and both the Link ref and the child ref', async () => {
    const linkRef = createRef<HTMLAnchorElement>();
    const childRef = createRef<HTMLAnchorElement>();
    const onClick = vi.fn();
    render(
      <Link asChild ref={linkRef} target="_blank">
        <a
          href="/x"
          rel={undefined}
          ref={childRef}
          data-foo="bar"
          onClick={onClick}
          data-testid="l"
        >
          x
        </a>
      </Link>,
    );
    const el = screen.getByTestId('l');
    expect(el).toHaveAttribute('rel', 'noopener noreferrer');
    expect(el).toHaveAttribute('data-foo', 'bar');
    expect(linkRef.current).toBe(el);
    expect(childRef.current).toBe(el);
    await userEvent.click(el);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('asChild: a child target={undefined} keeps the Link target, which still infers external and adds rel', () => {
    render(
      <Link asChild target="_blank">
        <a href="/x" target={undefined} data-testid="l">
          x
        </a>
      </Link>,
    );
    const el = screen.getByTestId('l');
    expect(el).toHaveAttribute('target', '_blank');
    expect(el).toHaveAttribute('data-external', '');
    expect(el).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('asChild: a child target={null} keeps the Link target, which still infers external and adds rel', () => {
    const childProps = { href: '/x', target: null, 'data-testid': 'l' } as Record<string, unknown>;
    render(
      <Link asChild target="_blank">
        <a {...childProps}>x</a>
      </Link>,
    );
    const el = screen.getByTestId('l');
    expect(el).toHaveAttribute('target', '_blank');
    expect(el).toHaveAttribute('data-external', '');
    expect(el).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('asChild: a child rel={null} counts as not set', () => {
    const childProps = { href: '/x', target: '_blank', rel: null, 'data-testid': 'l' } as Record<
      string,
      unknown
    >;
    render(
      <Link asChild>
        <a {...childProps}>x</a>
      </Link>,
    );
    expect(screen.getByTestId('l')).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('a rel={null} on Link itself counts as not supplied, so an external link still gets rel (plain, as, and asChild)', () => {
    const RouterLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'>>(
      function RouterLink(props, ref) {
        return <a ref={ref} {...props} />;
      },
    );
    const nullRel = null as unknown as string;
    render(
      <>
        <Link href="/a" target="_blank" rel={nullRel} data-testid="plain">
          a
        </Link>
        <Link as={RouterLink} href="/b" target="_blank" rel={nullRel} data-testid="as">
          b
        </Link>
        <Link asChild target="_blank" rel={nullRel}>
          <a href="/c" rel={undefined} data-testid="child">
            c
          </a>
        </Link>
      </>,
    );
    for (const id of ['plain', 'as', 'child']) {
      expect(screen.getByTestId(id), id).toHaveAttribute('rel', 'noopener noreferrer');
      expect(screen.getByTestId(id), id).toHaveAttribute('data-external', '');
    }
  });

  it('asChild: child and Link onClick handlers both fire (child first)', async () => {
    const order: string[] = [];
    render(
      <Link
        asChild
        onClick={(event) => {
          event.preventDefault();
          order.push('link');
        }}
      >
        <a href="/x" onClick={() => order.push('child')}>
          x
        </a>
      </Link>,
    );
    await userEvent.click(screen.getByRole('link'));
    expect(order).toEqual(['child', 'link']);
  });

  it('asChild: Enter activates a router-like child link', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <Link asChild onClick={onClick}>
        <RouterLink href="/x">x</RouterLink>
      </Link>,
    );
    await user.tab();
    expect(screen.getByRole('link')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('client DOM for an inferred external link matches the server markup attributes (hydration parity)', () => {
    const element = (
      <Link href="/x" target="_blank" data-testid="l">
        x
      </Link>
    );
    const html = renderToStaticMarkup(element);
    render(element);
    const el = screen.getByTestId('l');
    expect(html).toContain(`rel="${el.getAttribute('rel')}"`);
    expect(html).toContain('data-external=""');
    expect(el).toHaveAttribute('data-external', '');
  });

  it('a non-external link keeps its consumer rel and never gains data-external', () => {
    render(
      <Link href="/x" rel="prev" data-testid="l">
        x
      </Link>,
    );
    const el = screen.getByTestId('l');
    expect(el).toHaveAttribute('rel', 'prev');
    expect(el).not.toHaveAttribute('data-external');
  });

  it('renders under dir="rtl" with its attributes intact', () => {
    render(
      <div dir="rtl">
        <Link href="/x" variant="standalone" target="_blank" data-testid="l">
          x
        </Link>
      </div>,
    );
    const el = screen.getByTestId('l');
    expect(el).toHaveAttribute('data-external', '');
    expect(el.closest('[dir="rtl"]')).not.toBeNull();
  });
});
