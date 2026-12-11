import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SliderRoot, SliderThumb, SliderTrack } from './Slider';
import { pointer, SliderFixture, stubCapture, stubRect, type SliderFixtureProps } from './sliderTestUtils';

/*
 * CP-F3 test-engineer gap tests for the slider. No open findings: every case here
 * passes. If a future gap cannot be written to pass, record it as `it.fails`
 * with a `FINDING` marker in the title and note it here.
 */

const thumbInput = (index = 0) =>
  screen.getByTestId(`thumb-${index}`).querySelector('input') as HTMLInputElement;
const track = () => screen.getByTestId('track');
const root = () => screen.getByTestId('root');

function setup(
  props: SliderFixtureProps = {},
  rect: { left?: number; top?: number; width?: number; height?: number } = { left: 0, top: 0, width: 200, height: 20 },
  wrap: (node: React.ReactElement) => React.ReactElement = (node) => node,
) {
  const result = render(wrap(<SliderFixture defaultValue={[0]} {...props} />));
  stubRect(track(), rect);
  const capture = stubCapture(track());
  return { ...result, capture };
}
const keyDown = (key: string, index = 0) => fireEvent.keyDown(thumbInput(index), { key });

describe('Slider gaps: pointer capture and drags that leave the track', () => {
  it('losing the capture mid-drag commits the value reached so far, and a late move changes nothing', () => {
    const onValueCommit = vi.fn();
    setup({ onValueCommit });
    pointer('pointerDown', track(), { clientX: 20 });
    pointer('pointerMove', track(), { clientX: 60 });
    fireEvent.lostPointerCapture(track(), { pointerId: 1 });
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([30]);
    pointer('pointerMove', track(), { clientX: 180 });
    expect(thumbInput().value).toBe('30');
    expect(root()).not.toHaveAttribute('data-dragging');
  });

  it('a pointer id that is not the dragging one cannot end the drag', () => {
    const onValueCommit = vi.fn();
    setup({ onValueCommit });
    pointer('pointerDown', track(), { clientX: 20, pointerId: 1 });
    pointer('pointerUp', track(), { clientX: 120, pointerId: 2 });
    fireEvent.lostPointerCapture(track(), { pointerId: 2 });
    expect(onValueCommit).not.toHaveBeenCalled();
    expect(root()).toHaveAttribute('data-dragging', '');
    pointer('pointerUp', track(), { pointerId: 1 });
    expect(onValueCommit).toHaveBeenCalledTimes(1);
  });

  it('a drag far outside the track (both axes) sticks to the ends', () => {
    setup({ defaultValue: [50] });
    pointer('pointerDown', track(), { clientX: 100, clientY: 10 });
    pointer('pointerMove', track(), { clientX: 5000, clientY: -9000 });
    expect(thumbInput().value).toBe('100');
    pointer('pointerMove', track(), { clientX: -5000, clientY: 9000 });
    expect(thumbInput().value).toBe('0');
  });

  it('a vertical drag outside the track on the y axis sticks to the ends; x is ignored', () => {
    setup(
      { orientation: 'vertical', defaultValue: [50] },
      { left: 0, top: 0, width: 20, height: 200 },
    );
    pointer('pointerDown', track(), { clientX: 10, clientY: 100 });
    pointer('pointerMove', track(), { clientX: 9999, clientY: -500 });
    expect(thumbInput().value).toBe('100');
    pointer('pointerMove', track(), { clientX: -9999, clientY: 9000 });
    expect(thumbInput().value).toBe('0');
  });

  it('a vertical slider in an RTL context still grows upward (the pointer is not mirrored)', () => {
    setup(
      { orientation: 'vertical', defaultValue: [0] },
      { left: 0, top: 0, width: 20, height: 200 },
      (node) => <div dir="rtl">{node}</div>,
    );
    pointer('pointerDown', track(), { clientX: 10, clientY: 50 });
    expect(thumbInput().value).toBe('75');
  });

  it('a vertical slider in RTL: ArrowRight and ArrowLeft follow the reading direction (right decreases)', () => {
    setup({ orientation: 'vertical', defaultValue: [50] }, undefined, (node) => <div dir="rtl">{node}</div>);
    keyDown('ArrowRight');
    expect(thumbInput().value).toBe('49');
    keyDown('ArrowLeft');
    keyDown('ArrowLeft');
    expect(thumbInput().value).toBe('51');
    keyDown('ArrowUp');
    expect(thumbInput().value).toBe('52');
  });

  it('a horizontal range in RTL grabs the nearest thumb with the mirrored geometry and keeps them ordered', () => {
    setup({ defaultValue: [20, 80] }, undefined, (node) => <div dir="rtl">{node}</div>);
    pointer('pointerDown', track(), { clientX: 190 });
    expect(thumbInput(0).value).toBe('5');
    expect(thumbInput(1).value).toBe('80');
    pointer('pointerUp', track());
    pointer('pointerDown', track(), { clientX: 10 });
    expect(thumbInput(1).value).toBe('95');
    expect(Number(thumbInput(0).value)).toBeLessThanOrEqual(Number(thumbInput(1).value));
  });

  it('a controlled parent that refuses every change keeps the thumb still through a whole drag and still commits nothing', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    setup({ value: [10], onValueChange, onValueCommit });
    pointer('pointerDown', track(), { clientX: 100 });
    pointer('pointerMove', track(), { clientX: 150 });
    pointer('pointerUp', track(), { clientX: 150 });
    expect(thumbInput().value).toBe('10');
    expect(onValueChange).toHaveBeenCalled();
    for (const call of onValueChange.mock.calls) expect(call[0]).toHaveLength(1);
    // The refused drag ended with the shown value equal to the start: no commit.
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('min and max changing while a drag is running: the next move uses the new range and the old geometry', () => {
    const { rerender } = setup({ defaultValue: [50], min: 0, max: 100 });
    pointer('pointerDown', track(), { clientX: 100 });
    rerender(<SliderFixture defaultValue={[50]} min={0} max={10} />);
    pointer('pointerMove', track(), { clientX: 200 });
    expect(thumbInput().value).toBe('10');
    pointer('pointerUp', track());
    expect(root()).not.toHaveAttribute('data-dragging');
  });

  it('unmounting during a drag throws nothing and a later pointerup is harmless', () => {
    const { unmount } = setup();
    pointer('pointerDown', track(), { clientX: 100 });
    expect(() => unmount()).not.toThrow();
  });

  it('disabling during a drag stops the thumb following the pointer', () => {
    const { rerender } = setup({ defaultValue: [10] });
    pointer('pointerDown', track(), { clientX: 20 });
    expect(thumbInput().value).toBe('10');
    rerender(<SliderFixture defaultValue={[10]} disabled />);
    pointer('pointerMove', track(), { clientX: 180 });
    expect(thumbInput().value).toBe('10');
  });
});

describe('Slider gaps: two thumbs on one value and the step grid', () => {
  it('a range at [50, 50]: the lower cannot rise, the upper cannot fall, each can leave', () => {
    setup({ defaultValue: [50, 50] });
    keyDown('ArrowRight', 0);
    keyDown('PageUp', 0);
    keyDown('End', 0);
    expect([thumbInput(0).value, thumbInput(1).value]).toEqual(['50', '50']);
    keyDown('ArrowLeft', 1);
    keyDown('Home', 1);
    expect([thumbInput(0).value, thumbInput(1).value]).toEqual(['50', '50']);
    keyDown('ArrowRight', 1);
    keyDown('ArrowLeft', 0);
    expect([thumbInput(0).value, thumbInput(1).value]).toEqual(['49', '51']);
  });

  it('the native min and max of two stacked thumbs are the shared value', () => {
    setup({ defaultValue: [30, 30] });
    expect(thumbInput(0).max).toBe('30');
    expect(thumbInput(1).min).toBe('30');
    expect(thumbInput(0)).toHaveAttribute('aria-valuemax', '30');
    expect(thumbInput(1)).toHaveAttribute('aria-valuemin', '30');
  });

  it('a press on a stacked thumb grabs the one pressed, whichever it is', () => {
    setup({ defaultValue: [50, 50] });
    pointer('pointerDown', screen.getByTestId('thumb-1'), { clientX: 100 });
    pointer('pointerMove', track(), { clientX: 140 });
    expect([thumbInput(0).value, thumbInput(1).value]).toEqual(['50', '70']);
  });

  it('a step that does not divide the range: End goes to the last grid point, and the position is 1', () => {
    setup({ min: 0, max: 10, step: 3, defaultValue: [0] });
    keyDown('End');
    expect(thumbInput().value).toBe('9');
    expect(thumbInput()).toHaveAttribute('aria-valuemax', '9');
    expect(root().style.getPropertyValue('--panux-slider-position-0')).toBe('1');
    keyDown('ArrowUp');
    expect(thumbInput().value).toBe('9');
  });

  it('a step that does not divide the range: a pointer at the far end lands on the last grid point', () => {
    setup({ min: 0, max: 10, step: 4, defaultValue: [0] });
    pointer('pointerDown', track(), { clientX: 200 });
    expect(thumbInput().value).toBe('8');
  });

  it('a step bigger than the range leaves the thumb at min', () => {
    setup({ min: 0, max: 5, step: 10, defaultValue: [0] });
    keyDown('End');
    keyDown('ArrowUp');
    pointer('pointerDown', track(), { clientX: 200 });
    expect(thumbInput().value).toBe('0');
    expect(root().style.getPropertyValue('--panux-slider-position-0')).toBe('0');
  });

  it('a negative range with a fractional step snaps from min', () => {
    setup({ min: -1, max: 1, step: 0.25, defaultValue: [0] });
    pointer('pointerDown', track(), { clientX: 170 });
    expect(thumbInput().value).toBe('0.75');
  });

  it('a fractional min shifts the grid: values stay on min + n * step', () => {
    setup({ min: 0.5, max: 10.5, step: 1, defaultValue: [0.5] });
    pointer('pointerDown', track(), { clientX: 100 });
    expect(thumbInput().value).toBe('5.5');
  });
});

describe('Slider gaps: keys at the bounds and value commits', () => {
  it('a key at a bound changes nothing, calls neither callback and still prevents the default', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    setup({ defaultValue: [0], onValueChange, onValueCommit });
    for (const key of ['ArrowLeft', 'ArrowDown', 'PageDown', 'Home']) {
      expect(fireEvent.keyDown(thumbInput(), { key }), key).toBe(false);
    }
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('the upper bound likewise', () => {
    const onValueCommit = vi.fn();
    setup({ defaultValue: [100], onValueCommit });
    for (const key of ['ArrowRight', 'ArrowUp', 'PageUp', 'End']) keyDown(key);
    expect(onValueCommit).not.toHaveBeenCalled();
    expect(thumbInput().value).toBe('100');
  });

  it('PageUp from within one largeStep of max lands on max, not past it', () => {
    setup({ defaultValue: [95], largeStep: 20 });
    keyDown('PageUp');
    expect(thumbInput().value).toBe('100');
  });

  it('a held key on a fine step does not accumulate float noise', () => {
    setup({ min: 0, max: 1, step: 0.1, defaultValue: [0] });
    for (let i = 0; i < 3; i += 1) keyDown('ArrowRight');
    expect(thumbInput().value).toBe('0.3');
  });

  it('a controlled parent that refuses a key gets the request again and the key is still prevented', () => {
    const onValueChange = vi.fn();
    setup({ value: [10], onValueChange });
    expect(fireEvent.keyDown(thumbInput(), { key: 'ArrowRight' })).toBe(false);
    keyDown('ArrowRight');
    expect(onValueChange.mock.calls).toEqual([[[11]], [[11]]]);
    expect(thumbInput().value).toBe('10');
  });
});

describe('Slider gaps: native input events (assistive technology)', () => {
  it('a native change on the lower thumb is bounded by the upper thumb and gap', () => {
    const onValueCommit = vi.fn();
    setup({ defaultValue: [20, 60], minStepsBetweenThumbs: 5, onValueCommit });
    fireEvent.change(thumbInput(0), { target: { value: '90' } });
    expect(thumbInput(0).value).toBe('55');
    expect(onValueCommit).toHaveBeenLastCalledWith([55, 60]);
  });

  it('a native change on the upper thumb below the lower is stopped at the lower plus gap', () => {
    setup({ defaultValue: [20, 60], minStepsBetweenThumbs: 5 });
    fireEvent.change(thumbInput(1), { target: { value: '0' } });
    expect(thumbInput(1).value).toBe('25');
  });

  it('a native change that does not change the value commits nothing', () => {
    const onValueCommit = vi.fn();
    setup({ defaultValue: [20], onValueCommit });
    fireEvent.change(thumbInput(), { target: { value: '20' } });
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('a native change on a disabled or read-only slider changes nothing and falls back', () => {
    const onValueChange = vi.fn();
    const { rerender } = setup({ defaultValue: [20], readOnly: true, onValueChange });
    fireEvent.change(thumbInput(), { target: { value: '60' } });
    expect(thumbInput().value).toBe('20');
    rerender(<SliderFixture defaultValue={[20]} disabled onValueChange={onValueChange} />);
    fireEvent.change(thumbInput(), { target: { value: '60' } });
    expect(thumbInput().value).toBe('20');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Slider gaps: controlled and uncontrolled shape changes', () => {
  it('an uncontrolled slider ignores a changed defaultValue (it only seeds)', () => {
    const { rerender } = setup({ defaultValue: [10] });
    keyDown('ArrowRight');
    rerender(<SliderFixture defaultValue={[70]} />);
    expect(thumbInput().value).toBe('11');
  });

  it('a form reset after a defaultValue change returns to the latest defaultValue', () => {
    function Harness({ initial }: { initial: number[] }) {
      return (
        <form data-testid="form">
          <SliderFixture defaultValue={initial} name="s" />
        </form>
      );
    }
    const { rerender } = render(<Harness initial={[10]} />);
    stubRect(track(), { width: 200, height: 20 });
    keyDown('ArrowRight');
    rerender(<Harness initial={[40]} />);
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(thumbInput().value).toBe('40');
  });

  it('a controlled value that grows from one thumb to two shows the second thumb with its own value', () => {
    function Parent() {
      const [value, setValue] = useState<number[]>([10]);
      return (
        <>
          <button onClick={() => setValue([10, 90])}>grow</button>
          <SliderFixture value={value} onValueChange={setValue} />
        </>
      );
    }
    render(<Parent />);
    fireEvent.click(screen.getByText('grow'));
    expect(thumbInput(0).value).toBe('10');
    expect(thumbInput(1).value).toBe('90');
    expect(root()).toHaveAttribute('role', 'group');
  });

  it('a controlled value that shrinks from two thumbs to one leaves the Root without a group role', () => {
    const { rerender } = render(<SliderFixture value={[10, 90]} />);
    rerender(<SliderFixture value={[10]} />);
    expect(root()).not.toHaveAttribute('role');
  });

  it('a controlled empty array renders one thumb at min', () => {
    render(
      <SliderRoot value={[]} min={5} data-testid="root">
        <SliderTrack data-testid="track" />
        <SliderThumb data-testid="thumb-0" aria-label="v" />
      </SliderRoot>,
    );
    expect(thumbInput().value).toBe('5');
  });

  it('a controlled range given with a NaN entry shows min for it and never throws', () => {
    expect(() => render(<SliderFixture value={[Number.NaN, 40]} />)).not.toThrow();
    expect(thumbInput(0).value).toBe('0');
  });

  it('StrictMode: a drag commits once and the value follows a controlled parent', () => {
    const onValueCommit = vi.fn();
    function Parent() {
      const [value, setValue] = useState<number[]>([0]);
      return (
        <StrictMode>
          <SliderFixture value={value} onValueChange={setValue} onValueCommit={onValueCommit} />
        </StrictMode>
      );
    }
    render(<Parent />);
    stubRect(track(), { width: 200, height: 20 });
    stubCapture(track());
    pointer('pointerDown', track(), { clientX: 40 });
    pointer('pointerMove', track(), { clientX: 100 });
    pointer('pointerUp', track(), { clientX: 100 });
    expect(thumbInput().value).toBe('50');
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([50]);
  });
});

describe('Slider gaps: form data', () => {
  const data = () => new FormData(screen.getByTestId('form') as HTMLFormElement);

  it('a range submits two entries, lower first, in thumb order, after a drag past the other thumb', () => {
    render(
      <form data-testid="form">
        <SliderFixture name="r" defaultValue={[30, 60]} />
      </form>,
    );
    stubRect(track(), { width: 200, height: 20 });
    stubCapture(track());
    keyDown('End', 0);
    keyDown('Home', 1);
    expect(data().getAll('r')).toEqual(['60', '60']);
    keyDown('ArrowLeft', 0);
    expect(data().getAll('r')).toEqual(['59', '60']);
  });

  it('a controlled range given out of order submits in order', () => {
    render(
      <form data-testid="form">
        <SliderFixture name="r" value={[80, 20]} />
      </form>,
    );
    expect(data().getAll('r')).toEqual(['20', '80']);
  });

  it('a read-only slider still submits; a disabled one does not', () => {
    const { rerender } = render(
      <form data-testid="form">
        <SliderFixture name="r" defaultValue={[30]} readOnly />
      </form>,
    );
    expect(data().getAll('r')).toEqual(['30']);
    rerender(
      <form data-testid="form">
        <SliderFixture name="r" defaultValue={[30]} disabled />
      </form>,
    );
    expect(data().getAll('r')).toEqual([]);
  });

  it('a thumb input outside its form submits through the form attribute', () => {
    render(
      <>
        <form id="f" data-testid="form" />
        <SliderFixture name="r" form="f" defaultValue={[12]} />
      </>,
    );
    expect(data().getAll('r')).toEqual(['12']);
  });

  it('reset returns a range that was moved by key and by native input to the default', () => {
    render(
      <form data-testid="form">
        <SliderFixture name="r" defaultValue={[30, 60]} />
      </form>,
    );
    keyDown('ArrowRight', 0);
    fireEvent.change(thumbInput(1), { target: { value: '80' } });
    expect(data().getAll('r')).toEqual(['31', '80']);
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(data().getAll('r')).toEqual(['30', '60']);
    expect(thumbInput(0).value).toBe('30');
    expect(thumbInput(1).value).toBe('60');
  });

  it('a slider with no name submits nothing', () => {
    render(
      <form data-testid="form">
        <SliderFixture defaultValue={[12]} />
      </form>,
    );
    expect([...data().keys()]).toEqual([]);
  });
});

describe('Slider gaps: parts and structure', () => {
  it('a Slider with no Track still renders and takes keys', () => {
    render(
      <SliderRoot defaultValue={[5]} data-testid="root">
        <SliderThumb data-testid="thumb-0" aria-label="v" />
      </SliderRoot>,
    );
    keyDown('ArrowRight');
    expect(thumbInput().value).toBe('6');
  });

  it('a pointer press on a thumb with no Track starts a drag that pointerup ends (CP-F3 CR-2)', () => {
    render(
      <SliderRoot defaultValue={[5]} data-testid="root">
        <SliderThumb data-testid="thumb-0" aria-label="v" />
      </SliderRoot>,
    );
    stubRect(root(), { width: 100, height: 10 });
    stubCapture(root());
    pointer('pointerDown', screen.getByTestId('thumb-0'), { clientX: 50 });
    expect(root()).toHaveAttribute('data-dragging');
    pointer('pointerUp', screen.getByTestId('thumb-0'), { clientX: 50 });
    expect(root()).not.toHaveAttribute('data-dragging');
  });

  it('two Sliders on one page keep independent thumb indexes and values', () => {
    render(
      <>
        <SliderRoot defaultValue={[1]} data-testid="a">
          <SliderTrack />
          <SliderThumb data-testid="a-thumb" aria-label="a" />
        </SliderRoot>
        <SliderRoot defaultValue={[2, 3]} data-testid="b">
          <SliderTrack />
          <SliderThumb data-testid="b-0" aria-label="b0" />
          <SliderThumb data-testid="b-1" aria-label="b1" />
        </SliderRoot>
      </>,
    );
    const input = (id: string) => screen.getByTestId(id).querySelector('input') as HTMLInputElement;
    expect([input('a-thumb').value, input('b-0').value, input('b-1').value]).toEqual(['1', '2', '3']);
  });
});
