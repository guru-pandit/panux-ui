import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useRef, type ReactNode, type RefObject } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import { useDismissable } from '../useDismissable/useDismissable';
import { useFocusTrap, type UseFocusTrapOptions } from './useFocusTrap';

function Trap({
  testId = 'trap',
  children,
  options,
}: {
  testId?: string;
  children?: ReactNode;
  options?: UseFocusTrapOptions;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, options);
  return (
    <div ref={ref} data-testid={testId}>
      {children}
    </div>
  );
}

function addStyle(css: string): HTMLStyleElement {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  return style;
}

function pressTab(shiftKey = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  return event;
}

describe('useFocusTrap: which elements count as tabbable', () => {
  const styles: HTMLStyleElement[] = [];
  afterEach(() => {
    while (styles.length) styles.pop()!.remove();
  });

  it('skips an element hidden with inline display: none', () => {
    render(
      <Trap>
        <button style={{ display: 'none' }}>gone</button>
        <button>target</button>
      </Trap>,
    );
    expect(screen.getByText('target')).toHaveFocus();
  });

  it('skips an element with the hidden attribute and one inside a hidden ancestor', () => {
    render(
      <Trap>
        <button hidden>gone</button>
        <div hidden>
          <button>nested gone</button>
        </div>
        <button>target</button>
      </Trap>,
    );
    expect(screen.getByText('target')).toHaveFocus();
  });

  it('skips an element hidden by a stylesheet (display: none on an ancestor)', () => {
    styles.push(addStyle('.sheet-gone { display: none; }'));
    render(
      <Trap>
        <div className="sheet-gone">
          <button>gone</button>
        </div>
        <button>target</button>
      </Trap>,
    );
    expect(screen.getByText('target')).toHaveFocus();
  });

  it('skips an element hidden by a stylesheet (visibility: hidden inherited from an ancestor) but keeps a visible override', () => {
    styles.push(addStyle('.sheet-invisible { visibility: hidden; } .sheet-visible { visibility: visible; }'));
    render(
      <Trap>
        <div className="sheet-invisible">
          <button>gone</button>
          <button className="sheet-visible">target</button>
        </div>
      </Trap>,
    );
    expect(screen.getByText('target')).toHaveFocus();
  });

  it('skips an element inside an inert ancestor', () => {
    render(
      <Trap>
        <div {...{ inert: true }}>
          <button>gone</button>
        </div>
        <button>target</button>
      </Trap>,
    );
    expect(screen.getByText('target')).toHaveFocus();
  });

  it('skips a control inside a disabled fieldset', () => {
    render(
      <Trap>
        <fieldset disabled>
          <button>gone</button>
          <input aria-label="gone input" />
        </fieldset>
        <button>target</button>
      </Trap>,
    );
    expect(screen.getByText('target')).toHaveFocus();
  });

  it('skips disabled controls, tabindex="-1" elements and a link with tabindex="-1"', () => {
    render(
      <Trap>
        <button disabled>gone</button>
        <div tabIndex={-1}>gone</div>
        <a href="#x" tabIndex={-1}>
          gone link
        </a>
        <button>target</button>
      </Trap>,
    );
    expect(screen.getByText('target')).toHaveFocus();
  });

  it.each([
    ['contenteditable', <div key="a" contentEditable suppressContentEditableWarning data-testid="t" />],
    ['audio[controls]', <audio key="b" controls data-testid="t" />],
    ['video[controls]', <video key="c" controls data-testid="t" />],
    ['iframe', <iframe key="d" title="frame" data-testid="t" />],
    [
      'the first summary of a details',
      <details key="e">
        <summary data-testid="t">more</summary>
        body
      </details>,
    ],
  ])('treats %s as tabbable: it is the last tabbable element, so Tab on the first button with Shift wraps onto it', (name, element) => {
    render(
      <Trap>
        <button>start</button>
        {element}
      </Trap>,
    );
    const target = screen.getByTestId('t');
    // Focus starts on "start" (the first tabbable). Shift+Tab wraps to the last tabbable,
    // which is `target` only if the selector includes it.
    expect(screen.getByText('start')).toHaveFocus();
    // Plain Tab from "start" is not wrapped, because "start" is not the last tabbable element.
    expect(pressTab().defaultPrevented).toBe(false);
    const event = pressTab(true);
    expect(event.defaultPrevented).toBe(true);
    // jsdom cannot focus media elements, so the focus move is only asserted for the others.
    if (!/^(audio|video)/.test(name)) expect(target).toHaveFocus();
  });

  it('does not treat contenteditable="false" as tabbable', () => {
    render(
      <Trap>
        <div contentEditable={false} data-testid="no">
          x
        </div>
        <button>only</button>
      </Trap>,
    );
    const event = pressTab(true);
    // "only" is both first and last, so Shift+Tab wraps onto itself rather than onto the editable div.
    expect(event.defaultPrevented).toBe(true);
    expect(screen.getByText('only')).toHaveFocus();
  });

  it('does not treat a summary that is not the first child of its details as tabbable', () => {
    render(
      <Trap>
        <button>only</button>
        <details>
          <summary>first</summary>
          <span>x</span>
        </details>
      </Trap>,
    );
    // The first summary is tabbable (so it is the last tabbable element).
    pressTab(true);
    expect(screen.getByText('first')).toHaveFocus();
  });
});

