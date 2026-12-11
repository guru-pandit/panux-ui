import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useDismissable } from '../useDismissable/useDismissable';
import { flush, isOpen, item, SelectFixture, trigger } from './selectTestUtils';

/** A stand-in for a Dialog: one layer on the shared stack that closes itself. */
function Overlay({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  useDismissable(ref, {
    enabled: open,
    onDismiss: () => {
      onClose?.();
      setOpen(false);
    },
  });
  return open ? (
    <div ref={ref} data-testid="overlay">
      {children}
    </div>
  ) : null;
}

describe('Select layers: Escape', () => {
  it('Escape closes the select and nothing else; focus stays on the trigger', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    await user.keyboard('{Escape}');
    expect(isOpen()).toBe(false);
    expect(trigger()).toHaveFocus();
  });

  it('inside an overlay, the first Escape closes only the select, the second the overlay', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Overlay onClose={onClose}>
        <SelectFixture />
      </Overlay>,
    );
    await user.click(trigger());
    await user.keyboard('{Escape}');
    expect(isOpen()).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('overlay')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('once closed the select leaves the stack: Escape goes to the layer below', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Overlay onClose={onClose}>
        <SelectFixture />
      </Overlay>,
    );
    await user.click(trigger());
    await user.click(item('apple'));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Escape while an IME composes is ignored', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    fireEvent.keyDown(document.body, { key: 'Escape', isComposing: true });
    expect(isOpen()).toBe(true);
  });
});

describe('Select layers: pressing outside', () => {
  it('a mouse press outside closes the select and does not close the overlay below', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <Overlay onClose={onClose}>
          <SelectFixture />
        </Overlay>
        <button data-testid="outside">outside</button>
      </>,
    );
    await user.click(trigger());
    expect(isOpen()).toBe(true);
    fireEvent.pointerDown(screen.getByTestId('outside'), { pointerType: 'mouse', button: 0 });
    expect(isOpen()).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('a press inside the list does not dismiss', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    fireEvent.pointerDown(item('cherry'), { pointerType: 'mouse', button: 0 });
    expect(isOpen()).toBe(true);
  });

  it('a press on the trigger is not an outside press (the trigger toggles it)', async () => {
    render(<SelectFixture defaultOpen />);
    await flush();
    fireEvent.pointerDown(trigger(), { pointerType: 'mouse', button: 0 });
    expect(isOpen()).toBe(false);
  });

  it('a touch press outside waits for its click', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SelectFixture />
        <button data-testid="outside">outside</button>
      </>,
    );
    await user.click(trigger());
    const outside = screen.getByTestId('outside');
    fireEvent.pointerDown(outside, { pointerType: 'touch', button: 0 });
    expect(isOpen()).toBe(true);
    fireEvent.click(outside);
    expect(isOpen()).toBe(false);
  });

  it('a touch that becomes a scroll (pointercancel) does not dismiss', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SelectFixture />
        <button data-testid="outside">outside</button>
      </>,
    );
    await user.click(trigger());
    const outside = screen.getByTestId('outside');
    fireEvent.pointerDown(outside, { pointerType: 'touch', button: 0 });
    fireEvent.pointerCancel(outside, { pointerType: 'touch' });
    fireEvent.click(outside);
    expect(isOpen()).toBe(true);
  });

  it('focus moving to another control dismisses and is not pulled back', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SelectFixture />
        <button data-testid="other">other</button>
      </>,
    );
    await user.click(trigger());
    act(() => screen.getByTestId('other').focus());
    expect(isOpen()).toBe(false);
    expect(screen.getByTestId('other')).toHaveFocus();
  });
});

describe('Select layers: focus and scroll', () => {
  it('focus lost to the page is brought back to the trigger when the list closes', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    act(() => trigger().blur());
    await user.keyboard('{Escape}');
    expect(trigger()).toHaveFocus();
  });

  it('choosing an item restores focus to the trigger even when it was lost', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    act(() => trigger().blur());
    fireEvent.click(item('banana'));
    expect(trigger()).toHaveFocus();
  });

  it('does not lock scrolling or change the body', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    const before = document.body.getAttribute('style');
    await user.click(trigger());
    expect(document.body.getAttribute('style')).toBe(before);
    expect(document.body.style.overflow).toBe('');
    expect(document.body.style.paddingRight).toBe('');
  });

  it('the select does not register a layer while closed', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Overlay onClose={onClose}>
        <SelectFixture />
      </Overlay>,
    );
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
