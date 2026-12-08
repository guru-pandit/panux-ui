import { fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import {
  SliderRange,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  type SliderRootProps,
} from './Slider';

/*
 * Test-only fixtures for the slider entry. Not exported from the package.
 */

export interface SliderFixtureProps extends SliderRootProps {
  /** Names the thumb(s) with an `aria-label` (default true). Turn it off when a Field label names a lone thumb. */
  withName?: boolean;
  /** Renders the Range part (default true). */
  withRange?: boolean;
}

/** A full slider: Root, Track, Range and one Thumb per value (one when there is no value), each with a test id. */
export function SliderFixture({ withName = true, withRange = true, ...rest }: SliderFixtureProps) {
  const count = (rest.value ?? rest.defaultValue ?? [0]).length;
  const labels = ['Minimum', 'Maximum'];
  return (
    <SliderRoot data-testid="root" {...rest}>
      <SliderTrack data-testid="track">
        {withRange ? <SliderRange data-testid="range" /> : null}
      </SliderTrack>
      {Array.from({ length: Math.min(count, 2) }, (_, index) => (
        <SliderThumb
          key={index}
          data-testid={`thumb-${index}`}
          {...(withName ? { 'aria-label': count > 1 ? (labels[index] as string) : 'Volume' } : {})}
        />
      ))}
    </SliderRoot>
  );
}

/** The rectangle a horizontal track of `length` pixels occupies, from x = 0. */
export function stubRect(
  element: Element,
  rect: { left?: number; top?: number; width?: number; height?: number },
): void {
  const { left = 0, top = 0, width = 0, height = 0 } = rect;
  element.getBoundingClientRect = () =>
    ({
      x: left,
      y: top,
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      toJSON: () => ({}),
    }) as DOMRect;
}

/** jsdom has no pointer capture: record the calls on the element instead. */
export function stubCapture(element: Element): { set: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> } {
  const set = vi.fn();
  const release = vi.fn();
  (element as unknown as { setPointerCapture: unknown }).setPointerCapture = set;
  (element as unknown as { releasePointerCapture: unknown }).releasePointerCapture = release;
  return { set, release };
}

type PointerInit = { clientX?: number; clientY?: number; pointerId?: number; button?: number };

/** Fires a pointer event that carries coordinates (jsdom's `PointerEvent` is used when it exists). */
export function pointer(
  type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel',
  element: Element,
  init: PointerInit = {},
): boolean {
  return fireEvent[type](element, { pointerId: 1, button: 0, ...init });
}
