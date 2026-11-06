import { vi } from 'vitest';

/**
 * Shared test doubles for the ThemeProvider suites (not shipped: tsup builds
 * only its named entries, and no shipped (non-test) file imports it).
 */

export const KEY = 'panux-ui-theme';

export interface MatchMediaStub {
  /** Flip the OS preference and notify every live `change` listener. */
  set(dark: boolean): void;
  /** Live `change` listeners right now (0 after every subscriber unmounted). */
  listenerCount(): number;
}

/**
 * A controllable `window.matchMedia` for `(prefers-color-scheme: dark)`:
 * `matches` is read live, and `addEventListener('change')` listeners are real,
 * so a test can change the OS preference at runtime. jsdom has no
 * `matchMedia`, so without this the OS is "light, and not observable".
 */
export function installMatchMedia(initialDark: boolean): MatchMediaStub {
  let dark = initialDark;
  const listeners = new Set<(event: { matches: boolean; media: string }) => void>();
  const query = '(prefers-color-scheme: dark)';
  const mql = {
    get matches() {
      return dark;
    },
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: (event: { matches: boolean; media: string }) => void) =>
      listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: { matches: boolean; media: string }) => void) =>
      listeners.delete(listener),
    addListener: (listener: (event: { matches: boolean; media: string }) => void) => listeners.add(listener),
    removeListener: (listener: (event: { matches: boolean; media: string }) => void) =>
      listeners.delete(listener),
    dispatchEvent: () => false,
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn((q: string) => (q === query ? mql : { ...mql, matches: false, media: q })),
  );
  return {
    set(next) {
      dark = next;
      for (const listener of [...listeners]) listener({ matches: next, media: query });
    },
    listenerCount: () => listeners.size,
  };
}

/**
 * Executes every inline `<script>` under `container` the way a browser does
 * for server-rendered HTML: `document.currentScript` is the real element (so
 * `parentElement` and `dataset` are real), and the text is run as-is.
 * jsdom does not run scripts on `innerHTML`, so this is the only way a test
 * sees the script's effect. `new Function` is test-only (security-baseline.md
 * forbids it in shipped code).
 */
export function runInlineScripts(container: Element): void {
  for (const script of Array.from(container.querySelectorAll('script'))) {
    Object.defineProperty(document, 'currentScript', { configurable: true, get: () => script });
    try {
      new Function(script.textContent ?? '')();
    } finally {
      delete (document as unknown as Record<string, unknown>).currentScript;
    }
  }
}
