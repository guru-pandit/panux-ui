import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import * as ButtonModule from './Button';
import { buttonRecipe } from './Button.css';
import {
  announced,
  deferred,
  politeRegion,
  removeAnnouncer,
  settle,
} from './__fixtures__/lifecycle';

const VARIANTS = ['solid', 'subtle', 'outline', 'ghost'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;

/**
 * The two render paths: with neither `onAction` nor `state` the plain element,
 * with either the lifecycle path (`ActionButton` plus the status layers). Every
 * shared behavior runs against both.
 */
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

describe.each(PATHS)('Button (%s path): shared behavior', (_name, extra) => {
  it('renders a button with the role, the accessible name and type="button"', () => {
    render(<Button {...extra}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(button).not.toHaveAttribute('data-disabled');
    expect(button).not.toHaveAttribute('aria-disabled');
  });

  it('an explicit type wins over the default', () => {
    render(
      <Button {...extra} type="submit">
        Go
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
  });

  it.each(VARIANTS.flatMap((v) => SIZES.map((s) => [v, s] as const)))(
    'applies the variant=%s size=%s classes',
    (variant, size) => {
      render(
        <Button {...extra} variant={variant} size={size}>
          x
        </Button>,
      );
      expect(screen.getByRole('button').className).toBe(buttonRecipe({ variant, size }));
    },
  );

  it.each(SCHEMES.flatMap((c) => RADII.map((r) => [c, r] as const)))(
    'applies the colorScheme=%s radius=%s classes',
    (colorScheme, radius) => {
      render(
        <Button {...extra} colorScheme={colorScheme} radius={radius}>
          x
        </Button>,
      );
      expect(screen.getByRole('button').className).toBe(buttonRecipe({ colorScheme, radius }));
    },
  );

  it('forwards the ref to the button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button {...extra} ref={ref}>
        x
      </Button>,
    );
    expect(ref.current).toBe(screen.getByRole('button'));
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it('spreads DOM props and merges className after the recipe class', () => {
    render(
      <Button
        {...extra}
        id="b1"
        className="mine"
        data-testid="probe"
        aria-label="Save draft"
        title="t"
      >
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save draft' });
    expect(button).toHaveAttribute('id', 'b1');
    expect(button).toHaveAttribute('data-testid', 'probe');
    expect(button).toHaveAttribute('title', 't');
    expect(button.className).toBe(`${buttonRecipe()} mine`);
  });

  it('a consumer data-state cannot override the real state', () => {
    render(
      <Button {...extra} data-state="success">
        x
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'idle');
  });

  it('activates with Enter (keydown) and Space (keyup) on the native button', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button {...extra} onClick={onClick}>
        Save
      </Button>,
    );
    await user.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('runs onClick first and a preventDefault there skips onAction', async () => {
    const onAction = vi.fn();
    const onClick = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <Button onAction={onAction} onClick={onClick}>
        x
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('native disabled: attribute plus data-disabled, and no click', async () => {
    const onClick = vi.fn();
    render(
      <Button {...extra} disabled onClick={onClick}>
        x
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled', '');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('asChild with an anchor keeps its href, gets the attributes and sets no type', () => {
    render(
      <Button {...extra} asChild variant="outline" id="a1">
        <a href="/docs">Docs</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Docs' });
    expect(link).toHaveAttribute('href', '/docs');
    expect(link).toHaveAttribute('id', 'a1');
    expect(link).toHaveAttribute('data-state', 'idle');
    expect(link).not.toHaveAttribute('type');
    expect(link.className).toBe(buttonRecipe({ variant: 'outline' }));
  });

  it('asChild forwards the ref to the child element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button {...extra} asChild ref={ref}>
        <a href="/docs">Docs</a>
      </Button>,
    );
    expect(ref.current).toBe(screen.getByRole('link'));
    expect(ref.current).toBeInstanceOf(HTMLAnchorElement);
  });

  it('asChild keeps the child className and own handlers', async () => {
    const onClick = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <Button {...extra} asChild>
        <a href="/docs" className="child" onClick={onClick}>
          Docs
        </a>
      </Button>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveClass('child');
    await userEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders under StrictMode with the same output', () => {
    render(
      <StrictMode>
        <Button {...extra}>Save</Button>
      </StrictMode>,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('data-state', 'idle');
  });
});

describe('Button: the two render paths take identical attributes (parity)', () => {
  const cases: [string, Parameters<typeof Button>[0]][] = [
    ['defaults', { children: 'x' }],
    [
      'variants',
      { children: 'x', variant: 'ghost', size: 'lg', colorScheme: 'danger', radius: 'full' },
    ],
    ['disabled', { children: 'x', disabled: true }],
    ['passthrough', { children: 'x', id: 'i', className: 'c', 'aria-label': 'L', title: 'T' }],
    ['submit', { children: 'x', type: 'submit' }],
    // The component owns data-disabled: a stray one is removed on both paths.
    [
      'stray data-disabled',
      { children: 'x', 'data-disabled': 'x' } as Parameters<typeof Button>[0],
    ],
  ];

  function attributes(el: Element) {
    return Object.fromEntries(el.getAttributeNames().map((n) => [n, el.getAttribute(n)]));
  }

  it.each(cases)('button attributes match: %s', (_name, props) => {
    const plain = render(<Button {...props} />);
    const a = attributes(plain.container.firstElementChild!);
    plain.unmount();
    const lifecycle = render(<Button {...props} onAction={() => {}} />);
    expect(attributes(lifecycle.container.firstElementChild!)).toEqual(a);
  });

  it('asChild attributes match (anchor child)', () => {
    const child = <a href="/x">x</a>;
    const plain = render(
      <Button asChild variant="subtle">
        {child}
      </Button>,
    );
    const a = attributes(plain.container.firstElementChild!);
    plain.unmount();
    const lifecycle = render(
      <Button asChild variant="subtle" onAction={() => {}}>
        {child}
      </Button>,
    );
    expect(attributes(lifecycle.container.firstElementChild!)).toEqual(a);
  });
});

describe('Button: state layers (lifecycle path only)', () => {
  it('the plain path renders the children directly, with no layers', () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole('button');
    expect(button.querySelector('[aria-hidden]')).toBeNull();
    expect(button.children).toHaveLength(0);
    expect(button.textContent).toBe('Save');
  });

  it('the lifecycle path renders one label layer and three aria-hidden status layers in one stack', () => {
    render(
      <Button onAction={() => {}} pendingLabel="Saving" successLabel="Saved" errorLabel="Failed">
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    const stack = button.children[0] as HTMLElement;
    expect(button.children).toHaveLength(1);
    expect(stack.children).toHaveLength(4);
    const [label, pending, success, error] = Array.from(stack.children) as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    expect(label).not.toHaveAttribute('aria-hidden');
    expect(label.textContent).toBe('Save');
    for (const layer of [pending, success, error]) {
      expect(layer).toHaveAttribute('aria-hidden', 'true');
    }
    expect(pending.textContent).toBe('Saving');
    expect(success.textContent).toBe('Saved');
    expect(error.textContent).toBe('Failed');
    // The children render exactly once: the status layers never copy them.
    expect(screen.getAllByText('Save')).toHaveLength(1);
    expect(label.querySelectorAll('svg')).toHaveLength(0);
    expect(success.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(error.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('asChild draws no layers on the lifecycle path but still sets the state', () => {
    render(
      <Button asChild state="pending">
        <a href="/x">Go</a>
      </Button>,
    );
    const link = screen.getByRole('link');
    expect(link.children).toHaveLength(0);
    expect(link).toHaveAttribute('data-state', 'pending');
    expect(link).toHaveAttribute('aria-busy', 'true');
  });

  it('the accessible name never changes across idle, pending and success', async () => {
    const d = deferred();
    render(
      <Button onAction={() => d.promise} pendingLabel="Saving" successLabel="Saved">
        Save
      </Button>,
    );
    const nameOf = () => screen.getByRole('button').textContent;
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'pending');
    // Found by the ORIGINAL label while pending: the label layer is still in the tree.
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(nameOf()).toContain('Save');
    d.resolve();
    await settle();
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'success');
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });
});

describe('Button: lifecycle', () => {
  it('goes idle -> pending -> success with busy attributes while pending, never disabled', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    render(<Button onAction={onAction}>Save</Button>);
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    expect(button).not.toHaveAttribute('disabled');
    d.resolve();
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button).not.toHaveAttribute('aria-disabled');
  });

  it('a rejection goes to error', async () => {
    const d = deferred();
    render(<Button onAction={() => d.promise}>Save</Button>);
    await userEvent.click(screen.getByRole('button'));
    d.reject(new Error('nope'));
    await settle();
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'error');
  });

  it('keeps focus on the button through pending, success and the return to idle', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const d = deferred();
    render(<Button onAction={() => d.promise}>Save</Button>);
    const button = screen.getByRole('button');
    await user.tab();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('data-state', 'pending');
    expect(document.activeElement).toBe(button);
    d.resolve();
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    expect(document.activeElement).toBe(button);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(document.activeElement).toBe(button);
  });

  it('a second click while pending calls neither onClick nor onAction', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    const onClick = vi.fn();
    render(
      <Button onAction={onAction} onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button);
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a double click and Enter inside a form submit once', async () => {
    const d = deferred();
    const onSubmit = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" onAction={() => d.promise}>
          Send
        </Button>
      </form>,
    );
    const user = userEvent.setup();
    await user.dblClick(screen.getByRole('button'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await user.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('returns from success to idle after the default 2000 ms', async () => {
    vi.useFakeTimers();
    render(<Button onAction={() => Promise.resolve()}>Save</Button>);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    await settle();
    expect(button).toHaveAttribute('data-state', 'success');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1999);
    });
    expect(button).toHaveAttribute('data-state', 'success');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
  });

  it('resetAfter sets a custom delay, and 0 keeps the state', async () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <Button resetAfter={300} onAction={() => Promise.resolve()}>
        Save
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    await settle();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(310);
    });
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'idle');
    unmount();

    render(
      <Button resetAfter={0} onAction={() => Promise.resolve()}>
        Save
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    await settle();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'success');
  });
});

