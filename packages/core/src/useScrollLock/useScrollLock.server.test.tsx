// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useFocusTrap } from '../useFocusTrap/useFocusTrap';
import { useScrollLock } from './useScrollLock';

describe('useScrollLock and useFocusTrap on the server (no document)', () => {
  it('render without touching document, because they only act in effects', () => {
    expect(typeof document).toBe('undefined');
    function Both() {
      useScrollLock();
      useFocusTrap({ current: null }, { inertOthers: true });
      return createElement('div', null, 'ok');
    }
    expect(renderToString(createElement(Both))).toContain('ok');
  });
});
