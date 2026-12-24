import { render } from '@testing-library/react';
import { createRef, Fragment, type ComponentType } from 'react';
import { describe, expect, it, vi } from 'vitest';
import * as barrel from '../index';
import { Progress } from './Progress';
import { PROGRESS_DEFAULTS, progressRootRecipe } from './Progress.css';

const bar = (container: HTMLElement) =>
  container.querySelector('[role="progressbar"]') as HTMLElement;

describe('Progress structure', () => {
  it('renders a div role=progressbar with the recipe class and aria-valuemin/max always', () => {
    const { container } = render(<Progress.Root value={25} aria-label="Upload" />);
    const el = bar(container);
    expect(el.tagName).toBe('DIV');
    expect(el).toHaveClass(progressRootRecipe());
    expect(el).toHaveAttribute('aria-valuemin', '0');
    expect(el).toHaveAttribute('aria-valuemax', '100');
  });

  it('is exported from the barrel as the namespace and the named parts', () => {
    expect(barrel.Progress).toBe(Progress);
    expect(barrel.ProgressRoot).toBe(Progress.Root);
    expect(barrel.ProgressValueText).toBe(Progress.ValueText);
  });

  it('exposes the five parts on the namespace', () => {
    expect(Object.keys(Progress)).toEqual(['Root', 'Track', 'Indicator', 'Label', 'ValueText']);
  });

  it('keeps the defaults in the recipe', () => {
    expect(PROGRESS_DEFAULTS).toEqual({ size: 'md', colorScheme: 'accent', radius: 'full' });
    const { container } = render(<Progress.Root value={1} aria-label="x" />);
    expect(bar(container)).toHaveClass(
      progressRootRecipe({ size: 'md', colorScheme: 'accent', radius: 'full' }),
    );
  });

  it('applies the axis classes', () => {
    const { container } = render(
      <Progress.Root value={1} aria-label="x" size="lg" colorScheme="danger" radius="none" />,
    );
    expect(bar(container)).toHaveClass(
      progressRootRecipe({ size: 'lg', colorScheme: 'danger', radius: 'none' }),
    );
  });

  it('carries no data-state', () => {
    const { container } = render(<Progress.Root value={50} aria-label="x" />);
    expect(bar(container)).not.toHaveAttribute('data-state');
  });
});

