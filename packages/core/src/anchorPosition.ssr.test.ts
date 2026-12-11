// @vitest-environment node
import { describe, expect, it } from 'vitest';

describe('anchorPosition on the server', () => {
  it('imports without window, document or ResizeObserver (SSR safe)', async () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const module = await import('./anchorPosition');
    expect(typeof module.anchorPosition).toBe('function');
  });
});