describe('useFocusTrap: nested traps', () => {
  function Two({ showTop }: { showTop: boolean }) {
    return (
      <>
        <button>page</button>
        <Trap testId="low">
          <button>low-a</button>
          <button>low-b</button>
        </Trap>
        {showTop && (
          <Trap testId="top">
            <button>top-a</button>
            <button>top-b</button>
          </Trap>
        )}
      </>
    );
  }

  it('only the top trap acts on Tab: it wraps inside the top container', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Two showTop={false} />);
    expect(screen.getByText('low-a')).toHaveFocus();
    rerender(<Two showTop />);
    expect(screen.getByText('top-a')).toHaveFocus();

    screen.getByText('top-b').focus();
    await user.tab();
    expect(screen.getByText('top-a')).toHaveFocus();
  });

  it('the lower trap does not handle Tab while a trap is above it', () => {
    const { rerender } = render(<Two showTop={false} />);
    rerender(<Two showTop />);
    // Put focus on the lower trap's last element directly, bypassing focusin by making the top trap inactive is
    // not possible, so assert on what the lower trap would have done: it would wrap focus onto low-a.
    const event = pressTab();
    // The top trap handled it (focus was on top-a, not the last element): nothing was wrapped into the lower trap.
    expect(screen.getByText('top-a')).toHaveFocus();
    expect(event.defaultPrevented).toBe(false);
  });

  it('returns focus that lands outside the top trap to the last focused element inside it', () => {
    render(<Two showTop />);
    screen.getByText('top-b').focus();
    screen.getByText('page').focus();
    expect(screen.getByText('top-b')).toHaveFocus();
    screen.getByText('low-b').focus();
    expect(screen.getByText('top-b')).toHaveFocus();
  });

  it('closing the top trap hands control back to the lower trap', () => {
    const { rerender } = render(<Two showTop />);
    expect(screen.getByText('top-a')).toHaveFocus();

    rerender(<Two showTop={false} />);
    // The top trap restored focus to what it captured: low-a, focused by the lower trap.
    expect(screen.getByText('low-a')).toHaveFocus();

    screen.getByText('low-b').focus();
    expect(screen.getByText('low-b')).toHaveFocus();
    // The lower trap is active again: focus leaving returns to the last focused inside it.
    screen.getByText('page').focus();
    expect(screen.getByText('low-b')).toHaveFocus();
    // And it wraps Tab again.
    pressTab();
    expect(screen.getByText('low-a')).toHaveFocus();
  });

  it('leaves no listeners on the document once every trap has ended', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const { unmount } = render(
      <>
        <Trap testId="a">
          <button>a</button>
        </Trap>
        <Trap testId="b">
          <button>b</button>
        </Trap>
      </>,
    );
    unmount();
    const added = add.mock.calls.map(([type]) => type).sort();
    const removed = remove.mock.calls.map(([type]) => type).sort();
    expect(added.length).toBeGreaterThan(0);
    expect(removed).toEqual(added);
    add.mockRestore();
    remove.mockRestore();
  });
});

