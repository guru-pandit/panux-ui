import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from './Slider';
import { pointer, SliderFixture, stubCapture, stubRect, type SliderFixtureProps } from './sliderTestUtils';

const thumbInput = (index = 0) =>
  screen.getByTestId(`thumb-${index}`).querySelector('input') as HTMLInputElement;
const track = () => screen.getByTestId('track');

/** Renders the fixture with a 200 by 20 px horizontal track at the origin (thumbs have no size), and captures stubbed. */
function setup(props: SliderFixtureProps = {}, rect = { left: 0, top: 0, width: 200, height: 20 }) {
  const result = render(<SliderFixture defaultValue={[0]} {...props} />);
  stubRect(track(), rect);
  const capture = stubCapture(track());
  return { ...result, capture };
}

describe('Slider pointer, horizontal left to right', () => {
  it('a press on the track moves the thumb there, captures the pointer, focuses the input and prevents the default', () => {
    const onValueChange = vi.fn();
    const { capture } = setup({ onValueChange });
    const focus = vi.spyOn(thumbInput(), 'focus');
    expect(pointer('pointerDown', track(), { clientX: 100, pointerId: 7 })).toBe(false);
    expect(thumbInput().value).toBe('50');
    expect(onValueChange).toHaveBeenCalledWith([50]);
    expect(capture.set).toHaveBeenCalledWith(7);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(thumbInput()).toHaveFocus();
  });

  it('data-dragging is on the Root and the dragged thumb for the length of the drag', () => {
    setup({ defaultValue: [10, 90] });
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-dragging');
    pointer('pointerDown', track(), { clientX: 20 });
    expect(screen.getByTestId('root')).toHaveAttribute('data-dragging', '');
    expect(screen.getByTestId('thumb-0')).toHaveAttribute('data-dragging', '');
    expect(screen.getByTestId('thumb-1')).not.toHaveAttribute('data-dragging');
    pointer('pointerUp', track());
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-dragging');
    expect(screen.getByTestId('thumb-0')).not.toHaveAttribute('data-dragging');
  });

  it('pointermove follows the pointer, snapped to the step and clamped to the track', () => {
    setup({ step: 5 });
    pointer('pointerDown', track(), { clientX: 0 });
    pointer('pointerMove', track(), { clientX: 62 });
    expect(thumbInput().value).toBe('30');
    pointer('pointerMove', track(), { clientX: 400 });
    expect(thumbInput().value).toBe('100');
    pointer('pointerMove', track(), { clientX: -50 });
    expect(thumbInput().value).toBe('0');
  });

  it('pointerup commits once with the final value, however many moves there were, and releases the capture', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    const { capture } = setup({ onValueChange, onValueCommit });
    pointer('pointerDown', track(), { clientX: 20, pointerId: 4 });
    for (const x of [40, 60, 80, 100]) pointer('pointerMove', track(), { clientX: x, pointerId: 4 });
    expect(onValueChange).toHaveBeenCalledTimes(5);
    expect(onValueCommit).not.toHaveBeenCalled();
    pointer('pointerUp', track(), { clientX: 100, pointerId: 4 });
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([50]);
    expect(capture.release).toHaveBeenCalledWith(4);
  });

  it('pointercancel ends the drag and commits once', () => {
    const onValueCommit = vi.fn();
    setup({ onValueCommit });
    pointer('pointerDown', track(), { clientX: 60 });
    pointer('pointerCancel', track());
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([30]);
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-dragging');
    // The drag is over: a later move changes nothing.
    pointer('pointerMove', track(), { clientX: 180 });
    expect(thumbInput().value).toBe('30');
  });

  it('losing the pointer capture ends the drag once, and does so only once after a pointerup', () => {
    const onValueCommit = vi.fn();
    setup({ onValueCommit });
    pointer('pointerDown', track(), { clientX: 40 });
    fireEvent.lostPointerCapture(track(), { pointerId: 1 });
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    fireEvent.lostPointerCapture(track(), { pointerId: 1 });
    pointer('pointerUp', track());
    expect(onValueCommit).toHaveBeenCalledTimes(1);
  });

  it('does not commit a drag that changed nothing', () => {
    const onValueCommit = vi.fn();
    setup({ onValueCommit, defaultValue: [50] });
    pointer('pointerDown', track(), { clientX: 100 });
    pointer('pointerUp', track(), { clientX: 100 });
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('every new drag commits once on its own', () => {
    const onValueCommit = vi.fn();
    setup({ onValueCommit });
    pointer('pointerDown', track(), { clientX: 20 });
    pointer('pointerUp', track());
    pointer('pointerDown', track(), { clientX: 120 });
    pointer('pointerMove', track(), { clientX: 140 });
    pointer('pointerUp', track());
    expect(onValueCommit).toHaveBeenCalledTimes(2);
    expect(onValueCommit).toHaveBeenNthCalledWith(1, [10]);
    expect(onValueCommit).toHaveBeenNthCalledWith(2, [70]);
  });

  it('takes the geometry once, at pointerdown', () => {
    setup();
    const spy = vi.spyOn(track(), 'getBoundingClientRect');
    pointer('pointerDown', track(), { clientX: 100 });
    pointer('pointerMove', track(), { clientX: 120 });
    pointer('pointerMove', track(), { clientX: 140 });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('measures the thumb so a thumb at either end sits flush with the track', () => {
    render(<SliderFixture defaultValue={[0]} />);
    stubRect(track(), { width: 220, height: 20 });
    stubRect(screen.getByTestId('thumb-0'), { width: 20, height: 20 });
    stubCapture(track());
    // The thumb centre travels from 10 to 210 px.
    pointer('pointerDown', track(), { clientX: 110 });
    expect(thumbInput().value).toBe('50');
    pointer('pointerMove', track(), { clientX: 10 });
    expect(thumbInput().value).toBe('0');
    pointer('pointerMove', track(), { clientX: 210 });
    expect(thumbInput().value).toBe('100');
    pointer('pointerMove', track(), { clientX: 3 });
    expect(thumbInput().value).toBe('0');
    pointer('pointerUp', track());
  });

  it('a track with an offset is measured from its own left edge', () => {
    setup({}, { left: 300, top: 0, width: 200, height: 20 });
    pointer('pointerDown', track(), { clientX: 350 });
    expect(thumbInput().value).toBe('25');
  });

  it('a press on a thumb grabs that thumb without moving it, and the drag keeps the grab offset', () => {
    setup({ defaultValue: [50] });
    const thumb = screen.getByTestId('thumb-0');
    // 8 px right of the thumb's centre (100 px).
    pointer('pointerDown', thumb, { clientX: 108 });
    expect(thumbInput().value).toBe('50');
    expect(screen.getByTestId('thumb-0')).toHaveAttribute('data-dragging', '');
    expect(thumbInput()).toHaveFocus();
    pointer('pointerMove', track(), { clientX: 148 });
    expect(thumbInput().value).toBe('70');
    pointer('pointerUp', track());
  });

  it('a thumb inside the track takes the press once (no second press from the track)', () => {
    const onValueCommit = vi.fn();
    render(
      <SliderRoot defaultValue={[50]} onValueCommit={onValueCommit}>
        <SliderTrack data-testid="track">
          <SliderRange />
          <SliderThumb data-testid="thumb-0" aria-label="v" />
        </SliderTrack>
      </SliderRoot>,
    );
    stubRect(track(), { width: 200, height: 20 });
    const { set } = stubCapture(track());
    pointer('pointerDown', screen.getByTestId('thumb-0'), { clientX: 100 });
    expect(thumbInput().value).toBe('50');
    expect(set).toHaveBeenCalledTimes(1);
    pointer('pointerMove', track(), { clientX: 120 });
    pointer('pointerUp', track());
    expect(thumbInput().value).toBe('60');
    expect(onValueCommit).toHaveBeenCalledTimes(1);
  });

  it('a consumer pointerdown handler that prevents the default stops the slider', () => {
    render(
      <SliderRoot defaultValue={[0]}>
        <SliderTrack data-testid="track" onPointerDown={(event) => event.preventDefault()} />
        <SliderThumb data-testid="thumb-0" aria-label="v" />
      </SliderRoot>,
    );
    stubRect(track(), { width: 200, height: 20 });
    stubCapture(track());
    pointer('pointerDown', track(), { clientX: 100 });
    expect(thumbInput().value).toBe('0');
  });

  it('ignores a press on the hidden input', () => {
    setup({ defaultValue: [10] });
    pointer('pointerDown', thumbInput(), { clientX: 150 });
    expect(thumbInput().value).toBe('10');
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-dragging');
  });

  it('ignores a secondary button, a move with no drag, and a second pointer', () => {
    setup({ defaultValue: [10] });
    pointer('pointerDown', track(), { clientX: 150, button: 2 });
    expect(thumbInput().value).toBe('10');
    pointer('pointerMove', track(), { clientX: 150 });
    expect(thumbInput().value).toBe('10');
    pointer('pointerDown', track(), { clientX: 40, pointerId: 1 });
    expect(thumbInput().value).toBe('20');
    pointer('pointerDown', track(), { clientX: 180, pointerId: 2 });
    pointer('pointerMove', track(), { clientX: 180, pointerId: 2 });
    pointer('pointerUp', track(), { clientX: 180, pointerId: 2 });
    expect(thumbInput().value).toBe('20');
    expect(screen.getByTestId('root')).toHaveAttribute('data-dragging', '');
    pointer('pointerUp', track(), { pointerId: 1 });
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-dragging');
  });

  it('a disabled or read-only slider ignores the pointer', () => {
    const { unmount } = setup({ disabled: true });
    pointer('pointerDown', track(), { clientX: 100 });
    expect(thumbInput().value).toBe('0');
    unmount();
    setup({ readOnly: true });
    expect(pointer('pointerDown', track(), { clientX: 100 })).toBe(true);
    expect(thumbInput().value).toBe('0');
  });

  it('works when the capture API is missing', () => {
    render(<SliderFixture defaultValue={[0]} />);
    stubRect(track(), { width: 200, height: 20 });
    pointer('pointerDown', track(), { clientX: 100 });
    pointer('pointerUp', track());
    expect(thumbInput().value).toBe('50');
  });

  it('works when the browser refuses the capture', () => {
    render(<SliderFixture defaultValue={[0]} />);
    stubRect(track(), { width: 200, height: 20 });
    (track() as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {
      throw new DOMException('gone', 'NotFoundError');
    };
    pointer('pointerDown', track(), { clientX: 100 });
    expect(thumbInput().value).toBe('50');
  });

  it('a track with no width cannot be dragged to a value other than min', () => {
    setup({}, { left: 0, top: 0, width: 0, height: 0 });
    pointer('pointerDown', track(), { clientX: 100 });
    expect(thumbInput().value).toBe('0');
  });
});

describe('Slider pointer, horizontal right to left', () => {
  function rtlSetup(props: SliderFixtureProps = {}) {
    const result = render(
      <div dir="rtl">
        <SliderFixture defaultValue={[0]} {...props} />
      </div>,
    );
    stubRect(track(), { width: 200, height: 20 });
    stubCapture(track());
    return result;
  }

  it('the value grows from the right: the right edge is min', () => {
    rtlSetup();
    pointer('pointerDown', track(), { clientX: 200 });
    expect(thumbInput().value).toBe('0');
    pointer('pointerMove', track(), { clientX: 150 });
    expect(thumbInput().value).toBe('25');
    pointer('pointerMove', track(), { clientX: 0 });
    expect(thumbInput().value).toBe('100');
    pointer('pointerUp', track());
  });

  it('picks the nearest thumb with the mirrored geometry', () => {
    rtlSetup({ defaultValue: [10, 90] });
    // 20 px from the left is 90 % of the way along an RTL track: that is the upper thumb's value, so nothing moves.
    pointer('pointerDown', track(), { clientX: 20 });
    expect(screen.getByTestId('thumb-1')).toHaveAttribute('data-dragging', '');
    pointer('pointerUp', track());
    expect([thumbInput(0).value, thumbInput(1).value]).toEqual(['10', '90']);
    // 170 px from the left is 15 % of the way: the lower thumb is nearest.
    pointer('pointerDown', track(), { clientX: 170 });
    pointer('pointerUp', track());
    expect([thumbInput(0).value, thumbInput(1).value]).toEqual(['15', '90']);
  });
});

describe('Slider pointer, vertical', () => {
  it('the value grows upward: the bottom edge is min', () => {
    render(<SliderFixture defaultValue={[0]} orientation="vertical" />);
    stubRect(track(), { left: 0, top: 100, width: 20, height: 200 });
    stubCapture(track());
    pointer('pointerDown', track(), { clientY: 300 });
    expect(thumbInput().value).toBe('0');
    pointer('pointerMove', track(), { clientY: 200 });
    expect(thumbInput().value).toBe('50');
    pointer('pointerMove', track(), { clientY: 100 });
    expect(thumbInput().value).toBe('100');
    pointer('pointerMove', track(), { clientY: 0 });
    expect(thumbInput().value).toBe('100');
    pointer('pointerUp', track());
  });

  it('measures the thumb height, and the horizontal position is irrelevant', () => {
    render(<SliderFixture defaultValue={[0]} orientation="vertical" />);
    stubRect(track(), { top: 0, width: 20, height: 220 });
    stubRect(screen.getByTestId('thumb-0'), { width: 40, height: 20 });
    stubCapture(track());
    pointer('pointerDown', track(), { clientX: 999, clientY: 110 });
    expect(thumbInput().value).toBe('50');
  });

  it('is not mirrored by a right to left context', () => {
    render(
      <div dir="rtl">
        <SliderFixture defaultValue={[0]} orientation="vertical" />
      </div>,
    );
    stubRect(track(), { top: 0, width: 20, height: 200 });
    stubCapture(track());
    pointer('pointerDown', track(), { clientY: 50 });
    expect(thumbInput().value).toBe('75');
  });
});
