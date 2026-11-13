import { act, render, screen, within } from '@testing-library/react';
import { Component, useRef, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLayers } from '../layerStack/layerStack';
import { useDismissable } from '../useDismissable/useDismissable';
import { useFocusTrap, type UseFocusTrapOptions } from './useFocusTrap';

// Setup safety, the bounds of the inert walk (html, shadow roots, announcer root),
// nested-region behaviour and the small tabbable / tabindex rules. The broader
// behaviour lives in useFocusTrap.behavior.test.tsx.

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static caught: unknown;
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    Boundary.caught = error;
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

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

function pressTab(shiftKey = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  document.body.dispatchEvent(event);
  return event;
}

/** An element attached to `parent` (default body), removed after the test. */
const attached: HTMLElement[] = [];
function el(
  parent: Node = document.body,
  tag = 'div',
  attrs: Record<string, string> = {},
): HTMLElement {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  parent.appendChild(node);
  attached.push(node);
  return node;
}
afterEach(() => {
  while (attached.length) attached.pop()!.remove();
  Boundary.caught = undefined;
});

const ANNOUNCER = { 'data-panux-announcer': '' };

describe('useFocusTrap: warns when inertOthers cannot work (container outside document.body)', () => {
  // This is the only test that triggers the warning: warnOnce keeps its
  // "already warned" set for the life of the module.
  it('warns once in development and inerts neither html, head nor body for a container under <html>', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mount = el(document.documentElement);
    const { unmount } = render(
      <Trap options={{ inertOthers: true }}>
        <button>in</button>
      </Trap>,
      { container: mount },
    );
    expect(document.documentElement).not.toHaveAttribute('inert');
    expect(document.head).not.toHaveAttribute('inert');
    expect(document.body).not.toHaveAttribute('inert');
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/inertOthers/);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/document\.body/);
    unmount();
    warn.mockRestore();
  });
});

describe('useFocusTrap: setup safety', () => {
  it('a throw during setup leaves no inert page, no layer and no document listener behind', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const page = el();
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    render(
      <Boundary>
        <Trap options={{ inertOthers: true }}>
          <button
            ref={(node) => {
              // A consumer element whose focus() throws: initial focus is the last setup step.
              if (node)
                node.focus = () => {
                  throw new Error('focus exploded');
                };
            }}
          >
            bad
          </button>
        </Trap>
      </Boundary>,
    );
    expect((Boundary.caught as Error).message).toBe('focus exploded');
    expect(page).not.toHaveAttribute('inert');
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    expect(getLayers()).toHaveLength(0);
    const added = add.mock.calls.map(([type]) => type).sort();
    const removed = remove.mock.calls.map(([type]) => type).sort();
    expect(removed).toEqual(added);
    add.mockRestore();
    remove.mockRestore();
    errorSpy.mockRestore();
  });

  it('a throw from the tabbable scan is rethrown, not swallowed, and also leaves nothing behind', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const page = el();
    const original = Element.prototype.querySelectorAll;
    const spy = vi.spyOn(Element.prototype, 'querySelectorAll').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      if (selector.includes('a[href]')) throw new Error('scan exploded');
      return original.call(this, selector);
    } as typeof Element.prototype.querySelectorAll);
    render(
      <Boundary>
        <Trap options={{ inertOthers: true }} />
      </Boundary>,
    );
    spy.mockRestore();
    expect((Boundary.caught as Error).message).toBe('scan exploded');
    expect(page).not.toHaveAttribute('inert');
    expect(getLayers()).toHaveLength(0);
    errorSpy.mockRestore();
  });
});

