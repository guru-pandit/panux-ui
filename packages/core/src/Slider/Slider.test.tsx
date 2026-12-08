import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { silenceConsoleError } from '../Checkbox/toggleTestUtils';
import {
  Slider,
  SliderRange,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  useSliderContext,
} from './Slider';
import { SliderFixture } from './sliderTestUtils';

const thumbInput = (index = 0) =>
  screen.getByTestId(`thumb-${index}`).querySelector('input') as HTMLInputElement;
const key = (name: string, index = 0, init: KeyboardEventInit = {}): boolean => {
  const element = thumbInput(index);
  if (document.activeElement !== element) act(() => element.focus());
  return fireEvent.keyDown(element, { key: name, ...init });
};

describe('Slider structure', () => {
  it('renders a Root div with a Track, a Range and a Thumb that holds one hidden range input', () => {
    render(<SliderFixture defaultValue={[30]} />);
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('DIV');
    expect(root).not.toHaveAttribute('role');
    expect(screen.getByTestId('track').tagName).toBe('DIV');
    expect(screen.getByTestId('range').tagName).toBe('DIV');
    const thumb = screen.getByTestId('thumb-0');
    expect(thumb.tagName).toBe('DIV');
    const input = thumbInput();
    expect(input.parentElement).toBe(thumb);
    expect(input).toHaveAttribute('type', 'range');
    expect(input.value).toBe('30');
    expect(input).toHaveAttribute('min', '0');
    expect(input).toHaveAttribute('max', '100');
    expect(input).toHaveAttribute('step', '1');
    expect(input).toHaveAttribute('aria-valuemin', '0');
    expect(input).toHaveAttribute('aria-valuemax', '100');
    expect(input).toHaveAttribute('aria-valuenow', '30');
    expect(screen.getByRole('slider', { name: 'Volume' })).toBe(input);
  });

  it('is visually hidden and never the pointer target', () => {
    render(<SliderFixture defaultValue={[30]} />);
    const style = thumbInput().style;
    expect(style.position).toBe('absolute');
    expect(style.width).toBe('1px');
    expect(style.height).toBe('1px');
  });

  it('defaults to one thumb at min, a range of 0 to 100 and step 1', () => {
    render(<SliderFixture min={10} max={50} />);
    expect(thumbInput().value).toBe('10');
    expect(thumbInput()).toHaveAttribute('min', '10');
    expect(thumbInput()).toHaveAttribute('max', '50');
  });

  it('two values make the Root a role="group"', () => {
    render(<SliderFixture defaultValue={[20, 70]} />);
    expect(screen.getByTestId('root')).toHaveAttribute('role', 'group');
    expect(thumbInput(0).value).toBe('20');
    expect(thumbInput(1).value).toBe('70');
    expect(screen.getAllByRole('slider')).toHaveLength(2);
  });

  it('puts aria-label, aria-labelledby, aria-describedby and id on the hidden input, everything else on the thumb', () => {
    render(
      <SliderRoot defaultValue={[5]}>
        <SliderTrack />
        <SliderThumb
          data-testid="thumb"
          className="thumb"
          id="vol"
          aria-label="Volume"
          aria-labelledby="other"
          aria-describedby="hint"
          title="t"
        />
      </SliderRoot>,
    );
    const thumb = screen.getByTestId('thumb');
    const input = thumb.querySelector('input') as HTMLInputElement;
    expect(input).toHaveAttribute('id', 'vol');
    expect(input).toHaveAttribute('aria-label', 'Volume');
    expect(input).toHaveAttribute('aria-labelledby', 'other');
    expect(input).toHaveAttribute('aria-describedby', 'hint');
    for (const name of ['id', 'aria-label', 'aria-labelledby', 'aria-describedby']) {
      expect(thumb).not.toHaveAttribute(name);
    }
    expect(thumb).toHaveClass('thumb');
    expect(thumb).toHaveAttribute('title', 't');
  });

  it('gives a thumb with no id an id of its own', () => {
    render(<SliderFixture defaultValue={[5]} />);
    expect(thumbInput().id).not.toBe('');
  });

  it('keeps the consumer children of the thumb next to the input', () => {
    render(
      <SliderRoot defaultValue={[5]}>
        <SliderThumb data-testid="thumb" aria-label="v">
          <span data-testid="glyph" />
        </SliderThumb>
      </SliderRoot>,
    );
    const thumb = screen.getByTestId('thumb');
    expect(thumb.children).toHaveLength(2);
    expect(thumb.firstElementChild).toBe(screen.getByTestId('glyph'));
    expect(thumb.lastElementChild?.tagName).toBe('INPUT');
  });
});

