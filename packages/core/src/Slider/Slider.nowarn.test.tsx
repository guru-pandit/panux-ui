import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from './Slider';
import { SliderFixture } from './sliderTestUtils';

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Slider stays silent for valid props', () => {
  it('a plain mount, a fine step, a range with named thumbs, a vertical slider and a full-range value', () => {
    render(
      <>
        <SliderFixture />
        <SliderFixture step={0.001} defaultValue={[0.123]} max={1} />
        <SliderFixture defaultValue={[10, 90]} />
        <SliderFixture defaultValue={[0, 100]} orientation="vertical" />
        <SliderFixture defaultValue={[-5]} min={-10} max={10} />
        <SliderFixture value={[30]} onValueChange={() => {}} />
        <SliderFixture defaultValue={[0, 10]} min={0} max={10} step={3} />
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('a lone thumb with no label of its own (a Field or an aria-label on the group names it) and a thumb with aria-labelledby', () => {
    render(
      <>
        <SliderFixture withName={false} defaultValue={[10]} />
        <SliderRoot defaultValue={[10, 20]}>
          <SliderTrack>
            <SliderRange />
          </SliderTrack>
          <SliderThumb aria-labelledby="a" />
          <SliderThumb aria-label="b" />
        </SliderRoot>
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('an asChild thumb on an element that can hold children', () => {
    render(
      <SliderRoot defaultValue={[10]}>
        <SliderThumb asChild aria-label="v">
          <span />
        </SliderThumb>
      </SliderRoot>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('an invalid step falls back to 1 without a warning of its own, and a controlled empty array shows min', () => {
    render(
      <>
        <SliderFixture step={0} defaultValue={[4]} />
        <SliderRoot value={[]} onValueChange={() => {}}>
          <SliderThumb aria-label="v" />
        </SliderRoot>
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });
});