describe('useFocusTrap: bounds of the inert walk', () => {
  it('crosses an open shadow root: siblings in the shadow tree and light-DOM siblings of the host go inert, the host does not', () => {
    const page = el();
    const outer = el();
    const lightUncle = el(outer, 'p');
    const host = el(outer, 'div');
    const shadow = host.attachShadow({ mode: 'open' });
    const shadowUncle = el(shadow, 'p');
    const shadowMount = el(shadow, 'div');
    const lightAunt = el(outer, 'p');
    const { unmount } = render(
      <Trap options={{ inertOthers: true }}>
        <button>in</button>
      </Trap>,
      { container: shadowMount },
    );
    expect(shadowUncle).toHaveAttribute('inert');
    expect(lightUncle).toHaveAttribute('inert');
    expect(lightAunt).toHaveAttribute('inert');
    expect(page).toHaveAttribute('inert');
    expect(host).not.toHaveAttribute('inert');
    expect(outer).not.toHaveAttribute('inert');
    expect(shadowMount).not.toHaveAttribute('inert');
    expect(document.body).not.toHaveAttribute('inert');
    expect(document.head).not.toHaveAttribute('inert');
    expect(document.documentElement).not.toHaveAttribute('inert');
    unmount();
    for (const node of [shadowUncle, lightUncle, lightAunt, page]) {
      expect(node).not.toHaveAttribute('inert');
    }
  });

  it('does not warn for a container inside a shadow root whose host is in the body', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const host = el();
    const mount = el(host.attachShadow({ mode: 'open' }));
    const { unmount } = render(<Trap options={{ inertOthers: true }} />, { container: mount });
    expect(warn).not.toHaveBeenCalled();
    unmount();
    warn.mockRestore();
  });

  it('never inerts the [data-panux-announcer] root, at the body level, an ancestor level, the sibling level or inside a shadow tree', () => {
    const bodyAnnouncer = el(document.body, 'div', ANNOUNCER);
    const wrapper = el();
    const wrapperAnnouncer = el(wrapper, 'div', ANNOUNCER);
    const parent = el(wrapper);
    const siblingAnnouncer = el(parent, 'div', ANNOUNCER);
    const plainSibling = el(parent, 'p');
    const mount = el(parent);
    const { unmount } = render(<Trap options={{ inertOthers: true }} />, { container: mount });
    for (const announcer of [bodyAnnouncer, wrapperAnnouncer, siblingAnnouncer]) {
      expect(announcer).not.toHaveAttribute('inert');
    }
    expect(plainSibling).toHaveAttribute('inert');
    unmount();

    const host = el();
    const shadow = host.attachShadow({ mode: 'open' });
    const shadowAnnouncer = el(shadow, 'div', ANNOUNCER);
    const shadowSibling = el(shadow, 'p');
    const shadowMount = el(shadow);
    const second = render(<Trap options={{ inertOthers: true }} />, { container: shadowMount });
    expect(shadowAnnouncer).not.toHaveAttribute('inert');
    expect(bodyAnnouncer).not.toHaveAttribute('inert');
    expect(shadowSibling).toHaveAttribute('inert');
    second.unmount();
  });

  it('never inerts head or body as a sibling of an ancestor, and never <html>', () => {
    const mount = el();
    const { unmount } = render(<Trap options={{ inertOthers: true }} />, { container: mount });
    expect(document.head).not.toHaveAttribute('inert');
    expect(document.body).not.toHaveAttribute('inert');
    expect(document.documentElement).not.toHaveAttribute('inert');
    unmount();
  });
});

describe('useFocusTrap: a trap-only region nested in another overlay that owns an open dismissable layer', () => {
  // Known limitation, documented in the hook's JSDoc: both traps count as
  // active (the top layer contains both containers), so the outer one's Tab
  // wrap can move focus out of the inner region for an instant. The inner
  // trap's own handlers put it straight back, so the settled result is that
  // the innermost region wins, in either registration order.
  function Overlay({ showInner }: { showInner: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    useDismissable(ref, { onDismiss: () => {}, dismissOnFocusOutside: false });
    useFocusTrap(ref);
    return (
      <div ref={ref} data-testid="outer">
        {showInner && (
          <Trap testId="inner">
            <button>r1</button>
            <button>r2</button>
          </Trap>
        )}
        <button>a2</button>
      </div>
    );
  }

  it.each([true, false])(
    'inner region present at mount = %s: Tab and Shift+Tab wrap inside the inner region',
    (atMount) => {
      const view = render(<Overlay showInner={atMount} />);
      if (!atMount) view.rerender(<Overlay showInner />);
      const inner = within(screen.getByTestId('inner'));
      expect(inner.getByText('r1')).toHaveFocus();
      const shiftTab = pressTab(true);
      expect(shiftTab.defaultPrevented).toBe(true);
      expect(inner.getByText('r2')).toHaveFocus();
      pressTab();
      expect(inner.getByText('r1')).toHaveFocus();
      // Focus that lands elsewhere in the outer overlay is pulled back into the inner region.
      act(() => screen.getByText('a2').focus());
      expect(inner.getByText('r1')).toHaveFocus();
      view.unmount();
    },
  );

  it('when the inner region ends, the outer trap is the only one left acting', () => {
    const view = render(<Overlay showInner />);
    view.rerender(<Overlay showInner={false} />);
    act(() => screen.getByText('a2').focus());
    expect(screen.getByText('a2')).toHaveFocus();
    view.unmount();
  });
});

describe('useFocusTrap: tabindex rules', () => {
  it.each(['-1', '-2', '-100'])(
    'treats tabindex="%s" as not tabbable (it is not the wrap target)',
    (value) => {
      render(
        <Trap>
          <button>only</button>
          <div tabIndex={Number(value)}>skipped</div>
        </Trap>,
      );
      expect(screen.getByText('only')).toHaveFocus();
      // With one tabbable element, Tab wraps onto itself and is prevented. If the
      // negative-tabindex div counted, "only" would not be the last item and Tab
      // would be left to the browser.
      expect(pressTab().defaultPrevented).toBe(true);
      expect(pressTab(true).defaultPrevented).toBe(true);
    },
  );

  it('takes the tabindex it added to a container with nothing focusable back off when the trap ends', () => {
    const view = render(<Trap testId="d" options={{ enabled: true }} />);
    const node = screen.getByTestId('d');
    expect(node).toHaveAttribute('tabindex', '-1');
    view.rerender(<Trap testId="d" options={{ enabled: false }} />);
    expect(node).not.toHaveAttribute('tabindex');
    view.unmount();
  });

  it('leaves a tabindex the consumer set on the container in place', () => {
    function Own({ enabled }: { enabled: boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      useFocusTrap(ref, { enabled });
      return <div ref={ref} data-testid="own" tabIndex={-1} />;
    }
    const view = render(<Own enabled />);
    const node = screen.getByTestId('own');
    view.rerender(<Own enabled={false} />);
    expect(node).toHaveAttribute('tabindex', '-1');
    view.unmount();
  });
});
