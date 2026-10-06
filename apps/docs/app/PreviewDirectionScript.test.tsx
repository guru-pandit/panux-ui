import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PreviewDirectionScript } from './PreviewDirectionScript';
import { PREVIEW_DIR_HTML_ATTRIBUTE, PREVIEW_DIR_STORAGE_KEY } from './previewDirectionKeys';

function scriptSource() {
  const { container } = render(<PreviewDirectionScript />);
  const script = container.querySelector('script');
  expect(script).not.toBeNull();
  return script!.innerHTML;
}

describe('PreviewDirectionScript', () => {
  afterEach(() => {
    document.documentElement.removeAttribute(PREVIEW_DIR_HTML_ATTRIBUTE);
    window.localStorage.clear();
  });

  it('is a plain function component with no hooks (safe as a Server Component)', () => {
    expect(PreviewDirectionScript.toString()).not.toMatch(/useState|useEffect|useContext/);
  });

  it('reads the preview-direction key and sets only the CSS-bridge attribute', () => {
    const source = scriptSource();
    expect(source).toContain(PREVIEW_DIR_STORAGE_KEY);
    expect(source).toContain(PREVIEW_DIR_HTML_ATTRIBUTE);
    expect(source).not.toMatch(/setAttribute\('dir'/);
    expect(source).not.toContain('data-panux');
  });

  it('only acts on the exact stored value "rtl"', () => {
    expect(scriptSource()).toContain(`getItem('${PREVIEW_DIR_STORAGE_KEY}')==='rtl'`);
  });

  it('is static: rendering twice yields identical source (no runtime interpolation)', () => {
    expect(scriptSource()).toBe(scriptSource());
  });

  it('applies html[data-docs-preview-dir=rtl] when executed with a stored rtl value, and not otherwise', () => {
    const source = scriptSource();
    const run = () => new Function(source)();
    window.localStorage.setItem(PREVIEW_DIR_STORAGE_KEY, 'bogus');
    run();
    expect(document.documentElement.hasAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe(false);
    window.localStorage.setItem(PREVIEW_DIR_STORAGE_KEY, 'rtl');
    run();
    expect(document.documentElement.getAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe('rtl');
    document.documentElement.removeAttribute(PREVIEW_DIR_HTML_ATTRIBUTE);
    window.localStorage.clear();
  });

  it('never throws when storage access itself throws (privacy mode / disabled storage) and leaves <html> untouched', () => {
    const source = scriptSource();
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    try {
      expect(() => new Function(source)()).not.toThrow();
      expect(document.documentElement.hasAttribute(PREVIEW_DIR_HTML_ATTRIBUTE)).toBe(false);
    } finally {
      getItem.mockRestore();
    }
  });
});