describe('Button: announcements', () => {
  it('announces the labels politely after the announcer delay', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <Button
        onAction={() => d.promise}
        pendingLabel="Saving"
        successLabel="Saved"
        errorLabel="Failed"
      >
        Save
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(await announced()).toBe('Saving');
    d.resolve();
    await settle();
    expect(await announced()).toBe('Saved');
  });

  it('announces the error label on rejection', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(
      <Button onAction={() => d.promise} errorLabel="Failed">
        Save
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    d.reject(new Error('x'));
    await settle();
    expect(await announced()).toBe('Failed');
  });

  it('announces nothing without labels, and not on first render', async () => {
    vi.useFakeTimers();
    const d = deferred();
    render(<Button onAction={() => d.promise}>Save</Button>);
    expect(politeRegion()).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(await announced()).toBe('');
  });
});

describe('Button: controlled state', () => {
  it('renders each of the four states side by side, forced without onAction', () => {
    render(
      <>
        {(['idle', 'pending', 'success', 'error'] as const).map((s) => (
          <Button key={s} state={s} data-testid={s}>
            {s}
          </Button>
        ))}
      </>,
    );
    for (const s of ['idle', 'pending', 'success', 'error'] as const) {
      expect(screen.getByTestId(s)).toHaveAttribute('data-state', s);
    }
    expect(screen.getByTestId('pending')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('idle')).not.toHaveAttribute('aria-busy');
  });

  it('a forced pending button is never natively disabled, so it stays focusable', () => {
    render(<Button state="pending">Save</Button>);
    const button = screen.getByRole('button');
    expect(button).not.toBeDisabled();
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    button.focus();
    expect(button).toHaveFocus();
  });

  it('the displayed state follows the prop while onStateChange reports the transitions', async () => {
    const d = deferred();
    const onStateChange = vi.fn();
    render(
      <Button state="idle" onStateChange={onStateChange} onAction={() => d.promise}>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onStateChange).toHaveBeenCalledWith('pending');
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'idle');
    d.resolve();
    await settle();
    expect(onStateChange).toHaveBeenCalledWith('success');
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'idle');
  });

  it('warns once when it switches from controlled to uncontrolled', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(
      <Button state="pending" onAction={() => {}}>
        x
      </Button>,
    );
    expect(warn).not.toHaveBeenCalled();
    rerender(<Button onAction={() => {}}>x</Button>);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/controlled/i);
    rerender(
      <Button state="success" onAction={() => {}}>
        x
      </Button>,
    );
    rerender(<Button onAction={() => {}}>x</Button>);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