describe('Slider value and state', () => {
  it('an uncontrolled slider changes with the keyboard and calls onValueChange with every value', () => {
    const onValueChange = vi.fn();
    render(<SliderFixture defaultValue={[50]} onValueChange={onValueChange} />);
    key('ArrowRight');
    expect(thumbInput().value).toBe('51');
    expect(onValueChange).toHaveBeenLastCalledWith([51]);
  });

  it('a controlled slider shows the value, and a refused change falls back to it', () => {
    const onValueChange = vi.fn();
    render(<SliderFixture value={[40]} onValueChange={onValueChange} />);
    key('ArrowRight');
    expect(onValueChange).toHaveBeenCalledWith([41]);
    expect(thumbInput().value).toBe('40');
    // The next key starts from what is displayed, not from the refused value.
    key('ArrowRight');
    expect(onValueChange).toHaveBeenLastCalledWith([41]);
  });

  it('a controlled slider follows its parent', () => {
    function Controlled() {
      const [value, setValue] = useState([10]);
      return <SliderFixture value={value} onValueChange={setValue} />;
    }
    render(<Controlled />);
    key('PageUp');
    expect(thumbInput().value).toBe('20');
    expect(thumbInput()).toHaveAttribute('aria-valuenow', '20');
  });

  it('clamps and snaps a defaultValue and a value into the range', () => {
    render(
      <>
        <SliderFixture defaultValue={[150]} />
        <SliderFixture defaultValue={[-10]} />
        <SliderFixture defaultValue={[7.4]} step={5} />
        <SliderFixture defaultValue={[NaN]} min={3} />
      </>,
    );
    const values = screen.getAllByRole('slider').map((input) => (input as HTMLInputElement).value);
    expect(values).toEqual(['100', '0', '5', '3']);
  });

  it('the largest reachable value is the last step below max', () => {
    render(<SliderFixture defaultValue={[0]} max={10} step={3} />);
    expect(thumbInput()).toHaveAttribute('max', '9');
    key('End');
    expect(thumbInput().value).toBe('9');
  });

  it('keeps float steps exact', () => {
    render(<SliderFixture defaultValue={[0]} step={0.1} max={1} />);
    key('ArrowRight');
    key('ArrowRight');
    key('ArrowRight');
    expect(thumbInput().value).toBe('0.3');
  });

  it('a native input event (the screen reader adjust gesture) changes the value and commits once', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(<SliderFixture defaultValue={[10]} onValueChange={onValueChange} onValueCommit={onValueCommit} />);
    fireEvent.change(thumbInput(), { target: { value: '40' } });
    expect(thumbInput().value).toBe('40');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith([40]);
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([40]);
  });

  it('a native input event outside the range or off the step is clamped and snapped', () => {
    render(<SliderFixture defaultValue={[10]} step={5} />);
    fireEvent.change(thumbInput(), { target: { value: '100' } });
    fireEvent.change(thumbInput(), { target: { value: '46' } });
    expect(thumbInput().value).toBe('45');
  });

  it('onValueCommit fires once for each key that changes a value, and not for a key at the bound', () => {
    const onValueCommit = vi.fn();
    render(<SliderFixture defaultValue={[99]} onValueCommit={onValueCommit} />);
    key('ArrowRight');
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenLastCalledWith([100]);
    key('ArrowRight');
    key('End');
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    key('ArrowLeft');
    expect(onValueCommit).toHaveBeenCalledTimes(2);
    expect(onValueCommit).toHaveBeenLastCalledWith([99]);
  });

  it('the thumbs of a Strict Mode tree keep their own indexes', () => {
    render(
      <StrictMode>
        <SliderFixture defaultValue={[20, 70]} />
      </StrictMode>,
    );
    expect(thumbInput(0).value).toBe('20');
    expect(thumbInput(1).value).toBe('70');
  });

  it('a thumb index follows the render order again after a re-render', () => {
    const { rerender } = render(<SliderFixture defaultValue={[20, 70]} />);
    rerender(<SliderFixture defaultValue={[20, 70]} className="x" />);
    expect(thumbInput(0).value).toBe('20');
    expect(thumbInput(1).value).toBe('70');
  });
});

