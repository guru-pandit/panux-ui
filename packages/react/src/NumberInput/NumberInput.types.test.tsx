import { describe, expect, it } from 'vitest';
import type { NumberInputInputProps, NumberInputRootProps } from './NumberInput';

// api-conventions D6 (amended 2026-12-08): the look props belong to NumberInput.Input, not Root.
describe('NumberInput look props live on Input, not Root', () => {
  it('Input accepts variant, size, radius and colorScheme', () => {
    const props: NumberInputInputProps = { variant: 'subtle', size: 'lg', radius: 'full', colorScheme: 'danger' };
    expect(props.size).toBe('lg');
  });

  it('Root rejects the look props at type level', () => {
    // @ts-expect-error variant is a NumberInput.Input prop
    const a: NumberInputRootProps = { variant: 'subtle' };
    // @ts-expect-error size is a NumberInput.Input prop
    const b: NumberInputRootProps = { size: 'lg' };
    // @ts-expect-error radius is a NumberInput.Input prop
    const c: NumberInputRootProps = { radius: 'full' };
    // @ts-expect-error colorScheme is a NumberInput.Input prop
    const d: NumberInputRootProps = { colorScheme: 'danger' };
    expect([a, b, c, d]).toHaveLength(4);
  });
});
