import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonRecipe } from '../Button/Button.css';
import {
  announced,
  deferred,
  politeRegion,
  removeAnnouncer,
  settle,
} from '../Button/__fixtures__/lifecycle';
import { iconButtonRecipe } from '../IconButton/IconButton.css';
import { IconButton } from '../IconButton/IconButton';
import { CloseButton, type CloseButtonProps } from './CloseButton';
import * as CloseButtonModule from './CloseButton';
import { closeButtonRecipe } from './CloseButton.css';

function textNodes(root: Element): string[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: string[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n.nodeValue ?? '');
  return out;
}

const custom = (
  <svg aria-hidden="true" viewBox="0 0 16 16" data-testid="custom">
    <path d="M8 1 1 8h2v7h4v-4h2v4h4V8h2z" />
  </svg>
);

const VARIANTS = ['solid', 'subtle', 'outline', 'ghost'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

/** Both render paths of the Button that CloseButton reaches through IconButton. */
const PATHS = [
  ['plain', {}],
  ['lifecycle', { onAction: () => {} }],
] as const;

const GHOST = buttonRecipe.classNames.variants.variant.ghost;
const NEUTRAL = buttonRecipe.classNames.variants.colorScheme.neutral;

beforeEach(() => {
  removeAnnouncer();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  removeAnnouncer();
});

describe.each(PATHS)('CloseButton (%s path): shared behavior', (_name, extra) => {
  it('maps label to aria-label, which is the accessible name', () => {
    render(<CloseButton {...extra} label="Close dialog" />);
    const button = screen.getByRole('button', { name: 'Close dialog' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('aria-label', 'Close dialog');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-state', 'idle');
  });

  it('draws the built-in X: an aria-hidden, non-focusable svg with two strokes in currentColor', () => {
    render(<CloseButton {...extra} label="Close" />);
    const svg = screen.getByRole('button').querySelector('svg[data-panux-close-glyph]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg?.querySelectorAll('path')).toHaveLength(2);
  });

  it('a custom child replaces the X', () => {
    render(
      <CloseButton {...extra} label="Close">
        {custom}
      </CloseButton>,
    );
    const button = screen.getByRole('button');
    expect(within(button).getByTestId('custom')).toBeInTheDocument();
    expect(button.querySelector('svg[data-panux-close-glyph]')).toBeNull();
  });

  it('forwards the ref to the button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<CloseButton {...extra} ref={ref} label="Close" />);
    expect(ref.current).toBe(screen.getByRole('button'));
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it('spreads DOM props and merges className after every recipe class', () => {
    const onFocus = vi.fn();
    render(
      <CloseButton
        {...extra}
        label="Close"
        className="mine"
        id="x"
        title="Close it"
        data-testid="host"
        onFocus={onFocus}
      />,
    );
    const button = screen.getByTestId('host');
    expect(button).toHaveAttribute('id', 'x');
    expect(button).toHaveAttribute('title', 'Close it');
    const classes = button.className.split(' ');
    expect(classes[classes.length - 1]).toBe('mine');
    for (const c of closeButtonRecipe().split(' ')) expect(classes).toContain(c);
    for (const c of iconButtonRecipe().split(' ')) expect(classes).toContain(c);
    for (const c of buttonRecipe({ variant: 'ghost', colorScheme: 'neutral' }).split(' '))
      expect(classes).toContain(c);
    act(() => button.focus());
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it('is disabled with data-disabled and ignores clicks', async () => {
    const onClick = vi.fn();
    render(<CloseButton {...extra} label="Close" disabled onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled', '');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('activates with Enter and Space', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<CloseButton {...extra} label="Close" onClick={onClick} />);
    await user.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('asChild keeps the anchor child (href) and gives it the aria-label, with no type', () => {
    render(
      <CloseButton {...extra} asChild label="Back to list">
        <a href="/list">{custom}</a>
      </CloseButton>,
    );
    const link = screen.getByRole('link', { name: 'Back to list' });
    expect(link).toHaveAttribute('href', '/list');
    expect(link).toHaveAttribute('aria-label', 'Back to list');
    expect(link).not.toHaveAttribute('type');
    expect(link).toHaveAttribute('data-state', 'idle');
    expect(link.className).toContain('panux-close-button');
  });

  it('asChild forwards the ref to the child element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <CloseButton {...extra} asChild ref={ref} label="Back">
        <a href="/list">{custom}</a>
      </CloseButton>,
    );
    expect(ref.current).toBe(screen.getByRole('link'));
  });

  it('renders under StrictMode with the same output', () => {
    const plain = render(<CloseButton {...extra} label="Close" />);
    const html = plain.container.innerHTML;
    plain.unmount();
    const strict = render(
      <StrictMode>
        <CloseButton {...extra} label="Close" />
      </StrictMode>,
    );
    expect(strict.container.innerHTML).toBe(html);
  });
});

describe('CloseButton: the label contract', () => {
  it('requires label (compile-time only)', () => {
    function check() {
      return (
        // @ts-expect-error label is required, with no default
        <CloseButton />
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('has no aria-label key in its props type (compile-time only)', () => {
    function check() {
      const props: CloseButtonProps = {
        label: 'Close',
        // @ts-expect-error aria-label is omitted from CloseButtonProps
        'aria-label': 'Other',
      };
      return props;
    }
    void check;
    expect(true).toBe(true);
  });

  it('rejects a non-string label and an as prop, and still allows IconButton props and children (compile-time only)', () => {
    function check() {
      return (
        <>
          {/* @ts-expect-error label must be a string */}
          <CloseButton label={1} />
          {/* @ts-expect-error CloseButton has no as prop */}
          <CloseButton label="Close" as="a" />
          <CloseButton label="Close" aria-labelledby="x" variant="solid" size="lg" radius="full">
            {custom}
          </CloseButton>
        </>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  it('has the label as its accessible name, and the glyph adds nothing to it', () => {
    render(<CloseButton label="Dismiss notification" />);
    expect(screen.getByRole('button', { name: 'Dismiss notification' })).toBeInTheDocument();
    expect(screen.getByRole('button').textContent).toBe('');
  });

  it('an aria-label that arrives untyped never wins: label is written last', () => {
    const untyped = { 'aria-label': 'Other' } as unknown as Record<string, never>;
    render(<CloseButton label="Close" {...untyped} />);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('aria-label', 'Close');
  });

  it('an aria-labelledby on the element takes precedence over the label as the accessible name', () => {
    render(
      <>
        <span id="lbl">Close the settings dialog</span>
        <CloseButton label="Close" aria-labelledby="lbl" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Close the settings dialog' })).toHaveAttribute(
      'aria-label',
      'Close',
    );
  });

  // The warning is IconButton's (CloseButton passes the label straight to it),
  // keyed 'IconButton:empty-label' in a process-global set, so it is asserted
  // in exactly one test of this file.
  it('an empty label logs the IconButton development warning once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(<CloseButton label="" />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/IconButton needs a non-empty `label`/);
    rerender(<CloseButton label="   " />);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does not warn for a real label', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<CloseButton label="Close" />);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('CloseButton: defaults and axes', () => {
  it('defaults to variant ghost and colorScheme neutral, with Button defaults for size and radius', () => {
    render(<CloseButton label="Close" />);
    const classes = screen.getByRole('button').className.split(' ');
    expect(classes).toContain(GHOST);
    expect(classes).toContain(NEUTRAL);
    for (const c of buttonRecipe({ variant: 'ghost', colorScheme: 'neutral' }).split(' '))
      expect(classes).toContain(c);
    // Not Button's own defaults.
    expect(classes).not.toContain(buttonRecipe.classNames.variants.variant.solid);
    expect(classes).not.toContain(buttonRecipe.classNames.variants.colorScheme.accent);
  });

  it('every passed variant and colorScheme overrides the defaults', () => {
    for (const variant of VARIANTS)
      for (const colorScheme of SCHEMES) {
        const { unmount } = render(
          <CloseButton
            label="x"
            variant={variant}
            colorScheme={colorScheme}
            size="lg"
            radius="full"
          />,
        );
        const classes = screen.getByRole('button').className.split(' ');
        for (const c of buttonRecipe({
          variant,
          colorScheme,
          size: 'lg',
          radius: 'full',
        }).split(' '))
          expect(classes).toContain(c);
        if (variant !== 'ghost') expect(classes).not.toContain(GHOST);
        if (colorScheme !== 'neutral') expect(classes).not.toContain(NEUTRAL);
        unmount();
      }
  });

  it('renders the same classes as an IconButton given ghost and neutral, plus its own recipe class', () => {
    const a = render(<CloseButton label="Close" className="k" />);
    const closeClasses = a.getByRole('button').className.split(' ');
    a.unmount();
    const b = render(
      <IconButton label="Close" variant="ghost" colorScheme="neutral" className="k">
        {custom}
      </IconButton>,
    );
    const iconClasses = b.getByRole('button').className.split(' ');
    for (const c of iconClasses) expect(closeClasses).toContain(c);
    expect(closeClasses.filter((c) => !iconClasses.includes(c))).toEqual(
      closeButtonRecipe().split(' '),
    );
  });
});

// The lifecycle itself (idle -> pending -> success, a rejection to error,
// resetAfter, the controlled state prop, the error announcement) is IconButton's
// and Button's, covered in IconButton.test.tsx; only what CloseButton adds is
// kept here: one announce smoke through the real region and the no-status-text
// pin that also checks the X.
describe('CloseButton: lifecycle', () => {
  it('announces the status labels politely through the real region', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <CloseButton
        label="Dismiss"
        onAction={() => d.promise}
        pendingLabel="Dismissing"
        successLabel="Dismissed"
        errorLabel="Failed"
      />,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(await announced()).toBe('Dismissing');
    d.resolve();
    await settle();
    expect(await announced()).toBe('Dismissed');
    expect(politeRegion()).not.toBeNull();
  });

  // Label in Name (WCAG 2.5.3): IconButton renders no status text, and
  // CloseButton inherits that, so the DOM must hold no label text in any state.
  it.each(['idle', 'pending', 'success', 'error'] as const)(
    'renders no status label text in the %s state, keeps the name, and the X is aria-hidden',
    (state) => {
      const { container } = render(
        <CloseButton
          label="Dismiss"
          state={state}
          pendingLabel="Dismissing"
          successLabel="Dismissed"
          errorLabel="Failed"
        />,
      );
      const button = screen.getByRole('button', { name: 'Dismiss' });
      expect(textNodes(button)).toEqual([]);
      for (const text of ['Dismissing', 'Dismissed', 'Failed']) {
        expect(container.textContent).not.toContain(text);
      }
      const layers = Array.from(button.children[0]?.children ?? []).slice(1) as HTMLElement[];
      expect(layers).toHaveLength(3);
      for (const layer of layers) expect(layer).toHaveAttribute('aria-hidden', 'true');
      expect(button.querySelector('svg[data-panux-close-glyph]')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      expect(button).not.toHaveAttribute('data-panux-icon-only');
    },
  );
});

describe('CloseButton: single-component surface', () => {
  it('the module exports exactly CloseButton, a forwardRef component with no static parts', () => {
    expect(Object.keys(CloseButtonModule)).toEqual(['CloseButton']);
    expect((CloseButtonModule.CloseButton as unknown as { $$typeof: symbol }).$$typeof).toBe(
      Symbol.for('react.forward_ref'),
    );
    const statics = Object.keys(CloseButtonModule.CloseButton).filter(
      (key) => !['$$typeof', 'render'].includes(key),
    );
    expect(statics).toEqual([]);
  });

  it('renders on its own with no provider and throws nothing, in every form', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <>
          <CloseButton label="plain" />
          <CloseButton label="lifecycle" onAction={() => {}} />
          <CloseButton label="forced" state="success" />
        </>,
      ),
    ).not.toThrow();
    expect(error).not.toHaveBeenCalled();
  });
});

/**
 * Review-fix tests (B1 family review): the default-versus-explicit prop rule,
 * the empty `children` rule, and the unmount-mid-flight behaviour. The decided
 * rule: ANY empty children give the built-in X (undefined, null, false, true, an
 * empty string, an empty fragment at any depth, an array of only those); a real
 * node replaces it, and that includes `0` and a whitespace-only string. Under
 * asChild the X is never injected.
 */
const hasX = (b: HTMLElement) => b.querySelector('svg[data-panux-close-glyph]') !== null;

describe('CloseButton: defaults apply only to undefined', () => {
  it('variant={undefined} and colorScheme={undefined} take the ghost and neutral defaults', () => {
    const a = render(<CloseButton label="Close" />);
    const defaults = screen.getByRole('button').className;
    a.unmount();
    render(<CloseButton label="Close" variant={undefined} colorScheme={undefined} />);
    expect(screen.getByRole('button').className).toBe(defaults);
  });

  it('an explicit solid or accent is honoured, not mistaken for a default', () => {
    const a = render(<CloseButton label="Close" />);
    const defaults = screen.getByRole('button').className;
    a.unmount();
    render(<CloseButton label="Close" variant="solid" colorScheme="accent" />);
    expect(screen.getByRole('button').className).not.toBe(defaults);
  });

  it('colorScheme={null} (an untyped call) is NOT replaced by the default: it reaches Button as null and renders without throwing', () => {
    const a = render(<CloseButton label="Close" />);
    const defaults = screen.getByRole('button').className;
    a.unmount();
    expect(() =>
      render(<CloseButton label="Close" colorScheme={null as unknown as 'neutral'} />),
    ).not.toThrow();
    // Pinned as-is: null is not undefined, so the neutral default is skipped.
    expect(screen.getByRole('button').className).not.toBe(defaults);
  });
});

describe('CloseButton: which children replace the X', () => {
  it.each([
    ['undefined', undefined],
    ['null', null],
    ['false', false],
    ['true', true],
    ['empty string', ''],
    ['empty fragment', <></>],
    [
      'nested empty fragment',
      <>
        <>{null}</>
        {false}
      </>,
    ],
    ['an array of only empties', [null, false, '']],
  ] as const)('children=%s: the built-in X is drawn', (_n, children) => {
    render(<CloseButton label="Close">{children}</CloseButton>);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(hasX(button)).toBe(true);
  });

  it.each([
    ['0', 0],
    ['a whitespace-only string', ' '],
    ['an svg element', <svg key="s" aria-hidden="true" />],
    ['a string', 'x'],
    [
      'a fragment holding an element',
      <>
        <svg aria-hidden="true" />
      </>,
    ],
  ] as const)('children=%s: real content replaces the X', (_n, children) => {
    render(<CloseButton label="Close">{children}</CloseButton>);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(hasX(button)).toBe(false);
  });

  it('asChild without children draws no X and no svg at all (Slot renders nothing)', () => {
    const { container } = render(<CloseButton asChild label="Dismiss" />);
    expect(container.querySelector('svg')).toBeNull();
    expect(container.firstChild).toBeNull();
  });

  it('asChild with a non-element child logs the Slot invalid-child warning and draws no X', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.resetModules();
    const { CloseButton: Fresh } = await import('./CloseButton');
    const { container } = render(
      <Fresh asChild label="Dismiss">
        {'text'}
      </Fresh>,
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/Slot expected a single valid React element/);
  });

  it('asChild with a custom child never draws the X inside the child', () => {
    render(
      <CloseButton asChild label="Dismiss">
        <a href="/x">go</a>
      </CloseButton>,
    );
    const link = screen.getByRole('link', { name: 'Dismiss' });
    expect(hasX(link)).toBe(false);
    expect(link).toHaveAttribute('href', '/x');
    expect(link).not.toHaveAttribute('data-panux-icon-only');
  });
});

describe('CloseButton: consumer class and ref', () => {
  it('puts the consumer class last and composes a ref with a callback ref', () => {
    const objectRef = createRef<HTMLButtonElement>();
    render(<CloseButton label="Close" className="mine" ref={objectRef} />);
    const button = screen.getByRole('button');
    expect(button.className.split(' ').at(-1)).toBe('mine');
    expect(objectRef.current).toBe(button);
    let node: HTMLButtonElement | null = null;
    render(
      <CloseButton
        label="Other"
        ref={(n) => {
          node = n;
        }}
      />,
    );
    expect(node).toBe(screen.getByRole('button', { name: 'Other' }));
  });
});

describe('CloseButton: lifecycle edge cases', () => {
  it('draws no status text and keeps the name when pendingLabel and a forced state are given', () => {
    const { container } = render(
      <CloseButton label="Close" state="pending" pendingLabel="Closing" successLabel="Closed" />,
    );
    expect(container.textContent).toBe('');
    expect(screen.getByRole('button')).toHaveAccessibleName('Close');
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
  });

  it('a consumer-supplied data-panux-icon-only never survives into the DOM and cannot unname the button', () => {
    const props = { 'data-panux-icon-only': 'no' } as Record<string, string>;
    render(<CloseButton label="Close" onAction={() => {}} {...props} />);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).not.toHaveAttribute('data-panux-icon-only');
  });

  it('unmounting while the action is pending does not throw; a scheduled announce still speaks (documented known limit)', async () => {
    vi.useFakeTimers();
    const d = deferred();
    const { unmount } = render(
      <CloseButton label="Close" onAction={() => d.promise} pendingLabel="Closing" />,
    );
    fireEvent.click(screen.getByRole('button'));
    unmount();
    d.resolve();
    await act(async () => {
      await settle();
    });
    expect(await announced()).toBe('Closing');
  });
});

/**
 * The built-in X is a fixed drawing. Its geometry is a visual constant that
 * jsdom cannot see, so the attributes that define it are pinned here (a change
 * must be deliberate and update the stories).
 */
describe('CloseButton: the error layer glyph', () => {
  it('draws the exclamation mark for error, in its own layer apart from the X', () => {
    render(<CloseButton label="Close" state="error" />);
    const button = screen.getByRole('button');
    const layer = button.querySelector('[aria-hidden="true"]:last-child svg path');
    expect(layer).toHaveAttribute('d', 'M8 3v6.5M8 13h.01');
    expect(button.querySelectorAll('svg[data-panux-close-glyph]')).toHaveLength(1);
  });
});

describe('CloseButton: the built-in X geometry', () => {
  it('is a 16 by 16 viewBox, a 1.75 round-capped stroke in currentColor, and two diagonals inside the box', () => {
    render(<CloseButton label="Close" />);
    const svg = screen.getByRole('button').querySelector('svg[data-panux-close-glyph]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('viewBox', '0 0 16 16');
    expect(svg).toHaveAttribute('fill', 'none');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg).toHaveAttribute('stroke-width', '1.75');
    expect(svg).toHaveAttribute('stroke-linecap', 'round');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    const paths = Array.from(svg?.querySelectorAll('path') ?? [], (p) => p.getAttribute('d'));
    expect(paths).toEqual(['M4.25 4.25 11.75 11.75', 'M11.75 4.25 4.25 11.75']);
  });
});