describe('Progress ref, DOM props and asChild per part', () => {
  const parts: [string, ComponentType<Record<string, unknown>>, string][] = [
    ['Root', Progress.Root as ComponentType<Record<string, unknown>>, 'DIV'],
    ['Track', Progress.Track as ComponentType<Record<string, unknown>>, 'DIV'],
    ['Indicator', Progress.Indicator as ComponentType<Record<string, unknown>>, 'DIV'],
    ['Label', Progress.Label as ComponentType<Record<string, unknown>>, 'SPAN'],
    ['ValueText', Progress.ValueText as ComponentType<Record<string, unknown>>, 'SPAN'],
  ];

  it.each(parts)('%s forwards the ref and spreads DOM props and className', (name, Part, tag) => {
    const ref = createRef<HTMLElement>();
    const onClick = vi.fn();
    const { container } = render(
      <Part
        ref={ref}
        data-testid="t"
        className="mine"
        title="hello"
        onClick={onClick}
        {...(name === 'Root' ? { 'aria-label': 'x', value: 1 } : {})}
      />,
    );
    const el = container.firstElementChild as HTMLElement;
    expect(ref.current).toBe(el);
    expect(el.tagName).toBe(tag);
    expect(el).toHaveAttribute('data-testid', 't');
    expect(el).toHaveAttribute('title', 'hello');
    expect(el).toHaveClass('mine');
    el.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each(parts)('%s renders onto its child with asChild', (name, Part) => {
    const ref = createRef<HTMLElement>();
    const { container } = render(
      <Part
        asChild
        ref={ref}
        className="mine"
        {...(name === 'Root' ? { 'aria-label': 'x', value: 1 } : {})}
      >
        <section data-child="" />
      </Part>,
    );
    const el = container.firstElementChild as HTMLElement;
    expect(el.tagName).toBe('SECTION');
    expect(el).toHaveAttribute('data-child');
    expect(el).toHaveClass('mine');
    expect(ref.current).toBe(el);
    if (name === 'Root') expect(el).toHaveAttribute('role', 'progressbar');
  });

  it('parts used outside a Root render without throwing', () => {
    const { container } = render(
      <>
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
        <Progress.Label>L</Progress.Label>
        <Progress.ValueText>V</Progress.ValueText>
      </>,
    );
    expect(container.children).toHaveLength(3);
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
  });
});

describe('Progress value handling', () => {
  it('exposes a determinate value through aria-valuenow, aria-valuetext and the inline fraction', () => {
    const { container } = render(<Progress.Root value={40} aria-label="x" />);
    const el = bar(container);
    expect(el).toHaveAttribute('aria-valuenow', '40');
    expect(el).toHaveAttribute('aria-valuetext', '40%');
    expect(el.style.getPropertyValue('--panux-progress-value')).toBe('0.4');
    expect(el).not.toHaveAttribute('data-indeterminate');
    expect(el).not.toHaveAttribute('data-complete');
  });

  it('null and omitted are indeterminate: no valuenow, no valuetext, data-indeterminate', () => {
    for (const element of [
      <Progress.Root key="a" value={null} aria-label="x" />,
      <Progress.Root key="b" aria-label="x" />,
    ]) {
      const { container, unmount } = render(element);
      const el = bar(container);
      expect(el).not.toHaveAttribute('aria-valuenow');
      expect(el).not.toHaveAttribute('aria-valuetext');
      expect(el).toHaveAttribute('data-indeterminate', '');
      expect(el).toHaveAttribute('aria-valuemin', '0');
      expect(el).toHaveAttribute('aria-valuemax', '100');
      expect(el.style.getPropertyValue('--panux-progress-value')).toBe('0');
      unmount();
    }
  });

  it('clamps above max and below min', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const over = render(<Progress.Root value={150} aria-label="x" />);
    expect(bar(over.container)).toHaveAttribute('aria-valuenow', '100');
    expect(bar(over.container).style.getPropertyValue('--panux-progress-value')).toBe('1');
    over.unmount();
    const under = render(<Progress.Root value={-5} aria-label="x" />);
    expect(bar(under.container)).toHaveAttribute('aria-valuenow', '0');
    expect(bar(under.container).style.getPropertyValue('--panux-progress-value')).toBe('0');
    warn.mockRestore();
  });

  it('honours min and max', () => {
    const { container } = render(<Progress.Root value={15} min={10} max={20} aria-label="x" />);
    const el = bar(container);
    expect(el).toHaveAttribute('aria-valuemin', '10');
    expect(el).toHaveAttribute('aria-valuemax', '20');
    expect(el).toHaveAttribute('aria-valuenow', '15');
    expect(el).toHaveAttribute('aria-valuetext', '50%');
    expect(el.style.getPropertyValue('--panux-progress-value')).toBe('0.5');
  });

  it('data-complete is present exactly when the clamped value equals max', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const done = render(<Progress.Root value={100} aria-label="x" />);
    expect(bar(done.container)).toHaveAttribute('data-complete', '');
    done.unmount();
    const clamped = render(<Progress.Root value={250} aria-label="x" />);
    expect(bar(clamped.container)).toHaveAttribute('data-complete', '');
    clamped.unmount();
    const zero = render(<Progress.Root value={0} aria-label="x" />);
    expect(bar(zero.container)).not.toHaveAttribute('data-complete');
    zero.unmount();
    const none = render(<Progress.Root value={null} aria-label="x" />);
    expect(bar(none.container)).not.toHaveAttribute('data-complete');
    warn.mockRestore();
  });

  it.each([
    ['NaN', { value: Number.NaN }],
    ['Infinity', { value: Number.POSITIVE_INFINITY }],
    ['min equal to max', { value: 5, min: 5, max: 5 }],
    ['min above max', { value: 5, min: 9, max: 5 }],
  ])('%s renders indeterminate', (_name, props) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<Progress.Root aria-label="x" {...props} />);
    const el = bar(container);
    expect(el).toHaveAttribute('data-indeterminate', '');
    expect(el).not.toHaveAttribute('aria-valuenow');
    expect(el).not.toHaveAttribute('data-complete');
    warn.mockRestore();
  });

  it('getValueText replaces the default and receives the clamped value and the range', () => {
    const getValueText = vi.fn(
      (value: number, range: { min: number; max: number }) => `${value} of ${range.max}`,
    );
    const { container } = render(
      <Progress.Root value={3} min={0} max={10} getValueText={getValueText} aria-label="x">
        <Progress.ValueText />
      </Progress.Root>,
    );
    expect(bar(container)).toHaveAttribute('aria-valuetext', '3 of 10');
    expect(container.querySelector('span')).toHaveTextContent('3 of 10');
    expect(getValueText).toHaveBeenCalledWith(3, { min: 0, max: 10 });
  });

  it('does not call getValueText while indeterminate', () => {
    const getValueText = vi.fn(() => 'x');
    render(<Progress.Root value={null} getValueText={getValueText} aria-label="x" />);
    expect(getValueText).not.toHaveBeenCalled();
  });

  it('rounds the default text', () => {
    const { container } = render(<Progress.Root value={33.4} aria-label="x" />);
    expect(bar(container)).toHaveAttribute('aria-valuetext', '33%');
  });
});

