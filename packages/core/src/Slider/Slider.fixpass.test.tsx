import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack, useSliderContext } from './Slider';
import { pointer, stubCapture, stubRect } from './sliderTestUtils';

/*
 * CP-F3 fix pass for the slider: CR-1 (thumb indexes follow tree order even when
 * a Thumb mounts or unmounts without a Root render), CR-2 (a drag always ends,
 * with or without a Track), CR-11 (no needless rerender) and S-5 (asChild with
 * no element child). warnOnce keeps one process-wide set per file.
 */

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});
const messages = () => warn.mock.calls.map((call) => String(call[0]));

const inputs = () => Array.from(document.querySelectorAll('input[type="range"]')) as HTMLInputElement[];
const shown = () => inputs().map((input) => `${input.getAttribute('aria-label')}=${input.value}`);

describe('CR-1: thumb indexes follow tree order, whatever remounts', () => {
  /** A group of thumbs with its own state, so it can change without the Root rendering. */
  function Thumbs({ labels }: { labels?: string[] }) {
    const [order, setOrder] = useState(labels ?? ['a', 'b']);
    const [generation, setGeneration] = useState(0);
    return (
      <>
        <button type="button" onClick={() => setGeneration((n) => n + 1)}>
          remount
        </button>
        <button type="button" onClick={() => setOrder((current) => current.slice(1))}>
          drop-first
        </button>
        <button type="button" onClick={() => setOrder((current) => ['new', ...current])}>
          add-first
        </button>
        <button type="button" onClick={() => setOrder((current) => [...current, 'last'])}>
          add-last
        </button>
        {order.map((label) => (
          <SliderThumb key={`${label}-${generation}`} aria-label={label} />
        ))}
      </>
    );
  }

  function Harness({ values = [10, 20], labels }: { values?: number[]; labels?: string[] }) {
    return (
      <SliderRoot value={values} onValueChange={() => {}}>
        <SliderTrack>
          <SliderRange />
        </SliderTrack>
        <Thumbs labels={labels} />
      </SliderRoot>
    );
  }
  const click = (name: string) => fireEvent.click(screen.getByText(name));

  it('mounts in tree order', () => {
    render(<Harness />);
    expect(shown()).toEqual(['a=10', 'b=20']);
  });

  it('a remount by key change inside a wrapper (no Root render) keeps both thumbs and their values', () => {
    render(<Harness />);
    click('remount');
    expect(shown()).toEqual(['a=10', 'b=20']);
    click('remount');
    expect(shown()).toEqual(['a=10', 'b=20']);
  });

  it('a remounted thumb is registered: its position variable and keyboard work', () => {
    const onValueChange = vi.fn();
    render(
      <SliderRoot defaultValue={[10, 20]} onValueChange={onValueChange}>
        <Thumbs />
      </SliderRoot>,
    );
    click('remount');
    fireEvent.keyDown(inputs()[1] as HTMLInputElement, { key: 'ArrowRight' });
    expect(onValueChange).toHaveBeenLastCalledWith([10, 21]);
    fireEvent.keyDown(inputs()[0] as HTMLInputElement, { key: 'ArrowRight' });
    expect(onValueChange).toHaveBeenLastCalledWith([11, 21]);
  });

  it('a thumb added before the others takes the first value and the others move down', () => {
    render(<Harness values={[10, 20]} labels={['b']} />);
    expect(shown()).toEqual(['b=10']);
    click('add-first');
    expect(shown()).toEqual(['new=10', 'b=20']);
  });

  it('a thumb added after the others takes the next value', () => {
    render(<Harness labels={['a']} />);
    expect(shown()).toEqual(['a=10']);
    click('add-last');
    expect(shown()).toEqual(['a=10', 'last=20']);
  });

  it('removing the first thumb makes the remaining one the first value', () => {
    render(<Harness />);
    click('drop-first');
    expect(shown()).toEqual(['b=10']);
  });

  it('the first thumb is the Field control after the order changed', () => {
    render(<Harness />);
    click('add-first');
    expect(shown()).toEqual(['new=10', 'a=20']);
    const [first, second] = inputs();
    expect(first?.id).not.toBe('');
    expect(second?.id).not.toBe(first?.id);
  });

  it('StrictMode: mount, remount and dynamic changes give the same indexes', () => {
    render(
      <StrictMode>
        <Harness />
      </StrictMode>,
    );
    expect(shown()).toEqual(['a=10', 'b=20']);
    click('remount');
    expect(shown()).toEqual(['a=10', 'b=20']);
    click('add-first');
    expect(shown()).toEqual(['new=10', 'a=20']);
    click('drop-first');
    expect(shown()).toEqual(['a=10', 'b=20']);
  });

  it('a Root render builds a new index map: a re-render with the same thumbs changes nothing', () => {
    const { rerender } = render(<Harness />);
    rerender(<Harness values={[11, 21]} />);
    expect(shown()).toEqual(['a=11', 'b=21']);
  });

  it('two sliders keep separate index maps while one of them remounts a thumb', () => {
    render(
      <>
        <SliderRoot defaultValue={[1]}>
          <SliderThumb aria-label="solo" />
        </SliderRoot>
        <SliderRoot defaultValue={[5, 6]}>
          <Thumbs />
        </SliderRoot>
      </>,
    );
    click('remount');
    expect(shown()).toEqual(['solo=1', 'a=5', 'b=6']);
  });
});