describe('Slider value text', () => {
  it('has no aria-valuetext by default', () => {
    render(<SliderFixture defaultValue={[30]} />);
    expect(thumbInput()).not.toHaveAttribute('aria-valuetext');
  });

  it('formats with formatOptions and the locale', () => {
    render(
      <>
        <SliderFixture defaultValue={[0.5]} min={0} max={1} step={0.01} formatOptions={{ style: 'percent' }} />
        <SliderFixture defaultValue={[1234.5]} max={5000} step={0.5} locale="de-DE" formatOptions={{ maximumFractionDigits: 1 }} />
      </>,
    );
    const [first, second] = screen.getAllByRole('slider');
    expect(first).toHaveAttribute('aria-valuetext', new Intl.NumberFormat('en-US', { style: 'percent' }).format(0.5));
    expect(second).toHaveAttribute(
      'aria-valuetext',
      new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(1234.5),
    );
  });

  it('getValueText wins over formatOptions and receives the index', () => {
    const getValueText = vi.fn((value: number, index: number) => `${index}:${value} days`);
    render(
      <SliderFixture
        defaultValue={[2, 5]}
        max={10}
        formatOptions={{ style: 'percent' }}
        getValueText={getValueText}
      />,
    );
    expect(thumbInput(0)).toHaveAttribute('aria-valuetext', '0:2 days');
    expect(thumbInput(1)).toHaveAttribute('aria-valuetext', '1:5 days');
  });

  it('updates the value text as the value changes', () => {
    render(<SliderFixture defaultValue={[2]} max={10} getValueText={(value) => `${value} days`} />);
    key('ArrowRight');
    expect(thumbInput()).toHaveAttribute('aria-valuetext', '3 days');
  });
});

describe('Slider forms', () => {
  it('submits each thumb under the shared name, lower value first, and the form attribute is forwarded', () => {
    render(
      <>
        <form data-testid="form" id="f1" />
        <SliderFixture defaultValue={[20, 70]} name="price" form="f1" />
      </>,
    );
    const data = new FormData(screen.getByTestId('form') as HTMLFormElement);
    expect(data.getAll('price')).toEqual(['20', '70']);
    expect(thumbInput(0)).toHaveAttribute('form', 'f1');
  });

  it('a disabled slider submits nothing', () => {
    render(
      <form data-testid="form">
        <SliderFixture defaultValue={[20]} name="v" disabled />
      </form>,
    );
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).getAll('v')).toEqual([]);
    expect(thumbInput()).toBeDisabled();
  });

  it('an uncontrolled slider returns to its default on a form reset without calling onValueChange', () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <SliderFixture defaultValue={[20]} name="v" onValueChange={onValueChange} />
      </form>,
    );
    key('PageUp');
    expect(thumbInput().value).toBe('30');
    onValueChange.mockClear();
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(thumbInput().value).toBe('20');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a controlled slider is not reset by its form', () => {
    render(
      <form data-testid="form">
        <SliderFixture value={[60]} onValueChange={() => {}} name="v" />
      </form>,
    );
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect(thumbInput().value).toBe('60');
  });

  it('a form reset restores a range', () => {
    render(
      <form data-testid="form">
        <SliderFixture defaultValue={[20, 70]} name="v" />
      </form>,
    );
    key('PageUp', 0);
    key('PageDown', 1);
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    expect([thumbInput(0).value, thumbInput(1).value]).toEqual(['20', '70']);
  });
});