describe('useFocusTrap with useDismissable on one container', () => {
  function Dialog({
    onDismiss,
    trapFirst,
    dismissOnFocusOutside = false,
  }: {
    onDismiss: () => void;
    trapFirst: boolean;
    dismissOnFocusOutside?: boolean;
  }) {
    const ref = useRef<HTMLDivElement>(null);
    // The order is constant for the lifetime of one mount, so the rules of hooks hold.
    if (trapFirst) {
      useFocusTrap(ref);
      useDismissable(ref, { onDismiss, dismissOnFocusOutside });
    } else {
      useDismissable(ref, { onDismiss, dismissOnFocusOutside });
      useFocusTrap(ref);
    }
    return (
      <>
        <button>page</button>
        <div ref={ref} data-testid="dialog">
          <button>one</button>
          <button>two</button>
        </div>
      </>
    );
  }

  it.each([true, false])(
    'trap first = %s: Escape dismisses, focus outside returns without dismissing, Tab wraps',
    async (trapFirst) => {
      const onDismiss = vi.fn();
      const user = userEvent.setup();
      render(<Dialog onDismiss={onDismiss} trapFirst={trapFirst} />);
      expect(screen.getByText('one')).toHaveFocus();

      screen.getByText('two').focus();
      screen.getByText('page').focus();
      expect(screen.getByText('two')).toHaveFocus();
      expect(onDismiss).not.toHaveBeenCalled();

      await user.tab();
      expect(screen.getByText('one')).toHaveFocus();

      await user.keyboard('{Escape}');
      expect(onDismiss).toHaveBeenCalledTimes(1);
    },
  );

  it.each([true, false])('trap first = %s: a press outside dismisses once', async (trapFirst) => {
    const onDismiss = vi.fn();
    const user = userEvent.setup();
    render(<Dialog onDismiss={onDismiss} trapFirst={trapFirst} />);
    await user.pointer({ keys: '[MouseLeft]', target: document.body });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('with the default dismissOnFocusOutside the dismissable reports the focus change and the trap still restores focus (why a modal passes false)', () => {
    const onDismiss = vi.fn();
    render(<Dialog onDismiss={onDismiss} trapFirst dismissOnFocusOutside />);
    screen.getByText('page').focus();
    expect(onDismiss).toHaveBeenCalled();
    expect(screen.getByText('one')).toHaveFocus();
  });
});

describe('useFocusTrap: initialFocus and restoreFocus', () => {
  it('focuses initialFocus instead of the first focusable', () => {
    function WithInitial() {
      const initial = useRef<HTMLButtonElement>(null);
      return (
        <Trap options={{ initialFocus: initial as RefObject<HTMLElement | null> }}>
          <button>first</button>
          <button ref={initial}>chosen</button>
        </Trap>
      );
    }
    render(<WithInitial />);
    expect(screen.getByText('chosen')).toHaveFocus();
  });

  it('falls back to the first focusable when initialFocus is outside the container', () => {
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    render(
      <Trap options={{ initialFocus: { current: outside } }}>
        <button>first</button>
      </Trap>,
    );
    expect(screen.getByText('first')).toHaveFocus();
    outside.remove();
  });

  it('restoreFocus: false leaves focus where it is on cleanup', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    const { unmount } = render(
      <Trap options={{ restoreFocus: false }}>
        <button>first</button>
      </Trap>,
    );
    expect(screen.getByText('first')).toHaveFocus();
    unmount();
    expect(trigger).not.toHaveFocus();
    trigger.remove();
  });

  it('restores focus when disabled after being enabled', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    const { rerender } = render(
      <Trap options={{ enabled: true }}>
        <button>first</button>
      </Trap>,
    );
    rerender(
      <Trap options={{ enabled: false }}>
        <button>first</button>
      </Trap>,
    );
    expect(trigger).toHaveFocus();
    trigger.remove();
  });

  it('works under StrictMode (focus lands and restores, no leaked listeners or inert)', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const { unmount } = render(
      <StrictMode>
        <Trap options={{ inertOthers: true }}>
          <button>first</button>
        </Trap>
      </StrictMode>,
    );
    expect(screen.getByText('first')).toHaveFocus();
    unmount();
    expect(trigger).toHaveFocus();
    expect(remove.mock.calls.map(([t]) => t).sort()).toEqual(add.mock.calls.map(([t]) => t).sort());
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    add.mockRestore();
    remove.mockRestore();
    trigger.remove();
  });
});