describe('CR-2: a drag always ends', () => {
  const root = () => screen.getByTestId('root');
  const thumb = () => screen.getByTestId('thumb');
  const input = () => thumb().querySelector('input') as HTMLInputElement;

  it('with no Track: a press on the thumb drags, pointerup ends it, and a later touch pointer works', () => {
    const onValueCommit = vi.fn();
    render(
      <SliderRoot defaultValue={[5]} data-testid="root" onValueCommit={onValueCommit}>
        <SliderThumb data-testid="thumb" aria-label="v" />
      </SliderRoot>,
    );
    stubRect(root(), { width: 100, height: 10 });
    const capture = stubCapture(root());
    pointer('pointerDown', thumb(), { clientX: 5, pointerId: 1 });
    expect(capture.set).toHaveBeenCalledWith(1);
    expect(root()).toHaveAttribute('data-dragging');
    expect(thumb()).toHaveAttribute('data-dragging');
    pointer('pointerMove', thumb(), { clientX: 40, pointerId: 1 });
    expect(input().value).toBe('40');
    pointer('pointerUp', thumb(), { clientX: 40, pointerId: 1 });
    expect(root()).not.toHaveAttribute('data-dragging');
    expect(thumb()).not.toHaveAttribute('data-dragging');
    expect(capture.release).toHaveBeenCalledWith(1);
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([40]);
    // A move after the end changes nothing.
    pointer('pointerMove', thumb(), { clientX: 90, pointerId: 1 });
    expect(input().value).toBe('40');
    // A second press, from another pointer id (a finger), is not ignored.
    pointer('pointerDown', thumb(), { clientX: 40, pointerId: 7 });
    expect(root()).toHaveAttribute('data-dragging');
    pointer('pointerMove', thumb(), { clientX: 70, pointerId: 7 });
    expect(input().value).toBe('70');
    pointer('pointerUp', thumb(), { pointerId: 7 });
    expect(root()).not.toHaveAttribute('data-dragging');
  });

  it('with no Track: pointercancel and a lost capture end the drag too', () => {
    render(
      <SliderRoot defaultValue={[5]} data-testid="root">
        <SliderThumb data-testid="thumb" aria-label="v" />
      </SliderRoot>,
    );
    stubRect(root(), { width: 100, height: 10 });
    stubCapture(root());
    pointer('pointerDown', thumb(), { clientX: 5, pointerId: 1 });
    pointer('pointerCancel', thumb(), { pointerId: 1 });
    expect(root()).not.toHaveAttribute('data-dragging');
    pointer('pointerDown', thumb(), { clientX: 5, pointerId: 2 });
    fireEvent.lostPointerCapture(root(), { pointerId: 2 });
    expect(root()).not.toHaveAttribute('data-dragging');
  });

  it('a Track that does not hold the thumb: the captured Track events bubble to the Root and end the drag', () => {
    render(
      <SliderRoot defaultValue={[5]} data-testid="root">
        <SliderTrack data-testid="track" />
        <SliderThumb data-testid="thumb" aria-label="v" />
      </SliderRoot>,
    );
    stubRect(screen.getByTestId('track'), { width: 100, height: 10 });
    stubCapture(screen.getByTestId('track'));
    pointer('pointerDown', thumb(), { clientX: 5, pointerId: 1 });
    expect(root()).toHaveAttribute('data-dragging');
    pointer('pointerMove', screen.getByTestId('track'), { clientX: 60, pointerId: 1 });
    expect(input().value).toBe('60');
    pointer('pointerUp', screen.getByTestId('track'), { pointerId: 1 });
    expect(root()).not.toHaveAttribute('data-dragging');
  });

  it('with a Track the drag still ends once, and consumer handlers on the Root and the Track still run', () => {
    const onRootUp = vi.fn();
    const onTrackUp = vi.fn();
    const onRootMove = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <SliderRoot
        defaultValue={[0]}
        data-testid="root"
        onPointerUp={onRootUp}
        onPointerMove={onRootMove}
        onValueCommit={onValueCommit}
      >
        <SliderTrack data-testid="track" onPointerUp={onTrackUp} />
        <SliderThumb data-testid="thumb" aria-label="v" />
      </SliderRoot>,
    );
    stubRect(screen.getByTestId('track'), { width: 100, height: 10 });
    stubCapture(screen.getByTestId('track'));
    pointer('pointerDown', screen.getByTestId('track'), { clientX: 30 });
    pointer('pointerMove', screen.getByTestId('track'), { clientX: 50 });
    pointer('pointerUp', screen.getByTestId('track'), { clientX: 50 });
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([50]);
    expect(onRootUp).toHaveBeenCalledTimes(1);
    expect(onTrackUp).toHaveBeenCalledTimes(1);
    expect(onRootMove).toHaveBeenCalled();
  });

  it('a pointer that is not the dragging one does not end the drag', () => {
    render(
      <SliderRoot defaultValue={[5]} data-testid="root">
        <SliderThumb data-testid="thumb" aria-label="v" />
      </SliderRoot>,
    );
    stubRect(root(), { width: 100, height: 10 });
    stubCapture(root());
    pointer('pointerDown', thumb(), { clientX: 5, pointerId: 1 });
    pointer('pointerUp', thumb(), { pointerId: 9 });
    expect(root()).toHaveAttribute('data-dragging');
    pointer('pointerUp', thumb(), { pointerId: 1 });
    expect(root()).not.toHaveAttribute('data-dragging');
  });
});

