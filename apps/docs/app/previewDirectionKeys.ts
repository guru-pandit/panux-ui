/**
 * Constants for the docs "RTL preview" toggle, split from `previewDirection.ts`
 * (which imports a React hook) so the static Server Component
 * `PreviewDirectionScript.tsx` can read them without pulling a client-only
 * hook import into the server module graph.
 */
export const PREVIEW_DIR_STORAGE_KEY = 'panux-docs-preview-dir';
/** CSS-bridge attribute on `<html>`; deliberately not in the reserved `data-panux-*` namespace. */
export const PREVIEW_DIR_HTML_ATTRIBUTE = 'data-docs-preview-dir';
