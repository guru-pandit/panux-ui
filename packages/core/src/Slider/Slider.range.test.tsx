import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { pointer, SliderFixture, stubCapture, stubRect, type SliderFixtureProps } from './sliderTestUtils';

const thumbInput = (index = 0) =>
  screen.getByTestId(`thumb-${index}`).querySelector('input') as HTMLInputElement;
const track = () => screen.getByTestId('track');
const values = () => [thumbInput(0).value, thumbInput(1).value];

function key(name: string, index: number): void {
  if (document.activeElement !== thumbInput(index)) act(() => thumbInput(index).focus());
  fireEvent.keyDown(thumbInput(index), { key: name });
}

function setup(props: SliderFixtureProps = {}) {
  const result = render(<SliderFixture defaultValue={[20, 80]} {...props} />);
  stubRect(track(), { width: 200, height: 20 });
  stubCapture(track());
  return result;
}

describe('Slider range: the nearest thumb moves', () => {
  it('a press nearer the lower thumb moves the lower thumb', () => {
    setup();
    pointer('pointerDown', track(), { clientX: 60 });
    expect(values()).toEqual(['30', '80']);
    expect(thumbInput(0)).toHaveFocus();
    pointer('pointerUp', track());
  });

  it('a press nearer the upper thumb moves the upper thumb', () => {
    setup();
    pointer('pointerDown', track(), { clientX: 140 });
    expect(values()).toEqual(['20', '70']);
    expect(thumbInput(1)).toHaveFocus();
    pointer('pointerUp', track());
  });

  it('a press outside the range moves the thumb on that side', () => {
    setup();
    pointer('pointerDown', track(), { clientX: 2 });
    pointer('pointerUp', track());
    pointer('pointerDown', track(), { clientX: 198 });
    pointer('pointerUp', track());
    expect(values()).toEqual(['1', '99']);
  });

  it('the drag keeps moving the thumb that was picked, even past the other thumb\'s midpoint', () => {
    setup();
    pointer('pointerDown', track(), { clientX: 60 });
    pointer('pointerMove', track(), { clientX: 150 });
    expect(values()).toEqual(['75', '80']);
    pointer('pointerUp', track());
  });

  it('a tie between two different values goes to the lower thumb', () => {
    setup();
    // 100 px is the exact middle of 20 and 80.
    pointer('pointerDown', track(), { clientX: 100 });
    expect(values()).toEqual(['50', '80']);
    pointer('pointerUp', track());
  });

  it('with both thumbs on one value, the side of the press picks the thumb', () => {
    const { unmount } = setup({ defaultValue: [50, 50] });
    pointer('pointerDown', track(), { clientX: 40 });
    pointer('pointerUp', track());
    expect(values()).toEqual(['20', '50']);
    unmount();
    setup({ defaultValue: [50, 50] });
    pointer('pointerDown', track(), { clientX: 160 });
    pointer('pointerUp', track());
    expect(values()).toEqual(['50', '80']);
  });

  it('with both thumbs at the maximum, a press anywhere lower moves the lower thumb', () => {
    setup({ defaultValue: [100, 100] });
    pointer('pointerDown', track(), { clientX: 100 });
    pointer('pointerUp', track());
    expect(values()).toEqual(['50', '100']);
  });

  it('stacked thumbs can each be grabbed: a press on the upper thumb drags the upper thumb', () => {
    setup({ defaultValue: [0, 0] });
    pointer('pointerDown', screen.getByTestId('thumb-1'), { clientX: 0 });
    pointer('pointerMove', track(), { clientX: 100 });
    pointer('pointerUp', track());
    expect(values()).toEqual(['0', '50']);
  });

  it('commits the whole range once per drag', () => {
    const onValueCommit = vi.fn();
    setup({ onValueCommit });
    pointer('pointerDown', track(), { clientX: 60 });
    pointer('pointerMove', track(), { clientX: 80 });
    pointer('pointerUp', track());
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([40, 80]);
  });

  it('onValueChange receives both values every time', () => {
    const onValueChange = vi.fn();
    setup({ onValueChange });
    pointer('pointerDown', track(), { clientX: 60 });
    pointer('pointerUp', track());
    expect(onValueChange).toHaveBeenLastCalledWith([30, 80]);
  });
});

