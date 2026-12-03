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
import { IconButton, type IconButtonProps } from './IconButton';
import * as IconButtonModule from './IconButton';
import { iconButtonRecipe } from './IconButton.css';

function textNodes(root: Element): string[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: string[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n.nodeValue ?? '');
  return out;
}

const icon = (
  <svg aria-hidden="true" viewBox="0 0 16 16" data-testid="glyph">
    <path d="M8 1 1 8h2v7h4v-4h2v4h4V8h2z" />
  </svg>
);

const VARIANTS = ['solid', 'subtle', 'outline', 'ghost'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;

/** Both render paths of the Button IconButton composes. */
const PATHS = [
  ['plain', {}],
  ['lifecycle', { onAction: () => {} }],
] as const;

beforeEach(() => {
  removeAnnouncer();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  removeAnnouncer();
});

describe.each(PATHS)('IconButton (%s path): shared behavior', (_name, extra) => {
  it('maps label to aria-label, which is the accessible name', () => {
    render(
      <IconButton {...extra} label="Copy link">
        {icon}
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'Copy link' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('aria-label', 'Copy link');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-state', 'idle');
  });

  it('renders the icon child inside the button', () => {
    render(
      <IconButton {...extra} label="Home">
        {icon}
      </IconButton>,
    );
    expect(within(screen.getByRole('button')).getByTestId('glyph')).toBeInTheDocument();
  });

  it('forwards the ref to the button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <IconButton {...extra} ref={ref} label="Home">
        {icon}
      </IconButton>,
    );
    expect(ref.current).toBe(screen.getByRole('button'));
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it('spreads DOM props and merges className after the recipe classes', () => {
    const onFocus = vi.fn();
    render(
      <IconButton
        {...extra}
        label="Home"
        className="mine"
        id="home"
        title="Go home"
        data-testid="host"
        onFocus={onFocus}
      >
        {icon}
      </IconButton>,
    );
    const button = screen.getByTestId('host');
    expect(button).toHaveAttribute('id', 'home');
    expect(button).toHaveAttribute('title', 'Go home');
    const classes = button.className.split(' ');
    expect(classes).toContain('mine');
    expect(classes[classes.length - 1]).toBe('mine');
    // The Button recipe classes and the IconButton class are both present.
    for (const c of buttonRecipe().split(' ')) expect(classes).toContain(c);
    for (const c of iconButtonRecipe().split(' ')) expect(classes).toContain(c);
    act(() => button.focus());
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it('an aria-labelledby on the element takes precedence over the label as the accessible name', () => {
    render(
      <>
        <span id="lbl">Close dialog</span>
        <IconButton {...extra} label="Close" aria-labelledby="lbl">
          {icon}
        </IconButton>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Close dialog' })).toHaveAttribute(
      'aria-label',
      'Close',
    );
  });

  it('inherits Button data-state and data-disabled: native disabled', async () => {
    const onClick = vi.fn();
    render(
      <IconButton {...extra} label="Save" disabled onClick={onClick}>
        {icon}
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled', '');
    expect(button).toHaveAttribute('data-state', 'idle');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('activates with Enter and Space', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <IconButton {...extra} label="Save" onClick={onClick}>
        {icon}
      </IconButton>,
    );
    await user.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('asChild keeps the anchor child (href) and gives it the aria-label, with no type', () => {
    render(
      <IconButton {...extra} asChild label="Documentation">
        <a href="/docs">{icon}</a>
      </IconButton>,
    );
    const link = screen.getByRole('link', { name: 'Documentation' });
    expect(link).toHaveAttribute('href', '/docs');
    expect(link).toHaveAttribute('aria-label', 'Documentation');
    expect(link).not.toHaveAttribute('type');
    expect(link).toHaveAttribute('data-state', 'idle');
    expect(link.className).toContain('panux-icon-button');
  });

  it('asChild forwards the ref to the child element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <IconButton {...extra} asChild ref={ref} label="Docs">
        <a href="/docs">{icon}</a>
      </IconButton>,
    );
    expect(ref.current).toBe(screen.getByRole('link'));
  });

  it('renders under StrictMode with the same output', () => {
    const plain = render(
      <IconButton {...extra} label="Home">
        {icon}
      </IconButton>,
    );
    const html = plain.container.innerHTML;
    plain.unmount();
    const strict = render(
      <StrictMode>
        <IconButton {...extra} label="Home">
          {icon}
        </IconButton>
      </StrictMode>,
    );
    expect(strict.container.innerHTML).toBe(html);
  });
});

describe('IconButton: the label contract', () => {
  // Type-level negative checks (compile-time only), one `it` each so one
  // failing `@ts-expect-error` cannot mask another (same precedent as Highlight).
  it('requires label (compile-time only)', () => {
    function check() {
      return (
        // @ts-expect-error label is required
        <IconButton>{icon}</IconButton>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  // JSX never type-checks a hyphenated attribute that is not declared, so the
  // omission is proved on an object typed IconButtonProps, not on JSX.
  it('has no aria-label key in its props type (compile-time only)', () => {
    function check() {
      const props: IconButtonProps = {
        label: 'Home',
        // @ts-expect-error aria-label is omitted from IconButtonProps
        'aria-label': 'Other',
      };
      return props;
    }
    void check;
    expect(true).toBe(true);
  });

  it('an aria-label that arrives untyped never wins: label is written last', () => {
    const untyped = { 'aria-label': 'Other' } as unknown as Record<string, never>;
    render(
      <IconButton label="Home" {...untyped}>
        {icon}
      </IconButton>,
    );
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-label', 'Home');
  });

  it('rejects a non-string label and an as prop, and still allows aria-labelledby and Button props (compile-time only)', () => {
    function check() {
      return (
        <>
          {/* @ts-expect-error label must be a string */}
          <IconButton label={1}>{icon}</IconButton>
          {/* @ts-expect-error IconButton has no as prop */}
          <IconButton label="Home" as="a">
            {icon}
          </IconButton>
          <IconButton
            label="Home"
            aria-labelledby="x"
            variant="ghost"
            size="lg"
            colorScheme="danger"
          >
            {icon}
          </IconButton>
        </>
      );
    }
    void check;
    expect(true).toBe(true);
  });

  // `warnOnce` keeps a process-global key, so the warning is asserted in
  // exactly one test of this file.
  it('warns once in development when the label is empty or whitespace-only, naming the fix', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(<IconButton label="">{icon}</IconButton>);
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toMatch(/IconButton needs a non-empty `label`/);
    expect(message).toMatch(/label="Close"/);
    rerender(<IconButton label="   ">{icon}</IconButton>);
    rerender(<IconButton label={undefined as unknown as string}>{icon}</IconButton>);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does not warn for a real label', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<IconButton label="Home">{icon}</IconButton>);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('IconButton: recipe', { timeout: 20_000 }, () => {
  it('has no variant axes of its own: its size axis is Button size, so every Button step composes', () => {
    expect(Object.keys(iconButtonRecipe.classNames.variants)).toEqual([]);
    for (const size of SIZES) {
      render(
        <IconButton label={`size ${size}`} size={size}>
          {icon}
        </IconButton>,
      );
      const classes = screen.getByRole('button', { name: `size ${size}` }).className.split(' ');
      expect(classes).toContain(buttonRecipe.classNames.variants.size[size]);
      expect(classes).toContain(iconButtonRecipe.classNames.base);
    }
  });

  it('passes every variant, colorScheme and radius step to Button and keeps Button defaults', () => {
    for (const variant of VARIANTS)
      for (const colorScheme of SCHEMES)
        for (const radius of RADII) {
          const { unmount } = render(
            <IconButton label="x" variant={variant} colorScheme={colorScheme} radius={radius}>
              {icon}
            </IconButton>,
          );
          const classes = screen.getByRole('button').className.split(' ');
          for (const c of buttonRecipe({ variant, colorScheme, radius }).split(' '))
            expect(classes).toContain(c);
          unmount();
        }
    // No IconButton default: it renders exactly Button's defaults (solid, md, accent, md).
    render(<IconButton label="default">{icon}</IconButton>);
    const classes = screen.getByRole('button', { name: 'default' }).className.split(' ');
    for (const c of buttonRecipe().split(' ')) expect(classes).toContain(c);
  });
});

describe('IconButton: lifecycle', () => {
  it('runs idle -> pending -> success with busy attributes and the label as the name throughout', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    render(
      <IconButton label="Copy link" onAction={onAction}>
        {icon}
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'Copy link' });
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Copy link' })).toBe(button);
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    d.resolve();
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    expect(button).not.toHaveAttribute('aria-busy');
    expect(screen.getByRole('button', { name: 'Copy link' })).toBe(button);
  });

  it('a rejection goes to error', async () => {
    const d = deferred();
    render(
      <IconButton label="Save" onAction={() => d.promise}>
        {icon}
      </IconButton>,
    );
    await userEvent.click(screen.getByRole('button'));
    d.reject(new Error('nope'));
    await settle();
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'error');
  });

  it('resetAfter returns success to idle, and 0 keeps the state', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <IconButton label="Save" onAction={() => d.promise} resetAfter={500}>
        {icon}
      </IconButton>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    d.resolve();
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(button).toHaveAttribute('data-state', 'success');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
  });

  it('the displayed state follows the controlled state prop, and a forced pending button stays focusable', () => {
    const { rerender } = render(
      <IconButton label="Save" state="pending">
        {icon}
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).not.toBeDisabled();
    for (const state of ['success', 'error', 'idle'] as const) {
      rerender(
        <IconButton label="Save" state={state}>
          {icon}
        </IconButton>,
      );
      expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('data-state', state);
    }
  });

  it('announces the status labels politely through the real region', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <IconButton
        label="Save"
        onAction={() => d.promise}
        pendingLabel="Saving"
        successLabel="Saved"
        errorLabel="Failed"
      >
        {icon}
      </IconButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(await announced()).toBe('Saving');
    d.resolve();
    await settle();
    expect(await announced()).toBe('Saved');
    expect(politeRegion()).not.toBeNull();
  });

  it('announces the error label on rejection', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <IconButton label="Save" onAction={() => d.promise} errorLabel="Failed">
        {icon}
      </IconButton>,
    );
    fireEvent.click(screen.getByRole('button'));
    d.reject(new Error('nope'));
    await settle();
    expect(await announced()).toBe('Failed');
  });

  // Label in Name (WCAG 2.5.3): an icon-only button draws no status text at
  // all, so no visible text can differ from its aria-label. jsdom has no CSS, so
  // the only honest assertion is that the text is absent from the DOM.
  it.each(['idle', 'pending', 'success', 'error'] as const)(
    'renders no status label text in the %s state: glyph layers only, aria-hidden, name stays the label',
    (state) => {
      const { container } = render(
        <IconButton
          label="Save"
          state={state}
          pendingLabel="Saving"
          successLabel="Saved"
          errorLabel="Failed"
        >
          {icon}
        </IconButton>,
      );
      const button = screen.getByRole('button', { name: 'Save' });
      expect(textNodes(button)).toEqual([]);
      for (const text of ['Saving', 'Saved', 'Failed']) {
        expect(container.textContent).not.toContain(text);
        expect(within(button).queryByText(text)).toBeNull();
      }
      const layers = Array.from(button.children[0]?.children ?? []).slice(1) as HTMLElement[];
      expect(layers).toHaveLength(3);
      for (const layer of layers) expect(layer).toHaveAttribute('aria-hidden', 'true');
      // The check and the cross are svg glyphs (the ring is CSS), and the internal marker never reaches the DOM.
      expect(container.querySelectorAll('[aria-hidden="true"] svg')).toHaveLength(2);
      expect(button).not.toHaveAttribute('data-panux-icon-only');
      expect(button).toHaveAccessibleName('Save');
    },
  );

  it('announces pending, success and error after 100 ms although none is rendered', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <IconButton
        label="Save"
        onAction={() => d.promise}
        pendingLabel="Saving"
        successLabel="Saved"
        errorLabel="Failed"
      >
        {icon}
      </IconButton>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(await announced()).toBe('Saving');
    d.resolve();
    await settle();
    expect(await announced()).toBe('Saved');
    expect(textNodes(button)).toEqual([]);
  });

  it('asChild runs the lifecycle on a link without drawing layers, keeping the label', async () => {
    const d = deferred();
    render(
      <IconButton asChild label="Share" onAction={() => d.promise} pendingLabel="Sharing">
        <a href="/share">{icon}</a>
      </IconButton>,
    );
    const link = screen.getByRole('link', { name: 'Share' });
    await userEvent.click(link);
    expect(link).toHaveAttribute('data-state', 'pending');
    expect(link).toHaveAttribute('aria-busy', 'true');
    expect(link).toHaveAttribute('href', '/share');
    expect(within(link).queryByText('Sharing')).toBeNull();
    d.resolve();
    await settle();
    expect(link).toHaveAttribute('data-state', 'success');
  });
});

describe('IconButton: single-component surface', () => {
  it('the module exports exactly IconButton, a forwardRef component with no static parts', () => {
    expect(Object.keys(IconButtonModule)).toEqual(['IconButton']);
    expect((IconButtonModule.IconButton as unknown as { $$typeof: symbol }).$$typeof).toBe(
      Symbol.for('react.forward_ref'),
    );
    const statics = Object.keys(IconButtonModule.IconButton).filter(
      (key) => !['$$typeof', 'render'].includes(key),
    );
    expect(statics).toEqual([]);
  });

  it('renders on its own with no provider and throws nothing, in every form', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <>
          <IconButton label="plain">{icon}</IconButton>
          <IconButton label="lifecycle" onAction={() => {}}>
            {icon}
          </IconButton>
          <IconButton label="forced" state="success">
            {icon}
          </IconButton>
        </>,
      ),
    ).not.toThrow();
    expect(error).not.toHaveBeenCalled();
  });
});
