import { FieldLabel, FieldRoot, FieldsetRoot } from '@panux-ui/core/field';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as SliderModule from './Slider';
import { Slider, SliderRange, SliderRoot, SliderThumb, SliderTrack } from './Slider';
import { SLIDER_DEFAULTS, sliderRecipe } from './Slider.css';

const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

beforeEach(() => {
  // A throwing render logs through React; keep the output clean.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

function Full({
  root = {},
  thumbs = 1,
}: {
  root?: Partial<React.ComponentProps<typeof SliderRoot>>;
  thumbs?: 1 | 2;
}) {
  return (
    <SliderRoot data-testid="root" {...root}>
      <SliderTrack data-testid="track">
        <SliderRange data-testid="range" />
      </SliderTrack>
      <SliderThumb data-testid="thumb-0" aria-label={thumbs === 2 ? 'Minimum' : 'Volume'} />
      {thumbs === 2 ? <SliderThumb data-testid="thumb-1" aria-label="Maximum" /> : null}
    </SliderRoot>
  );
}

const input = (index = 0) =>
  screen.getByTestId(`thumb-${index}`).querySelector('input') as HTMLInputElement;

function rect(element: Element, box: { left?: number; top?: number; width?: number; height?: number }) {
  const { left = 0, top = 0, width = 0, height = 0 } = box;
  element.getBoundingClientRect = () =>
    ({ x: left, y: top, left, top, width, height, right: left + width, bottom: top + height, toJSON: () => ({}) }) as DOMRect;
}
function capture(element: Element) {
  const set = vi.fn();
  const release = vi.fn();
  (element as unknown as { setPointerCapture: unknown }).setPointerCapture = set;
  (element as unknown as { releasePointerCapture: unknown }).releasePointerCapture = release;
  return { set, release };
}
const pointer = (
  type: 'pointerDown' | 'pointerMove' | 'pointerUp',
  element: Element,
  init: { clientX?: number; clientY?: number } = {},
) => fireEvent[type](element, { pointerId: 1, button: 0, ...init });

describe('Slider roles, names and exports', () => {
  it('renders a slider named by its thumb aria-label and a div root', () => {
    render(<Full />);
    expect(screen.getByRole('slider', { name: 'Volume' })).toBe(input());
    expect(screen.getByTestId('root').tagName).toBe('DIV');
    expect(screen.getByTestId('root')).not.toHaveAttribute('role');
  });

  it('a range Root is a group with two named sliders', () => {
    render(<Full thumbs={2} root={{ defaultValue: [20, 60], 'aria-label': 'Price' }} />);
    expect(screen.getByRole('group', { name: 'Price' })).toBe(screen.getByTestId('root'));
    expect(screen.getAllByRole('slider').map((slider) => slider.getAttribute('aria-label'))).toEqual([
      'Minimum',
      'Maximum',
    ]);
  });

  it('exports the parts and the namespace object, and the namespace holds the same parts', () => {
    expect(Object.keys(SliderModule).sort()).toEqual([
      'Slider',
      'SliderRange',
      'SliderRoot',
      'SliderThumb',
      'SliderTrack',
    ]);
    expect(Slider).toEqual({
      Root: SliderRoot,
      Track: SliderTrack,
      Range: SliderRange,
      Thumb: SliderThumb,
    });
  });
});

describe('Slider classes, axes and data attributes', () => {
  it('puts the recipe classes (with the defaults) on the Root and the consumer className last', () => {
    render(<Full root={{ className: 'mine' }} />);
    const classes = screen.getByTestId('root').className.split(' ');
    expect(classes.at(-1)).toBe('mine');
    expect(screen.getByTestId('root').className).toContain(sliderRecipe());
  });

  it.each(SIZES)('size %s changes the recipe class', (size) => {
    render(<Full root={{ size }} />);
    expect(screen.getByTestId('root').className).toContain(sliderRecipe({ size }));
    if (size !== SLIDER_DEFAULTS.size) {
      expect(screen.getByTestId('root').className).not.toContain(sliderRecipe());
    }
  });

  it.each(SCHEMES)('colorScheme %s changes the recipe class', (colorScheme) => {
    render(<Full root={{ colorScheme }} />);
    expect(screen.getByTestId('root').className).toContain(sliderRecipe({ colorScheme }));
  });

  it('gives every part its own class and keeps the consumer className on each', () => {
    render(
      <SliderRoot>
        <SliderTrack data-testid="track" className="t">
          <SliderRange data-testid="range" className="r" />
        </SliderTrack>
        <SliderThumb data-testid="thumb-0" aria-label="v" className="th" />
      </SliderRoot>,
    );
    for (const [id, own] of [
      ['track', 't'],
      ['range', 'r'],
      ['thumb-0', 'th'],
    ] as const) {
      const classes = screen.getByTestId(id).className.split(' ');
      expect(classes.length, id).toBeGreaterThan(1);
      expect(classes.at(-1), id).toBe(own);
    }
  });

  it('every part carries data-orientation; vertical changes it on all four', () => {
    const { rerender } = render(<Full />);
    for (const id of ['root', 'track', 'range', 'thumb-0']) {
      expect(screen.getByTestId(id), id).toHaveAttribute('data-orientation', 'horizontal');
    }
    rerender(<Full root={{ orientation: 'vertical' }} />);
    for (const id of ['root', 'track', 'range', 'thumb-0']) {
      expect(screen.getByTestId(id), id).toHaveAttribute('data-orientation', 'vertical');
    }
    expect(input()).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('writes the position fractions inline as unitless numbers', () => {
    render(<Full thumbs={2} root={{ defaultValue: [25, 75] }} />);
    expect(screen.getByTestId('root').style.getPropertyValue('--panux-slider-position-0')).toBe('0.25');
    expect(screen.getByTestId('root').style.getPropertyValue('--panux-slider-position-1')).toBe('0.75');
    expect(screen.getByTestId('thumb-1').style.getPropertyValue('--panux-slider-position')).toBe('0.75');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-start')).toBe('0.25');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-end')).toBe('0.75');
  });

  it('a lone thumb fills the Range from the start of the track', () => {
    render(<Full root={{ defaultValue: [40] }} />);
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-start')).toBe('0');
    expect(screen.getByTestId('range').style.getPropertyValue('--panux-slider-position-end')).toBe('0.4');
  });

  it('puts the Forms attributes on the Root and the thumb for each flag', () => {
    render(<Full root={{ disabled: true, readOnly: true, invalid: true, required: true }} />);
    for (const id of ['root', 'thumb-0']) {
      for (const name of ['data-disabled', 'data-readonly', 'data-invalid', 'data-required']) {
        expect(screen.getByTestId(id), `${id} ${name}`).toHaveAttribute(name);
      }
    }
    expect(input()).toBeDisabled();
  });
});

describe('Slider keyboard', () => {
  it('ArrowRight and ArrowUp add the step, ArrowLeft and ArrowDown subtract it (LTR)', async () => {
    const user = userEvent.setup();
    render(<Full root={{ defaultValue: [50] }} />);
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(input().value).toBe('51');
    await user.keyboard('{ArrowUp}');
    expect(input().value).toBe('52');
    await user.keyboard('{ArrowLeft}{ArrowDown}');
    expect(input().value).toBe('50');
  });

  it('PageUp and PageDown move by largeStep; Home and End go to the bounds', async () => {
    const user = userEvent.setup();
    render(<Full root={{ defaultValue: [50], largeStep: 20 }} />);
    await user.tab();
    await user.keyboard('{PageUp}');
    expect(input().value).toBe('70');
    await user.keyboard('{PageDown}{PageDown}');
    expect(input().value).toBe('30');
    await user.keyboard('{Home}');
    expect(input().value).toBe('0');
    await user.keyboard('{End}');
    expect(input().value).toBe('100');
  });

  it('flips Left and Right inside an RTL context', async () => {
    const user = userEvent.setup();
    render(
      <div dir="rtl">
        <Full root={{ defaultValue: [50] }} />
      </div>,
    );
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(input().value).toBe('51');
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(input().value).toBe('49');
    await user.keyboard('{ArrowUp}');
    expect(input().value).toBe('50');
  });

  it('a vertical slider takes Up and Down, and Left and Right as well', async () => {
    const user = userEvent.setup();
    render(<Full root={{ defaultValue: [50], orientation: 'vertical' }} />);
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(input().value).toBe('51');
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(input().value).toBe('49');
    await user.keyboard('{ArrowRight}');
    expect(input().value).toBe('50');
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(input().value).toBe('48');
  });

  it('Home and End stop at the neighbouring thumb of a range', async () => {
    const user = userEvent.setup();
    render(<Full thumbs={2} root={{ defaultValue: [30, 60] }} />);
    act(() => input(0).focus());
    await user.keyboard('{End}');
    expect(input(0).value).toBe('60');
    expect(input(1).value).toBe('60');
    act(() => input(1).focus());
    await user.keyboard('{Home}');
    expect(input(1).value).toBe('60');
  });

  it('a disabled or read-only slider does not change', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Full root={{ defaultValue: [50], readOnly: true }} />);
    act(() => input().focus());
    await user.keyboard('{ArrowRight}{End}');
    expect(input().value).toBe('50');
    rerender(<Full root={{ defaultValue: [50], disabled: true }} />);
    expect(input()).toBeDisabled();
  });
});