describe('Slider range: the thumbs never cross', () => {
  it('a drag of the lower thumb past the upper one stops at it', () => {
    setup();
    pointer('pointerDown', track(), { clientX: 40 });
    pointer('pointerMove', track(), { clientX: 190 });
    expect(values()).toEqual(['80', '80']);
    pointer('pointerUp', track());
  });

  it('a drag of the upper thumb past the lower one stops at it', () => {
    setup();
    pointer('pointerDown', track(), { clientX: 160 });
    pointer('pointerMove', track(), { clientX: 5 });
    expect(values()).toEqual(['20', '20']);
    pointer('pointerUp', track());
  });

  it('the keys stop at the neighbour', () => {
    render(<SliderFixture defaultValue={[48, 50]} />);
    key('ArrowRight', 0);
    key('ArrowRight', 0);
    key('ArrowRight', 0);
    expect(values()).toEqual(['50', '50']);
    key('ArrowLeft', 1);
    expect(values()).toEqual(['50', '50']);
    key('PageUp', 0);
    expect(values()).toEqual(['50', '50']);
    key('PageDown', 1);
    expect(values()).toEqual(['50', '50']);
  });

  it('a native input event cannot cross the thumbs either', () => {
    render(<SliderFixture defaultValue={[20, 40]} />);
    fireEvent.change(thumbInput(0), { target: { value: '90' } });
    expect(values()).toEqual(['40', '40']);
  });

  it('a controlled value given out of order is shown in order', () => {
    render(<SliderFixture value={[80, 20]} onValueChange={() => {}} />);
    expect(values()).toEqual(['20', '80']);
  });
});

describe('Slider range: minStepsBetweenThumbs', () => {
  it('keeps the thumbs that many steps apart by pointer', () => {
    setup({ minStepsBetweenThumbs: 10, step: 2 });
    pointer('pointerDown', track(), { clientX: 40 });
    pointer('pointerMove', track(), { clientX: 190 });
    // 80 less 10 steps of 2.
    expect(values()).toEqual(['60', '80']);
    pointer('pointerUp', track());
  });

  it('keeps them apart by key, from both sides', () => {
    render(<SliderFixture defaultValue={[45, 50]} minStepsBetweenThumbs={5} />);
    key('ArrowRight', 0);
    expect(values()).toEqual(['45', '50']);
    key('PageUp', 0);
    key('ArrowLeft', 1);
    expect(values()).toEqual(['45', '50']);
    key('PageDown', 1);
    expect(values()).toEqual(['45', '50']);
  });

  it('the gap counts steps, not units', () => {
    render(<SliderFixture defaultValue={[10, 40]} step={5} minStepsBetweenThumbs={2} />);
    key('End', 0);
    expect(values()).toEqual(['30', '40']);
    key('Home', 1);
    expect(values()).toEqual(['30', '40']);
  });

  it('a float step keeps the gap exact', () => {
    render(<SliderFixture defaultValue={[0.1, 0.5]} step={0.1} max={1} minStepsBetweenThumbs={3} />);
    key('End', 0);
    expect(values()).toEqual(['0.2', '0.5']);
  });
});

describe('Slider range: the hidden inputs carry the neighbour bounds', () => {
  it('min, max, aria-valuemin and aria-valuemax of each input are bounded by the other thumb', () => {
    render(<SliderFixture defaultValue={[20, 70]} />);
    expect(thumbInput(0)).toHaveAttribute('min', '0');
    expect(thumbInput(0)).toHaveAttribute('max', '70');
    expect(thumbInput(0)).toHaveAttribute('aria-valuemin', '0');
    expect(thumbInput(0)).toHaveAttribute('aria-valuemax', '70');
    expect(thumbInput(1)).toHaveAttribute('min', '20');
    expect(thumbInput(1)).toHaveAttribute('max', '100');
    expect(thumbInput(1)).toHaveAttribute('aria-valuemin', '20');
    expect(thumbInput(1)).toHaveAttribute('aria-valuemax', '100');
  });

  it('the bounds include minStepsBetweenThumbs and follow the values', () => {
    render(<SliderFixture defaultValue={[20, 70]} step={5} minStepsBetweenThumbs={2} />);
    expect(thumbInput(0)).toHaveAttribute('max', '60');
    expect(thumbInput(1)).toHaveAttribute('min', '30');
    key('ArrowRight', 0);
    expect(thumbInput(1)).toHaveAttribute('min', '35');
    expect(thumbInput(1)).toHaveAttribute('aria-valuemin', '35');
  });

  it('a gap that cannot fit never puts a thumb outside its own bounds', () => {
    render(<SliderFixture value={[50, 52]} onValueChange={() => {}} minStepsBetweenThumbs={10} />);
    expect(thumbInput(0)).toHaveAttribute('max', '50');
    expect(thumbInput(1)).toHaveAttribute('min', '52');
  });

  it('both inputs share the name, in value order', () => {
    render(
      <form data-testid="form">
        <SliderFixture defaultValue={[20, 70]} name="range" />
      </form>,
    );
    const form = screen.getByTestId('form') as HTMLFormElement;
    expect(new FormData(form).getAll('range')).toEqual(['20', '70']);
    key('PageUp', 0);
    expect(new FormData(form).getAll('range')).toEqual(['30', '70']);
  });

  it('the group is named by the consumer and each thumb by its own label', () => {
    render(<SliderFixture defaultValue={[20, 70]} aria-labelledby="price-label" />);
    expect(screen.getByTestId('root')).toHaveAttribute('role', 'group');
    expect(screen.getByTestId('root')).toHaveAttribute('aria-labelledby', 'price-label');
    expect(screen.getByRole('slider', { name: 'Minimum' })).toBe(thumbInput(0));
    expect(screen.getByRole('slider', { name: 'Maximum' })).toBe(thumbInput(1));
  });
});
