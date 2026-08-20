'use client';

import { createContext, useContext, type ReactNode } from 'react';

/**
 * Carries a demo's machine-extracted source string down to the `Example`
 * block that renders it, without threading a `code` prop back through every
 * demo call site — see `scripts/generate-demo-source.mjs`'s header comment
 * and `.claude/context/docs-page-pattern.md` §4.
 *
 * `null` default (not an empty string) so `Example` can tell "no provider
 * wired at all" apart from "provider wired with empty source" and render its
 * `role="alert"` fallback instead of silently showing nothing — see
 * `Example.tsx`.
 */
const DemoSourceContext = createContext<string | null>(null);

export function DemoSourceProvider({ source, children }: { source: string; children: ReactNode }) {
  return <DemoSourceContext.Provider value={source}>{children}</DemoSourceContext.Provider>;
}

export function useDemoSource(): string | null {
  return useContext(DemoSourceContext);
}