describe('Slider flags and data attributes', () => {
  it('carries the Field attributes on the Root, the Thumb and the input', () => {
    render(<SliderFixture defaultValue={[5]} disabled required invalid readOnly />);
    for (const element of [screen.getByTestId('root'), screen.getByTestId('thumb-0'), thumbInput()]) {
      for (const attribute of ['data-disabled', 'data-required', 'data-invalid', 'data-readonly']) {
        expect(element).toHaveAttribute(attribute, '');
      }
    }
    expect(thumbInput()).toBeDisabled();
    expect(thumbInput()).toHaveAttribute('aria-invalid', 'true');
    expect(thumbInput()).toHaveAttribute('aria-readonly', 'true');
    expect(thumbInput()).toHaveAttribute('required');
  });

  it('carries no state attribute by default and no data-state', () => {
    render(<SliderFixture defaultValue={[5]} />);
    for (const element of [screen.getByTestId('root'), screen.getByTestId('thumb-0'), thumbInput()]) {
      for (const attribute of ['data-disabled', 'data-required', 'data-invalid', 'data-readonly', 'data-validating', 'data-dragging', 'data-state']) {
        expect(element).not.toHaveAttribute(attribute);
      }
    }
  });

  it('data-orientation is on the Root, Track, Range and Thumb', () => {
    const { rerender } = render(<SliderFixture defaultValue={[5]} />);
    for (const id of ['root', 'track', 'range', 'thumb-0']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-orientation', 'horizontal');
    }
    expect(thumbInput()).not.toHaveAttribute('aria-orientation');
    rerender(<SliderFixture defaultValue={[5]} orientation="vertical" />);
    for (const id of ['root', 'track', 'range', 'thumb-0']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-orientation', 'vertical');
    }
    expect(thumbInput()).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('read-only ignores keys (and still stops the browser) and native changes', () => {
    const onValueChange = vi.fn();
    render(<SliderFixture defaultValue={[5]} readOnly onValueChange={onValueChange} />);
    expect(key('ArrowRight')).toBe(false);
    expect(key('End')).toBe(false);
    fireEvent.change(thumbInput(), { target: { value: '50' } });
    expect(thumbInput().value).toBe('5');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Slider position variables', () => {
  it('sets the fraction of each thumb on the Root, the Range and the Thumb', () => {
    render(<SliderFixture defaultValue={[25, 75]} />);
    const root = screen.getByTestId('root');
    expect(root.style.getPropertyValue('--panux-slider-position-0')).toBe('0.25');
    expect(root.style.getPropertyValue('--panux-slider-position-1')).toBe('0.75');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-start')).toBe('0.25');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-end')).toBe('0.75');
    expect(screen.getByTestId('thumb-0').style.getPropertyValue('--panux-slider-position')).toBe('0.25');
    expect(screen.getByTestId('thumb-1').style.getPropertyValue('--panux-slider-position')).toBe('0.75');
  });

  it('the Range of one thumb starts at the track start', () => {
    render(<SliderFixture defaultValue={[40]} />);
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-start')).toBe('0');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-end')).toBe('0.4');
    expect(screen.getByTestId('root').style.getPropertyValue('--panux-slider-position-1')).toBe('');
  });

  it('follows the value and keeps a consumer style', () => {
    render(<SliderFixture defaultValue={[0]} style={{ color: 'red' }} />);
    key('PageUp');
    expect(screen.getByTestId('root').style.getPropertyValue('--panux-slider-position-0')).toBe('0.1');
    expect(screen.getByTestId('root').style.color).toBe('red');
  });

  it('is 0 when the range has no room', () => {
    silenceConsoleError(() => render(<SliderFixture defaultValue={[5]} min={5} max={5} />));
    expect(screen.getByTestId('root').style.getPropertyValue('--panux-slider-position-0')).toBe('0');
  });
});

describe('Slider refs, DOM props and asChild', () => {
  it('forwards a ref and the DOM props on every part', () => {
    const refs = {
      root: createRef<HTMLDivElement>(),
      track: createRef<HTMLDivElement>(),
      range: createRef<HTMLDivElement>(),
      thumb: createRef<HTMLDivElement>(),
    };
    const onClick = vi.fn();
    render(
      <SliderRoot ref={refs.root} defaultValue={[5]} className="r" data-x="1" id="root-id" onClick={onClick}>
        <SliderTrack ref={refs.track} className="t" data-x="2">
          <SliderRange ref={refs.range} className="g" data-x="3" />
        </SliderTrack>
        <SliderThumb ref={refs.thumb} className="h" data-x="4" aria-label="v" />
      </SliderRoot>,
    );
    expect(refs.root.current).toHaveClass('r');
    expect(refs.root.current).toHaveAttribute('id', 'root-id');
    expect(refs.track.current).toHaveClass('t');
    expect(refs.range.current).toHaveClass('g');
    expect(refs.thumb.current).toHaveClass('h');
    expect(refs.thumb.current?.querySelector('input')).not.toBeNull();
    for (const [name, value] of [['root', '1'], ['track', '2'], ['range', '3'], ['thumb', '4']] as const) {
      expect(refs[name].current).toHaveAttribute('data-x', value);
    }
    fireEvent.click(refs.root.current as HTMLElement);
    expect(onClick).toHaveBeenCalled();
  });

  it('exposes the compound namespace', () => {
    expect(Object.keys(Slider)).toEqual(['Root', 'Track', 'Range', 'Thumb']);
    expect(Slider.Root).toBe(SliderRoot);
  });

  it('asChild renders the child element for the Root, Track and Range with the props merged', () => {
    const rootRef = createRef<HTMLElement>();
    render(
      <SliderRoot asChild defaultValue={[5]}>
        <section ref={rootRef} data-testid="root" className="mine">
          <SliderTrack asChild>
            <span data-testid="track">
              <SliderRange asChild>
                <i data-testid="range" />
              </SliderRange>
            </span>
          </SliderTrack>
          <SliderThumb aria-label="v" />
        </section>
      </SliderRoot>,
    );
    expect(screen.getByTestId('root').tagName).toBe('SECTION');
    expect(screen.getByTestId('root')).toHaveClass('mine');
    expect(screen.getByTestId('root')).toHaveAttribute('data-orientation', 'horizontal');
    expect(rootRef.current).toBe(screen.getByTestId('root'));
    expect(screen.getByTestId('track').tagName).toBe('SPAN');
    expect(screen.getByTestId('track')).toHaveAttribute('data-orientation', 'horizontal');
    expect(screen.getByTestId('range').tagName).toBe('I');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-end')).toBe('0.05');
  });

  it('asChild on the Thumb renders the child with the hidden input inside it, after its own children', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <SliderRoot defaultValue={[5]}>
        <SliderThumb asChild aria-label="v" id="v">
          <button type="button" ref={ref} data-testid="thumb" className="knob">
            <span data-testid="glyph" />
          </button>
        </SliderThumb>
      </SliderRoot>,
    );
    const thumb = screen.getByTestId('thumb');
    expect(thumb.tagName).toBe('BUTTON');
    expect(thumb).toHaveClass('knob');
    expect(ref.current).toBe(thumb);
    expect(thumb).toHaveAttribute('data-orientation', 'horizontal');
    expect(thumb.style.getPropertyValue('--panux-slider-position')).toBe('0.05');
    expect(thumb.firstElementChild).toBe(screen.getByTestId('glyph'));
    const input = thumb.querySelector('input') as HTMLInputElement;
    expect(input).toHaveAttribute('type', 'range');
    expect(input.id).toBe('v');
  });

  it('asChild on the Thumb forwards the thumb ref and the consumer ref of the child', () => {
    const own = createRef<HTMLDivElement>();
    const childRef = createRef<HTMLSpanElement>();
    render(
      <SliderRoot defaultValue={[5]}>
        <SliderThumb asChild ref={own} aria-label="v">
          <span ref={childRef} />
        </SliderThumb>
      </SliderRoot>,
    );
    expect(own.current).toBe(childRef.current);
    expect(own.current?.tagName).toBe('SPAN');
  });
});

