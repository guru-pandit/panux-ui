import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from './Slider';
import { SliderFixture } from './sliderTestUtils';

// warnOnce keeps one process-wide set, so each key is asserted once per file: the negative cases are in Slider.nowarn.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const messages = () => warn.mock.calls.map((call) => String(call[0]));

describe('Slider development warnings', () => {
  // First, because an inverted range (min above max) leaves every value out of range too, which would use up the one-time warning.
  it('Slider:value-out-of-range warns once and the value is clamped', () => {
    render(<SliderFixture defaultValue={[500]} />);
    expect(messages().filter((m) => m.includes('outside `min` and `max`'))).toHaveLength(1);
    expect((document.querySelector('input[type="range"]') as HTMLInputElement).value).toBe('100');
  });

  it('Slider:min-not-below-max warns once when min is not below max', () => {
    const { rerender } = render(<SliderFixture min={10} max={10} />);
    expect(messages().filter((m) => m.includes('`min` is not below `max`'))).toHaveLength(1);
    rerender(<SliderFixture min={20} max={5} />);
    expect(messages().filter((m) => m.includes('`min` is not below `max`'))).toHaveLength(1);
  });

  it('Slider:step-invalid warns once for a step of 0, a subnormal step and a span wider than MAX_VALUE, and the step falls back to 1', () => {
    render(<SliderFixture step={0} defaultValue={[4]} />).unmount();
    expect(messages().filter((m) => m.includes('`step` must be a number above 0'))).toHaveLength(1);
    const { unmount } = render(<SliderFixture step={5e-324} defaultValue={[50]} />);
    expect(messages().filter((m) => m.includes('`step` must be a number above 0'))).toHaveLength(1);
    const input = document.querySelector('input[type="range"]') as HTMLInputElement;
    expect(input.value).toBe('50');
    expect(input.step).toBe('1');
    unmount();
    render(<SliderFixture min={-1.7e308} max={1e308} step={1} defaultValue={[0]} />);
    expect(messages().filter((m) => m.includes('`step` must be a number above 0'))).toHaveLength(1);
    expect(document.querySelector('input[type="range"]')?.getAttribute('value')).not.toMatch(/Infinity|NaN/);
  });

  it('Slider:too-many-thumbs warns once, only two values are used', () => {
    render(
      <SliderRoot defaultValue={[10, 20, 30]}>
        <SliderTrack>
          <SliderRange />
        </SliderTrack>
        <SliderThumb aria-label="a" />
        <SliderThumb aria-label="b" />
      </SliderRoot>,
    );
    expect(messages().filter((m) => m.includes('one or two values'))).toHaveLength(1);
    const inputs = [...document.querySelectorAll('input[type="range"]')] as HTMLInputElement[];
    expect(inputs.map((input) => input.value)).toEqual(['10', '20']);
  });

  it('Slider:thumb-no-name warns once for a range thumb with no aria-label or aria-labelledby', () => {
    render(<SliderFixture defaultValue={[10, 20]} withName={false} />);
    expect(messages().filter((m) => m.includes('needs its own accessible name'))).toHaveLength(1);
  });

  it('Slider:thumb-count-mismatch warns once when the thumbs do not match the values', () => {
    render(
      <SliderRoot defaultValue={[10, 20]}>
        <SliderThumb aria-label="only" />
      </SliderRoot>,
    );
    expect(messages().filter((m) => m.includes('does not match the number of values'))).toHaveLength(1);
  });

  it('Slider:thumb-asChild-void warns once and renders no input for a void child', () => {
    render(
      <SliderRoot defaultValue={[10]}>
        <SliderThumb asChild aria-label="v">
          <img alt="" data-testid="img" />
        </SliderThumb>
      </SliderRoot>,
    );
    expect(messages().filter((m) => m.includes('can hold children'))).toHaveLength(1);
    expect(document.querySelector('input')).toBeNull();
  });

  it('the controlled/uncontrolled switch warns through useControllableState and names Slider', () => {
    const { rerender } = render(<SliderFixture defaultValue={[1]} />);
    rerender(<SliderFixture value={[2]} />);
    expect(messages().some((m) => m.includes('Slider switched between controlled and uncontrolled'))).toBe(true);
  });
});