describe('Slider pointer (stubbed geometry)', () => {
  function setup(props: Partial<React.ComponentProps<typeof SliderRoot>> = {}, size = { width: 200, height: 20 }) {
    const result = render(<Full root={{ defaultValue: [0], ...props }} />);
    rect(screen.getByTestId('track'), { left: 0, top: 0, ...size });
    const cap = capture(screen.getByTestId('track'));
    return { ...result, cap };
  }

  it('a press on the Track moves the thumb there, captures the pointer, and a drag follows', () => {
    const { cap } = setup();
    pointer('pointerDown', screen.getByTestId('track'), { clientX: 100 });
    expect(input().value).toBe('50');
    expect(cap.set).toHaveBeenCalledWith(1);
    pointer('pointerMove', screen.getByTestId('track'), { clientX: 150 });
    expect(input().value).toBe('75');
    expect(screen.getByTestId('root')).toHaveAttribute('data-dragging', '');
    pointer('pointerUp', screen.getByTestId('track'), { clientX: 150 });
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-dragging');
  });

  it('a vertical slider reads the Y axis from the bottom up', () => {
    setup({ orientation: 'vertical' }, { width: 20, height: 200 });
    pointer('pointerDown', screen.getByTestId('track'), { clientX: 10, clientY: 50 });
    expect(input().value).toBe('75');
  });

  it('a range moves the nearer thumb', () => {
    render(<Full thumbs={2} root={{ defaultValue: [10, 90] }} />);
    rect(screen.getByTestId('track'), { width: 200, height: 20 });
    capture(screen.getByTestId('track'));
    pointer('pointerDown', screen.getByTestId('track'), { clientX: 160 });
    expect([input(0).value, input(1).value]).toEqual(['10', '80']);
  });

  it('a read-only slider ignores the pointer', () => {
    setup({ readOnly: true });
    pointer('pointerDown', screen.getByTestId('track'), { clientX: 100 });
    expect(input().value).toBe('0');
  });

  it('onValueCommit fires through the styled parts: once at pointer up, once per key', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    setup({ onValueCommit });
    pointer('pointerDown', screen.getByTestId('track'), { clientX: 40 });
    pointer('pointerMove', screen.getByTestId('track'), { clientX: 80 });
    expect(onValueCommit).not.toHaveBeenCalled();
    pointer('pointerUp', screen.getByTestId('track'), { clientX: 80 });
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith([40]);
    await user.keyboard('{ArrowRight}');
    expect(onValueCommit).toHaveBeenCalledTimes(2);
    expect(onValueCommit).toHaveBeenLastCalledWith([41]);
  });
});

