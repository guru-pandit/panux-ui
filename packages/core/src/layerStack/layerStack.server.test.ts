// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { getLayers, isTopLayer, pushLayer } from './layerStack';

describe('layerStack on the server (no document)', () => {
  it('pushLayer is a safe no-op and the queries are empty', () => {
    expect(typeof document).toBe('undefined');
    const layer = { contains: () => false };
    const remove = pushLayer(layer);
    expect(getLayers()).toEqual([]);
    expect(isTopLayer(layer)).toBe(false);
    expect(() => remove()).not.toThrow();
  });
});
