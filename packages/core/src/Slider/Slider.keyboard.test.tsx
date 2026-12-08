import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SliderFixture, type SliderFixtureProps } from './sliderTestUtils';

const thumbInput = (index = 0) =>
  screen.getByTestId(`thumb-${index}`).querySelector('input') as HTMLInputElement;

/** Fires a keydown and returns whether the page kept the default (false when `preventDefault` ran). */
function key(name: string, index = 0, init: KeyboardEventInit = {}): boolean {
  const element = thumbInput(index);
  if (document.activeElement !== element) act(() => element.focus());
  return fireEvent.keyDown(element, { key: name, ...init });
}

function rtl(props: SliderFixtureProps) {
  return (
    <div dir="rtl">
      <SliderFixture {...props} />
    </div>
  );
}

// One block per @keyboard tag on Slider.Thumb, in the order of the tags.
describe('Slider.Thumb keyboard (APG slider), horizontal left to right', () => {
  it('ArrowRight increases the value by step', () => {
    const onValueChange = vi.fn();
    render(<SliderFixture defaultValue={[50]} step={5} onValueChange={onValueChange} />);
    expect(key('ArrowRight')).toBe(false);
    expect(thumbInput().value).toBe('55');
    expect(onValueChange).toHaveBeenLastCalledWith([55]);
  });

  it('ArrowLeft decreases the value by step', () => {
    render(<SliderFixture defaultValue={[50]} step={5} />);
    expect(key('ArrowLeft')).toBe(false);
    expect(thumbInput().value).toBe('45');
  });

  it('ArrowUp increases the value by step', () => {
    render(<SliderFixture defaultValue={[50]} step={5} />);
    expect(key('ArrowUp')).toBe(false);
    expect(thumbInput().value).toBe('55');
  });

  it('ArrowDown decreases the value by step', () => {
    render(<SliderFixture defaultValue={[50]} step={5} />);
    expect(key('ArrowDown')).toBe(false);
    expect(thumbInput().value).toBe('45');
  });

  it('PageUp increases the value by largeStep (default 10 * step)', () => {
    render(
      <>
        <SliderFixture defaultValue={[10]} step={2} max={1000} />
        <SliderFixture defaultValue={[10]} step={2} max={1000} largeStep={7} />
      </>,
    );
    const [first, second] = screen.getAllByRole('slider') as HTMLInputElement[];
    act(() => first!.focus());
    expect(fireEvent.keyDown(first!, { key: 'PageUp' })).toBe(false);
    expect(first!.value).toBe('30');
    act(() => second!.focus());
    fireEvent.keyDown(second!, { key: 'PageUp' });
    // 10 + 7 is snapped to the step grid of 2.
    expect(second!.value).toBe('18');
  });

  it('PageDown decreases the value by largeStep', () => {
    render(<SliderFixture defaultValue={[50]} />);
    expect(key('PageDown')).toBe(false);
    expect(thumbInput().value).toBe('40');
  });

  it('Home sets the value to min', () => {
    render(<SliderFixture defaultValue={[50]} min={10} />);
    expect(key('Home')).toBe(false);
    expect(thumbInput().value).toBe('10');
  });

  it('End sets the value to max', () => {
    render(<SliderFixture defaultValue={[50]} max={80} />);
    expect(key('End')).toBe(false);
    expect(thumbInput().value).toBe('80');
  });

  it('Tab keeps the browser default and moves focus on', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SliderFixture defaultValue={[20, 70]} />
        <button type="button">after</button>
      </>,
    );
    act(() => thumbInput(0).focus());
    expect(key('Tab')).toBe(true);
    await user.tab();
    expect(thumbInput(1)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus();
    expect(thumbInput(0).value).toBe('20');
    expect(thumbInput(1).value).toBe('70');
  });

  it('stops at the bounds', () => {
    render(<SliderFixture defaultValue={[0]} />);
    key('ArrowLeft');
    key('PageDown');
    expect(thumbInput().value).toBe('0');
    key('End');
    key('ArrowRight');
    key('PageUp');
    expect(thumbInput().value).toBe('100');
  });

  it('a held key (repeated keydowns) steps every time', () => {
    render(<SliderFixture defaultValue={[0]} />);
    for (let count = 0; count < 5; count += 1) key('ArrowRight', 0, { repeat: true });
    expect(thumbInput().value).toBe('5');
  });

  it('does nothing while disabled', () => {
    render(<SliderFixture defaultValue={[5]} disabled />);
    fireEvent.keyDown(thumbInput(), { key: 'ArrowRight' });
    expect(thumbInput().value).toBe('5');
  });
});