describe('Slider controlled, uncontrolled and form', () => {
  it('an uncontrolled slider starts at defaultValue and reports changes', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Full root={{ defaultValue: [10], onValueChange }} />);
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(onValueChange).toHaveBeenCalledWith([11]);
    expect(input().value).toBe('11');
  });

  it('a controlled slider shows its value and only changes when the parent does', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState([20]);
      return (
        <>
          <Full root={{ value, onValueChange: setValue }} />
          <output data-testid="out">{value.join(',')}</output>
        </>
      );
    }
    render(<Controlled />);
    await user.tab();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByTestId('out').textContent).toBe('22');
    const fixed = render(<Full root={{ value: [30], onValueChange: () => {} }} />);
    act(() => fixed.container.querySelector('input')!.focus());
    await user.keyboard('{ArrowRight}');
    expect((fixed.container.querySelector('input') as HTMLInputElement).value).toBe('30');
  });

  it('submits one entry per thumb under the name, lower value first, and form.reset restores the default', () => {
    render(
      <form data-testid="form">
        <Full thumbs={2} root={{ defaultValue: [20, 80], name: 'price' }} />
      </form>,
    );
    const form = screen.getByTestId('form') as HTMLFormElement;
    expect(new FormData(form).getAll('price')).toEqual(['20', '80']);
    fireEvent.keyDown(input(0), { key: 'ArrowRight' });
    expect(new FormData(form).getAll('price')).toEqual(['21', '80']);
    act(() => form.reset());
    expect(new FormData(form).getAll('price')).toEqual(['20', '80']);
    expect(input(0).value).toBe('20');
  });
});