describe('Slider misuse and the context hook', () => {
  it.each([
    ['Slider.Track', () => <SliderTrack />],
    ['Slider.Range', () => <SliderRange />],
    ['Slider.Thumb', () => <SliderThumb />],
  ])('%s outside Slider.Root throws a clear error', (name, element) => {
    silenceConsoleError(() => {
      expect(() => render(element())).toThrow(`${name} must be rendered inside Slider.Root`);
    });
  });

  it('useSliderContext throws outside the Root, and reads the state inside it', () => {
    function Probe() {
      const context = useSliderContext('Probe');
      return <output data-testid="probe">{`${context.values.join(',')}|${context.positions.join(',')}|${String(context.dragging)}`}</output>;
    }
    silenceConsoleError(() => {
      expect(() => render(<Probe />)).toThrow('Probe must be rendered inside Slider.Root');
    });
    render(
      <SliderRoot defaultValue={[25]}>
        <Probe />
      </SliderRoot>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('25|0.25|null');
  });

  it('a Thumb beyond the values renders nothing', () => {
    silenceConsoleError(() =>
      render(
        <SliderRoot defaultValue={[5]}>
          <SliderThumb data-testid="a" aria-label="a" />
          <SliderThumb data-testid="b" aria-label="b" />
        </SliderRoot>,
      ),
    );
    expect(screen.getByTestId('a')).toBeInTheDocument();
    expect(screen.queryByTestId('b')).toBeNull();
  });
});

describe('Slider keyboard events keep their default', () => {
  it('an unhandled key and a modified key keep the default action', () => {
    render(<SliderFixture defaultValue={[5]} />);
    expect(key('a')).toBe(true);
    expect(key('Tab')).toBe(true);
    expect(key('ArrowRight', 0, { ctrlKey: true })).toBe(true);
    expect(key('ArrowRight', 0, { altKey: true })).toBe(true);
    expect(key('ArrowRight', 0, { metaKey: true })).toBe(true);
    expect(thumbInput().value).toBe('5');
  });

  it('a key whose default was already prevented is left alone', () => {
    render(<SliderFixture defaultValue={[5]} />);
    act(() => thumbInput().focus());
    const prevent = createEvent.keyDown(thumbInput(), { key: 'ArrowRight', cancelable: true });
    prevent.preventDefault();
    fireEvent(thumbInput(), prevent);
    expect(thumbInput().value).toBe('5');
  });
});