describe('Progress inline style variable', () => {
  it('merges with the consumer style: the consumer keys stay, the value is ours', () => {
    const { container } = render(
      <Progress.Root
        value={50}
        aria-label="x"
        style={{ color: 'red', '--panux-progress-value': '0.9' } as React.CSSProperties}
      />,
    );
    const el = bar(container);
    expect(el.style.color).toBe('red');
    expect(el.style.getPropertyValue('--panux-progress-value')).toBe('0.5');
  });
});

describe('Progress naming', () => {
  it('names the bar by a direct Label and injects its id', () => {
    const { container } = render(
      <Progress.Root value={10}>
        <Progress.Label>Uploading</Progress.Label>
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>,
    );
    const el = bar(container);
    const label = container.querySelector('span') as HTMLElement;
    expect(label.id).not.toBe('');
    expect(el).toHaveAttribute('aria-labelledby', label.id);
  });

  it('looks through one Fragment', () => {
    const { container } = render(
      <Progress.Root value={10}>
        <Fragment>
          <Progress.Label>Uploading</Progress.Label>
          <Progress.ValueText />
        </Fragment>
      </Progress.Root>,
    );
    const label = container.querySelector('span') as HTMLElement;
    expect(bar(container)).toHaveAttribute('aria-labelledby', label.id);
    expect(container.querySelectorAll('span')[1]).toHaveTextContent('10%');
  });

  it('a consumer id on the Label wins and is the one referenced', () => {
    const { container } = render(
      <Progress.Root value={10}>
        <Progress.Label id="mine">Uploading</Progress.Label>
      </Progress.Root>,
    );
    expect(container.querySelector('span')).toHaveAttribute('id', 'mine');
    expect(bar(container)).toHaveAttribute('aria-labelledby', 'mine');
  });

  it('a consumer aria-labelledby or aria-label wins over the Label wiring', () => {
    const a = render(
      <Progress.Root value={10} aria-labelledby="other">
        <Progress.Label>Uploading</Progress.Label>
      </Progress.Root>,
    );
    expect(bar(a.container)).toHaveAttribute('aria-labelledby', 'other');
    a.unmount();
    const b = render(
      <Progress.Root value={10} aria-label="Mine">
        <Progress.Label>Uploading</Progress.Label>
      </Progress.Root>,
    );
    expect(bar(b.container)).not.toHaveAttribute('aria-labelledby');
    expect(bar(b.container)).toHaveAttribute('aria-label', 'Mine');
  });

  it('only the first direct Label is wired', () => {
    const { container } = render(
      <Progress.Root value={10}>
        <Progress.Label>One</Progress.Label>
        <Progress.Label>Two</Progress.Label>
      </Progress.Root>,
    );
    const [first, second] = Array.from(container.querySelectorAll('span'));
    expect(first?.id).not.toBe('');
    expect(second?.id).toBe('');
  });

  it('an own ValueText child is not replaced, and an empty one is blank while indeterminate', () => {
    const own = render(
      <Progress.Root value={10} aria-label="x">
        <Progress.ValueText>ten</Progress.ValueText>
      </Progress.Root>,
    );
    expect(own.container.querySelector('span')).toHaveTextContent('ten');
    own.unmount();
    const blank = render(
      <Progress.Root value={null} aria-label="x">
        <Progress.ValueText />
      </Progress.Root>,
    );
    expect(blank.container.querySelector('span')).toHaveTextContent('');
  });

  it('does not touch the children of an asChild Root', () => {
    const { container } = render(
      <Progress.Root asChild value={10} aria-label="x">
        <section>
          <Progress.Label>L</Progress.Label>
        </section>
      </Progress.Root>,
    );
    expect(container.querySelector('span')).not.toHaveAttribute('id');
    expect(bar(container)).not.toHaveAttribute('aria-labelledby');
  });
});