describe('Slider.Thumb keyboard, horizontal right to left (arrows follow the visual direction)', () => {
  it('ArrowRight decreases the value by step', () => {
    render(rtl({ defaultValue: [50] }));
    expect(key('ArrowRight')).toBe(false);
    expect(thumbInput().value).toBe('49');
  });

  it('ArrowLeft increases the value by step', () => {
    render(rtl({ defaultValue: [50] }));
    expect(key('ArrowLeft')).toBe(false);
    expect(thumbInput().value).toBe('51');
  });

  it('ArrowUp still increases and ArrowDown still decreases', () => {
    render(rtl({ defaultValue: [50] }));
    key('ArrowUp');
    expect(thumbInput().value).toBe('51');
    key('ArrowDown');
    key('ArrowDown');
    expect(thumbInput().value).toBe('49');
  });

  it('Page and Home/End keys are not mirrored', () => {
    render(rtl({ defaultValue: [50] }));
    key('PageUp');
    expect(thumbInput().value).toBe('60');
    key('Home');
    expect(thumbInput().value).toBe('0');
    key('End');
    expect(thumbInput().value).toBe('100');
  });

  it('the direction is read from an inherited dir attribute, not from a prop', () => {
    render(
      <div style={{ direction: 'rtl' }}>
        <div>
          <SliderFixture defaultValue={[50]} />
        </div>
      </div>,
    );
    key('ArrowLeft');
    expect(thumbInput().value).toBe('51');
  });

  it('the direction is read when the key is pressed, so a later change is followed', () => {
    const { rerender } = render(<div dir="ltr"><SliderFixture defaultValue={[50]} /></div>);
    key('ArrowRight');
    expect(thumbInput().value).toBe('51');
    rerender(<div dir="rtl"><SliderFixture defaultValue={[50]} /></div>);
    key('ArrowRight');
    expect(thumbInput().value).toBe('50');
  });
});

describe('Slider.Thumb keyboard, vertical', () => {
  it('ArrowUp increases and ArrowDown decreases the value by step', () => {
    render(<SliderFixture defaultValue={[50]} orientation="vertical" step={2} />);
    expect(key('ArrowUp')).toBe(false);
    expect(thumbInput().value).toBe('52');
    expect(key('ArrowDown')).toBe(false);
    key('ArrowDown');
    expect(thumbInput().value).toBe('48');
  });

  it('ArrowRight and ArrowLeft follow the reading direction too, so the browser never moves the native input', () => {
    render(<SliderFixture defaultValue={[50]} orientation="vertical" />);
    expect(key('ArrowRight')).toBe(false);
    expect(thumbInput().value).toBe('51');
    expect(key('ArrowLeft')).toBe(false);
    key('ArrowLeft');
    expect(thumbInput().value).toBe('49');
  });

  it('Page and Home/End keys work as in the horizontal slider', () => {
    render(<SliderFixture defaultValue={[50]} orientation="vertical" />);
    key('PageUp');
    expect(thumbInput().value).toBe('60');
    key('PageDown');
    key('PageDown');
    expect(thumbInput().value).toBe('40');
    key('Home');
    expect(thumbInput().value).toBe('0');
    key('End');
    expect(thumbInput().value).toBe('100');
  });
});

describe('Slider.Thumb keyboard in a range', () => {
  it('End moves the lower thumb up to the upper thumb less minStepsBetweenThumbs, and Home moves the upper thumb down to the lower thumb plus it', () => {
    render(<SliderFixture defaultValue={[20, 70]} minStepsBetweenThumbs={5} />);
    key('End', 0);
    expect(thumbInput(0).value).toBe('65');
    key('Home', 1);
    // The lower thumb is now at 65, so the upper one can only go back to 70.
    expect(thumbInput(1).value).toBe('70');
  });

  it('the lower thumb stops short of the upper one', () => {
    render(<SliderFixture defaultValue={[20, 24]} minStepsBetweenThumbs={2} />);
    key('ArrowRight', 0);
    key('ArrowRight', 0);
    expect(thumbInput(0).value).toBe('22');
    key('ArrowRight', 0);
    expect(thumbInput(0).value).toBe('22');
  });
});