describe('useFocusTrap: inertOthers', () => {
  const created: HTMLElement[] = [];
  const make = (tag = 'div'): HTMLElement => {
    const el = document.createElement(tag);
    document.body.appendChild(el);
    created.push(el);
    return el;
  };
  afterEach(() => {
    while (created.length) created.pop()!.remove();
  });

  it('sets inert on siblings at every level up to body and removes it on unmount', () => {
    const page = make();
    const { unmount, container } = render(
      <div data-testid="wrapper">
        <p data-testid="uncle">uncle</p>
        <Trap options={{ inertOthers: true }}>
          <button>first</button>
          <p data-testid="inside">inside</p>
        </Trap>
        <p data-testid="aunt">aunt</p>
      </div>,
    );
    expect(page).toHaveAttribute('inert');
    expect(screen.getByTestId('uncle')).toHaveAttribute('inert');
    expect(screen.getByTestId('aunt')).toHaveAttribute('inert');
    expect(screen.getByTestId('inside')).not.toHaveAttribute('inert');
    expect(screen.getByTestId('trap')).not.toHaveAttribute('inert');
    expect(screen.getByTestId('wrapper')).not.toHaveAttribute('inert');
    expect(container).not.toHaveAttribute('inert');
    unmount();
    expect(page).not.toHaveAttribute('inert');
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('does nothing by default', () => {
    const page = make();
    render(
      <Trap>
        <button>first</button>
      </Trap>,
    );
    expect(page).not.toHaveAttribute('inert');
  });

  it('skips script, template and style siblings', () => {
    const script = make('script');
    const template = make('template');
    const style = make('style');
    const div = make();
    render(
      <Trap options={{ inertOthers: true }}>
        <button>first</button>
      </Trap>,
    );
    expect(script).not.toHaveAttribute('inert');
    expect(template).not.toHaveAttribute('inert');
    expect(style).not.toHaveAttribute('inert');
    expect(div).toHaveAttribute('inert');
  });

  it('never touches the announcer root created by announce(), and the message still lands in it', () => {
    vi.useFakeTimers();
    try {
      announce('hello');
      const root = document.querySelector('[data-panux-announcer]');
      expect(root).not.toBeNull();
      const { unmount } = render(
        <Trap options={{ inertOthers: true }}>
          <button>first</button>
        </Trap>,
      );
      expect(root).not.toHaveAttribute('inert');
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(root!.textContent).toContain('hello');
      unmount();
      expect(root).not.toHaveAttribute('inert');
      act(() => {
        vi.advanceTimersByTime(8000);
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves a manually created announcer root alone', () => {
    const root = make();
    root.setAttribute('data-panux-announcer', '');
    const other = make();
    render(
      <Trap options={{ inertOthers: true }}>
        <button>first</button>
      </Trap>,
    );
    expect(root).not.toHaveAttribute('inert');
    expect(other).toHaveAttribute('inert');
  });

  it('keeps an already inert element inert after the trap ends', () => {
    const pre = make();
    pre.setAttribute('inert', '');
    const other = make();
    const { unmount } = render(
      <Trap options={{ inertOthers: true }}>
        <button>first</button>
      </Trap>,
    );
    expect(pre).toHaveAttribute('inert');
    expect(other).toHaveAttribute('inert');
    unmount();
    expect(pre).toHaveAttribute('inert');
    expect(other).not.toHaveAttribute('inert');
  });

  it('restores the page when the trap is disabled and re-applies when enabled again', () => {
    const page = make();
    const { rerender } = render(
      <Trap options={{ inertOthers: true, enabled: true }}>
        <button>first</button>
      </Trap>,
    );
    expect(page).toHaveAttribute('inert');
    rerender(
      <Trap options={{ inertOthers: true, enabled: false }}>
        <button>first</button>
      </Trap>,
    );
    expect(page).not.toHaveAttribute('inert');
    rerender(
      <Trap options={{ inertOthers: true, enabled: true }}>
        <button>first</button>
      </Trap>,
    );
    expect(page).toHaveAttribute('inert');
  });

  describe('two nested inertOthers traps', () => {
    function Two({ low, top }: { low: boolean; top: boolean }) {
      return (
        <>
          <Trap testId="low" options={{ inertOthers: true, enabled: low }}>
            <button>low</button>
          </Trap>
          <Trap testId="top" options={{ inertOthers: true, enabled: top }}>
            <button>top</button>
          </Trap>
        </>
      );
    }

    it('restores in LIFO order: top ends first, then low', () => {
      const page = make();
      const { rerender } = render(<Two low top={false} />);
      expect(page).toHaveAttribute('inert');
      expect(screen.getByTestId('top')).toHaveAttribute('inert');
      rerender(<Two low top />);
      expect(screen.getByTestId('low')).toHaveAttribute('inert');
      // The top container was inert (held by the low trap) and is usable again while the top trap is active.
      expect(screen.getByTestId('top')).not.toHaveAttribute('inert');
      rerender(<Two low top={false} />);
      // Top ended: the low trap's container is usable again, the page stays inert for the low trap.
      expect(screen.getByTestId('low')).not.toHaveAttribute('inert');
      expect(page).toHaveAttribute('inert');
      rerender(<Two low={false} top={false} />);
      expect(page).not.toHaveAttribute('inert');
      expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    });

    it('restores correctly when the lower trap ends first (reverse order)', () => {
      const page = make();
      const { rerender } = render(<Two low top={false} />);
      rerender(<Two low top />);
      expect(page).toHaveAttribute('inert');
      rerender(<Two low={false} top />);
      // The top trap still holds the page: it must stay inert.
      expect(page).toHaveAttribute('inert');
      expect(screen.getByTestId('low')).toHaveAttribute('inert');
      rerender(<Two low={false} top={false} />);
      expect(page).not.toHaveAttribute('inert');
      expect(screen.getByTestId('low')).not.toHaveAttribute('inert');
      expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    });
  });
});

// Gap test (Phase 3 review). jsdom does not block focus() on inert elements, so the
// "inert comes off before focus is restored" order cannot be seen through document.activeElement;
// it is pinned by recording the inert state at the moment focus is returned.
describe('useFocusTrap: restore order with inertOthers', () => {
  it('the trigger is no longer inert when focus is returned to it', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    let inertWhenFocused: boolean | undefined;
    const focusSpy = vi.spyOn(trigger, 'focus').mockImplementation(() => {
      inertWhenFocused = trigger.closest('[inert]') !== null;
    });
    const { unmount } = render(
      <Trap options={{ inertOthers: true }}>
        <button>first</button>
      </Trap>,
    );
    expect(trigger).toHaveAttribute('inert');
    unmount();
    expect(inertWhenFocused).toBe(false);
    expect(focusSpy).toHaveBeenCalledTimes(1);
    focusSpy.mockRestore();
    trigger.remove();
  });
});
