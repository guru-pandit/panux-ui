const STORAGE_KEY = 'panux-ui-theme';

/**
 * Static, build-time-authored script source — no dynamic interpolation of
 * runtime/user data, so `dangerouslySetInnerHTML` here is safe per
 * .claude/context/security-baseline.md. Runs synchronously via
 * `document.currentScript` before paint, correcting `data-theme` on its own
 * parent element (the `ThemeProvider` wrapper) from `localStorage` /
 * `prefers-color-scheme` — avoids a flash of the server-guessed default
 * theme. See docs/adr/0001-styling-engine-and-rsc-strategy.md §2 RSC Strategy.
 */
const SCRIPT_SOURCE = `(function(){try{var e=document.currentScript.parentElement;var s=localStorage.getItem('${STORAGE_KEY}');var m=(s==='light'||s==='dark'||s==='contrast')?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');e.setAttribute('data-theme',m);}catch(err){}})();`;

/**
 * No `'use client'` in this file — it is a plain function component with no
 * hooks (zero client JS of its own), and `ThemeProvider` renders it
 * internally as its first child. It is exported from the same source file
 * graph as `ThemeProvider`, so it ships inside the `"use client"`
 * `theme-provider` bundle: importing `ThemeScript` from `@panux-ui/react` (the
 * barrel re-exports the `theme-provider` module, it does not inline it) or from
 * `@panux-ui/react/theme-provider` into a Server Component yields a client
 * reference to the same module, not a server-rendered function. Its output is still a static
 * inline script that runs before hydration.
 */
export function ThemeScript() {
  return <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT_SOURCE }} />;
}

export { STORAGE_KEY };