// `warnOnce` keeps a module-level set per key for the whole file, so each key
// is triggered exactly once here and the order of these tests is part of them.
describe('Button: disabled asChild link', () => {
  it('plain path: aria-disabled, data-disabled, click prevented, one dev warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onClick = vi.fn();
    const { rerender } = render(
      <Button asChild disabled onClick={onClick}>
        <a href="/x">Go</a>
      </Button>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('data-disabled', '');
    expect(link).not.toHaveAttribute('disabled');
    expect(link).toHaveAttribute('href', '/x');
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => {
      link.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/Button with `asChild` and `disabled`/);
    rerender(
      <Button asChild disabled onClick={onClick}>
        <a href="/x">Go</a>
      </Button>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('lifecycle path: the same attributes and a prevented click', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onAction = vi.fn();
    render(
      <Button asChild disabled onAction={onAction}>
        <a href="/x">Go</a>
      </Button>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('data-disabled', '');
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => {
      link.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(onAction).not.toHaveBeenCalled();
    // Both paths share one warnOnce key (core button-state), and the plain-path
    // test above already triggered it, so this path warns nothing more.
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('Button: asChild with the lifecycle', () => {
  it('runs the whole lifecycle on a link: attributes, no layers, the child keeps its own props', async () => {
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button asChild ref={ref} onAction={onAction} variant="outline">
        <a href="#top" className="child" data-mine="1">
          Go
        </a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Go' });
    expect(ref.current).toBe(link);
    expect(link).toHaveAttribute('data-state', 'idle');
    expect(link).toHaveClass('child');
    expect(link).toHaveAttribute('data-mine', '1');
    expect(link).not.toHaveAttribute('type');
    await userEvent.click(link);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(link).toHaveAttribute('data-state', 'pending');
    expect(link).toHaveAttribute('aria-busy', 'true');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('href', '#top');
    expect(link.children).toHaveLength(0);
    // Re-entry is ignored while pending.
    await userEvent.click(link);
    expect(onAction).toHaveBeenCalledTimes(1);
    d.resolve();
    await settle();
    expect(link).toHaveAttribute('data-state', 'success');
    expect(link).not.toHaveAttribute('aria-busy');
    expect(link).not.toHaveAttribute('aria-disabled');
    expect(link).toHaveClass('child');
  });

  it('a rejection on a link goes to error and keeps the link usable', async () => {
    const d = deferred();
    render(
      <Button asChild onAction={() => d.promise}>
        <a href="#top">Go</a>
      </Button>,
    );
    await userEvent.click(screen.getByRole('link'));
    d.reject(new Error('nope'));
    await settle();
    expect(screen.getByRole('link')).toHaveAttribute('data-state', 'error');
    expect(screen.getByRole('link')).not.toHaveAttribute('aria-busy');
  });

  it('state without onAction on a link forces the state and draws no layers', () => {
    render(
      <Button asChild state="error">
        <a href="#top">Go</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Go' });
    expect(link).toHaveAttribute('data-state', 'error');
    expect(link.children).toHaveLength(0);
  });
});

describe('Button: what a consumer cannot override, and inert clicks', () => {
  it.each(PATHS)('%s: data-disabled stays empty when disabled', (_name, extra) => {
    render(
      <Button {...extra} disabled data-disabled="x">
        x
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveAttribute('data-disabled', '');
  });

  it.each(PATHS)('%s: a stray data-disabled is removed when not disabled', (_name, extra) => {
    render(
      <Button {...extra} data-disabled="x">
        x
      </Button>,
    );
    expect(screen.getByRole('button')).not.toHaveAttribute('data-disabled');
  });

  it.each(PATHS)(
    '%s: a disabled asChild link prevents the click and runs no handler (click guard parity)',
    (name) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const onClick = vi.fn();
      const onAction = vi.fn();
      render(
        <Button
          asChild
          disabled
          onClick={onClick}
          onAction={name === 'plain' ? undefined : onAction}
        >
          <a href="/x">Go</a>
        </Button>,
      );
      const event = new MouseEvent('click', { bubbles: true, cancelable: true });
      act(() => {
        screen.getByRole('link').dispatchEvent(event);
      });
      expect(event.defaultPrevented).toBe(true);
      expect(onClick).not.toHaveBeenCalled();
      expect(onAction).not.toHaveBeenCalled();
    },
  );

  it.each(PATHS)(
    '%s: aria-disabled="true" is forced on a disabled asChild link',
    (_name, extra) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <Button {...extra} asChild disabled aria-disabled="false">
          <a href="/x">Go</a>
        </Button>,
      );
      expect(screen.getByRole('link')).toHaveAttribute('aria-disabled', 'true');
    },
  );

  it('a disabled lifecycle button never runs onAction or onClick', async () => {
    const onAction = vi.fn();
    const onClick = vi.fn();
    render(
      <Button disabled onAction={onAction} onClick={onClick}>
        x
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('button'));
    expect(onAction).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('a forced pending button ignores a click: onClick not called, default prevented', () => {
    const onClick = vi.fn();
    render(
      <Button state="pending" onClick={onClick}>
        x
      </Button>,
    );
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => {
      screen.getByRole('button').dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('a forced pending asChild link ignores a click and keeps its href', () => {
    const onClick = vi.fn();
    render(
      <Button asChild state="pending" onClick={onClick}>
        <a href="#top">Go</a>
      </Button>,
    );
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => {
      screen.getByRole('link').dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('link')).toHaveAttribute('href', '#top');
  });

  it('the default resetAfter also returns error to idle after 2000 ms', async () => {
    vi.useFakeTimers();
    render(<Button onAction={() => Promise.reject(new Error('x'))}>Save</Button>);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    await settle();
    expect(button).toHaveAttribute('data-state', 'error');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1999);
    });
    expect(button).toHaveAttribute('data-state', 'error');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2);
    });
    expect(button).toHaveAttribute('data-state', 'idle');
  });
});

// Button is deliberately not a compound component (no Root, no context, no
// sub-parts), so there is no "used outside Root" error to trigger. What can
// regress is the shape: a part appearing as a static member, or the module
// growing a public export the docs, the spec and the size budget do not know.
describe('Button: single-component surface (no compound parts, no context guard)', () => {
  it('the module exports exactly Button, a forwardRef component with no static parts', () => {
    expect(Object.keys(ButtonModule)).toEqual(['Button']);
    const statics = Object.keys(ButtonModule.Button).filter(
      (key) => !['$$typeof', 'render'].includes(key),
    );
    expect(statics).toEqual([]);
    expect((ButtonModule.Button as unknown as { $$typeof: symbol }).$$typeof).toBe(
      Symbol.for('react.forward_ref'),
    );
  });

  it('renders on its own with no provider and throws nothing, in both forms', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <>
          <Button>plain</Button>
          <Button onAction={() => {}}>lifecycle</Button>
          <Button state="success">forced</Button>
        </>,
      ),
    ).not.toThrow();
    expect(error).not.toHaveBeenCalled();
  });
});