describe('CR-11: no needless rerender', () => {
  function Counter({ counts }: { counts: { n: number } }) {
    useSliderContext('Counter');
    counts.n += 1;
    return null;
  }
  const thumbInput = () => document.querySelector('input[type="range"]') as HTMLInputElement;

  it('a key that changes nothing (at max) renders nothing more when uncontrolled', () => {
    const counts = { n: 0 };
    render(
      <SliderRoot defaultValue={[100]}>
        <SliderThumb aria-label="v" />
        <Counter counts={counts} />
      </SliderRoot>,
    );
    const before = counts.n;
    fireEvent.keyDown(thumbInput(), { key: 'ArrowRight' });
    fireEvent.keyDown(thumbInput(), { key: 'End' });
    expect(counts.n).toBe(before);
  });

  it('a key that changes the value renders once', () => {
    const counts = { n: 0 };
    render(
      <SliderRoot defaultValue={[10]}>
        <SliderThumb aria-label="v" />
        <Counter counts={counts} />
      </SliderRoot>,
    );
    const before = counts.n;
    fireEvent.keyDown(thumbInput(), { key: 'ArrowRight' });
    expect(thumbInput().value).toBe('11');
    expect(counts.n - before).toBe(1);
  });

  it('a controlled parent that refuses the change still snaps back and renders again', () => {
    const counts = { n: 0 };
    render(
      <SliderRoot value={[10]} onValueChange={() => {}}>
        <SliderThumb aria-label="v" />
        <Counter counts={counts} />
      </SliderRoot>,
    );
    const before = counts.n;
    fireEvent.keyDown(thumbInput(), { key: 'ArrowRight' });
    expect(thumbInput().value).toBe('10');
    expect(counts.n).toBeGreaterThan(before);
  });

  it('a drag move that stays on the same value renders nothing more', () => {
    const counts = { n: 0 };
    render(
      <SliderRoot defaultValue={[50]} data-testid="root">
        <SliderTrack data-testid="track" />
        <SliderThumb aria-label="v" data-testid="thumb" />
        <Counter counts={counts} />
      </SliderRoot>,
    );
    stubRect(screen.getByTestId('track'), { width: 100, height: 10 });
    stubCapture(screen.getByTestId('track'));
    pointer('pointerDown', screen.getByTestId('thumb'), { clientX: 50 });
    const before = counts.n;
    pointer('pointerMove', screen.getByTestId('track'), { clientX: 50 });
    pointer('pointerMove', screen.getByTestId('track'), { clientX: 50.2 });
    expect(counts.n).toBe(before);
  });
});

describe('SEC-5: invalid formatOptions fall back and warn', () => {
  it('a currency that is not a code gives a plain value text and one warning, without crashing', () => {
    render(
      <SliderRoot defaultValue={[1234.5]} formatOptions={{ style: 'currency', currency: 'zz' }} max={5000} step={0.5}>
        <SliderThumb aria-label="v" />
      </SliderRoot>,
    );
    expect((document.querySelector('input[type="range"]') as HTMLInputElement).getAttribute('aria-valuetext')).toBe('1,234.5');
    expect(messages().filter((m) => m.includes('`formatOptions` are not valid'))).toHaveLength(1);
  });
});

describe('S-5: asChild on a Thumb needs an element child', () => {
  it('warns once for a text child and renders no input, like a void child', () => {
    render(
      <SliderRoot defaultValue={[10]}>
        <SliderThumb asChild aria-label="v">
          just text
        </SliderThumb>
      </SliderRoot>,
    );
    expect(messages().filter((m) => m.includes('can hold children'))).toHaveLength(1);
    expect(document.querySelector('input')).toBeNull();
  });

  it('does not warn for a normal element child', () => {
    warn.mockClear();
    act(() => {
      render(
        <SliderRoot defaultValue={[10]}>
          <SliderThumb asChild aria-label="v">
            <span />
          </SliderThumb>
        </SliderRoot>,
      );
    });
    expect(messages().filter((m) => m.includes('Slider.Thumb'))).toHaveLength(0);
  });
});