describe('Slider asChild, ref and DOM props', () => {
  it('forwards a ref to every part and spreads DOM props', () => {
    const refs = {
      root: createRef<HTMLDivElement>(),
      track: createRef<HTMLDivElement>(),
      range: createRef<HTMLDivElement>(),
      thumb: createRef<HTMLDivElement>(),
    };
    render(
      <SliderRoot ref={refs.root} title="r" data-x="1">
        <SliderTrack ref={refs.track} title="t">
          <SliderRange ref={refs.range} title="g" />
        </SliderTrack>
        <SliderThumb ref={refs.thumb} title="b" aria-label="v" />
      </SliderRoot>,
    );
    expect(refs.root.current).toBeInstanceOf(HTMLDivElement);
    expect(refs.track.current?.getAttribute('title')).toBe('t');
    expect(refs.range.current?.getAttribute('title')).toBe('g');
    expect(refs.thumb.current?.getAttribute('title')).toBe('b');
    expect(refs.root.current?.getAttribute('data-x')).toBe('1');
  });

  it('asChild on all four parts renders the child element with the classes and the ref', () => {
    const ref = createRef<HTMLElement>();
    render(
      <SliderRoot asChild>
        <section data-testid="root">
          <SliderTrack asChild>
            <span data-testid="track">
              <SliderRange asChild>
                <i data-testid="range" />
              </SliderRange>
            </span>
          </SliderTrack>
          <SliderThumb asChild aria-label="v" ref={ref as React.Ref<HTMLDivElement>}>
            <b data-testid="thumb-0" />
          </SliderThumb>
        </section>
      </SliderRoot>,
    );
    expect(screen.getByTestId('root').tagName).toBe('SECTION');
    expect(screen.getByTestId('track').tagName).toBe('SPAN');
    expect(screen.getByTestId('range').tagName).toBe('I');
    expect(screen.getByTestId('thumb-0').tagName).toBe('B');
    expect(ref.current).toBe(screen.getByTestId('thumb-0'));
    for (const id of ['root', 'track', 'range', 'thumb-0']) {
      expect(screen.getByTestId(id).className.length, id).toBeGreaterThan(0);
    }
    expect(screen.getByTestId('thumb-0').querySelector('input')).not.toBeNull();
  });
});

describe('Slider compound misuse', () => {
  it.each([
    ['Track', <SliderTrack key="t" />, 'Slider.Track'],
    ['Range', <SliderRange key="r" />, 'Slider.Range'],
    ['Thumb', <SliderThumb key="h" aria-label="v" />, 'Slider.Thumb'],
  ])('%s outside Slider.Root throws a clear error', (_name, node, label) => {
    expect(() => render(node)).toThrow(new RegExp(`${label.replace('.', '\\.')}.*Slider\\.Root`));
  });
});

describe('Slider in a Field and a Fieldset', () => {
  it('a lone thumb is the Field control: the label names it and the Field attributes arrive', () => {
    render(
      <FieldRoot invalid>
        <FieldLabel>Volume</FieldLabel>
        <SliderRoot defaultValue={[10]} name="v">
          <SliderTrack>
            <SliderRange />
          </SliderTrack>
          <SliderThumb data-testid="thumb-0" />
        </SliderRoot>
      </FieldRoot>,
    );
    expect(screen.getByRole('slider', { name: 'Volume' })).toBe(input());
    expect(screen.getByTestId('thumb-0')).toHaveAttribute('data-invalid');
  });

  it('a disabled Fieldset disables the slider', () => {
    render(
      <FieldsetRoot disabled>
        <Full />
      </FieldsetRoot>,
    );
    expect(input()).toBeDisabled();
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled');
  });

  it('a range takes its group name from aria-labelledby of an outside label', () => {
    function Wrap({ children }: { children: ReactNode }) {
      return (
        <>
          <span id="lbl">Price range</span>
          {children}
        </>
      );
    }
    render(
      <Wrap>
        <Full thumbs={2} root={{ defaultValue: [1, 2], 'aria-labelledby': 'lbl' }} />
      </Wrap>,
    );
    expect(screen.getByRole('group', { name: 'Price range' })).toBeTruthy();
  });
});
