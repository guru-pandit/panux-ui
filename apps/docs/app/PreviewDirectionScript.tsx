import { PREVIEW_DIR_HTML_ATTRIBUTE, PREVIEW_DIR_STORAGE_KEY } from './previewDirectionKeys';

/**
 * Static source, composed only from two module constants at build time —
 * nothing from props, the request, or storage is ever interpolated, so
 * `dangerouslySetInnerHTML` is safe per .claude/context/security-baseline.md.
 * It sets `html[data-docs-preview-dir=rtl]` only when the stored value is
 * exactly `'rtl'`; every other value (missing, malformed, tampered) is
 * ignored.
 */
const SCRIPT_SOURCE = `(function(){try{if(localStorage.getItem('${PREVIEW_DIR_STORAGE_KEY}')==='rtl'){document.documentElement.setAttribute('${PREVIEW_DIR_HTML_ATTRIBUTE}','rtl');}}catch(e){}})();`;

/**
 * Pre-paint companion to `previewDirection.ts` — a static Server Component
 * (no hooks, no `'use client'`) rendered in `<head>` by the root layout.
 */
export function PreviewDirectionScript() {
  return <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT_SOURCE }} />;
}
