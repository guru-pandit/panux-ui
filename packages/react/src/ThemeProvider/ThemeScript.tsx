import { DEFAULT_STORAGE_KEY, type ThemePreference } from './themeStore';

/**
 * Static, build-time-authored script source. It is byte-identical for every
 * instance and every prop: nothing is interpolated into it, so
 * `dangerouslySetInnerHTML` here is safe per
 * .claude/context/security-baseline.md, and one CSP `sha256` hash covers every
 * provider. Per-instance settings arrive only as the escaped attributes
 * `data-storage-key` and `data-default-theme` on the `<script>` element, which
 * the script reads from `document.currentScript.dataset`.
 *
 * It runs synchronously before paint and sets `data-theme` on its parent (the
 * `ThemeProvider` root) to: a valid stored value, else the default, else
 * `'system'`; `'system'` is resolved through `prefers-color-scheme`. A stored
 * value and the default are both checked against the same allowlist as the
 * runtime (`isPreference` in themeStore.ts); an empty key reads nothing; any
 * failure (storage blocked, no `matchMedia`) falls back instead of throwing.
 * See docs/adr/0001-styling-engine-and-rsc-strategy.md §2 RSC Strategy.
 */
const SCRIPT_SOURCE = `(function(){try{var d=document.currentScript,k=d.dataset.storageKey,s=null;if(k===undefined)k='panux-ui-theme';var a=function(v){return v==='light'||v==='dark'||v==='contrast'||v==='system'?v:null};if(k){try{s=a(localStorage.getItem(k))}catch(x){}}var p=s||a(d.dataset.defaultTheme)||'system';if(p==='system'){p='light';try{if(window.matchMedia('(prefers-color-scheme: dark)').matches)p='dark'}catch(x){}}d.parentElement.setAttribute('data-theme',p)}catch(x){}})();`;

export interface ThemeScriptProps {
  /**
   * The `localStorage` key to read the stored preference from. An empty string
   * reads nothing. Passed to the script as an escaped attribute, never
   * interpolated into its source.
   * @default 'panux-ui-theme'
   */
  storageKey?: string;
  /**
   * The preference used when nothing valid is stored; `'system'` follows the
   * OS. Anything outside `light | dark | contrast | system` is ignored by the
   * script.
   * @default 'system'
   */
  defaultTheme?: ThemePreference;
  /** CSP nonce for the inline script (alternatively allow its documented `sha256` hash). */
  nonce?: string;
}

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
 *
 * @dataAttribute data-storage-key The storage key the script reads, set on the script element itself; an empty value means nothing is read.
 * @dataAttribute data-default-theme The preference used when nothing valid is stored, set on the script element itself.
 */
export function ThemeScript({
  storageKey = DEFAULT_STORAGE_KEY,
  defaultTheme = 'system',
  nonce,
}: ThemeScriptProps) {
  return (
    <script
      nonce={nonce}
      data-storage-key={storageKey}
      data-default-theme={defaultTheme}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: SCRIPT_SOURCE }}
    />
  );
}
