import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Slider } from './Slider';

function Two(props: React.ComponentProps<typeof Slider.Root>) {
  return (
    <Slider.Root defaultValue={[10, 60]} aria-label="Range" {...props}>
      <Slider.Track data-testid="track">
        <Slider.Range data-testid="range" />
      </Slider.Track>
      <Slider.Thumb data-testid="a" aria-label="Low" />
      <Slider.Thumb data-testid="b" aria-label="High" />
    </Slider.Root>
  );
}

describe('Slider gaps', () => {
  it('a consumer style on a part is kept next to the position variable', () => {
    render(
      <Slider.Root defaultValue={[30]} style={{ color: 'red' }}>
        <Slider.Track />
        <Slider.Thumb data-testid="a" aria-label="v" style={{ opacity: 0.5 }} />
      </Slider.Root>,
    );
    expect(screen.getByTestId('a').style.opacity).toBe('0.5');
    expect(screen.getByTestId('a').style.getPropertyValue('--panux-slider-position')).toBe('0.3');
  });

  it('a range never lets the thumbs cross, and the Range variables follow', () => {
    render(<Two />);
    const high = screen.getByTestId('b').querySelector('input') as HTMLInputElement;
    for (let i = 0; i < 70; i += 1) fireEvent.keyDown(high, { key: 'ArrowLeft' });
    expect(high.value).toBe('10');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-start')).toBe('0.1');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-end')).toBe('0.1');
  });

  it('a Thumb pointer handler of the consumer runs before the drag starts', () => {
    const onPointerDown = vi.fn();
    render(
      <Slider.Root defaultValue={[30]}>
        <Slider.Track />
        <Slider.Thumb data-testid="a" aria-label="v" onPointerDown={onPointerDown} />
      </Slider.Root>,
    );
    fireEvent.pointerDown(screen.getByTestId('a'), { pointerId: 1, button: 0 });
    expect(onPointerDown).toHaveBeenCalledTimes(1);
  });

  it('size, radius and colorScheme never reach the DOM as attributes', () => {
    render(<Two size="lg" radius="full" colorScheme="danger" data-testid="root" />);
    const root = screen.getByTestId('track').parentElement as HTMLElement;
    for (const name of ['size', 'radius', 'colorscheme', 'colorScheme']) {
      expect(root.hasAttribute(name), name).toBe(false);
    }
  });
});

describe('Slider gaps (CP-F3 phase 1)', () => {
  const thumbInput = (index = 0) =>
    screen.getByTestId(index === 0 ? 'a' : 'b').querySelector('input') as HTMLInputElement;
  const root = () => screen.getByTestId('track').parentElement as HTMLElement;
  const rectOf = (el: Element, width: number, height: number) => {
    (el as HTMLElement).getBoundingClientRect = () =>
      ({ x: 0, y: 0, left: 0, top: 0, width, height, right: width, bottom: height, toJSON: () => ({}) }) as DOMRect;
  };
  const capture = (el: Element) => {
    (el as unknown as { setPointerCapture: unknown }).setPointerCapture = vi.fn();
    (el as unknown as { releasePointerCapture: unknown }).releasePointerCapture = vi.fn();
  };

  it('a disabled slider submits nothing and ignores a pointer press', () => {
    render(
      <form data-testid="form">
        <Two defaultValue={[20, 80]} name="price" disabled />
      </form>,
    );
    rectOf(screen.getByTestId('track'), 200, 20);
    capture(screen.getByTestId('track'));
    fireEvent.pointerDown(screen.getByTestId('track'), { pointerId: 1, button: 0, clientX: 100 });
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).getAll('price')).toEqual([]);
    expect(thumbInput(0).value).toBe('20');
    expect(thumbInput(1).value).toBe('80');
  });

  it('a horizontal press in an RTL context is mirrored: 40 px of 200 reads 80', () => {
    render(
      <div dir="rtl">
        <Two defaultValue={[0]} />
      </div>,
    );
    rectOf(screen.getByTestId('track'), 200, 20);
    capture(screen.getByTestId('track'));
    fireEvent.pointerDown(screen.getByTestId('track'), { pointerId: 1, button: 0, clientX: 40 });
    expect(thumbInput(0).value).toBe('80');
  });

  it('pointercancel ends the drag without leaving data-dragging behind', () => {
    render(<Two />);
    rectOf(screen.getByTestId('track'), 200, 20);
    capture(screen.getByTestId('track'));
    fireEvent.pointerDown(screen.getByTestId('track'), { pointerId: 1, button: 0, clientX: 100 });
    expect(root()).toHaveAttribute('data-dragging', '');
    fireEvent.pointerCancel(screen.getByTestId('track'), { pointerId: 1 });
    expect(root()).not.toHaveAttribute('data-dragging');
  });

  it('a controlled range reports the whole array and keeps showing the prop until the parent changes it', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Two value={[10, 60]} defaultValue={undefined} onValueChange={onValueChange} />);
    fireEvent.keyDown(thumbInput(0), { key: 'ArrowRight' });
    expect(onValueChange).toHaveBeenLastCalledWith([11, 60]);
    expect(thumbInput(0).value).toBe('10');
    rerender(<Two value={[11, 60]} defaultValue={undefined} onValueChange={onValueChange} />);
    expect(thumbInput(0).value).toBe('11');
  });

  it('every thumb is a native range input with the Root step; the outer bounds are the Root min and max', () => {
    render(<Two min={10} max={90} step={5} orientation="vertical" />);
    expect(thumbInput(0).type).toBe('range');
    expect(thumbInput(1).type).toBe('range');
    expect([thumbInput(0).min, thumbInput(1).max]).toEqual(['10', '90']);
    expect([thumbInput(0).step, thumbInput(1).step]).toEqual(['5', '5']);
  });
});
