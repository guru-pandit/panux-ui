import '@panux-ui/tokens/styles.css';
// @panux-ui/react's own compiled recipe CSS (Box/Center/Container/Stack/
// Heading/Text/AspectRatio's .css.ts variants) — package.json never exposed
// this subpath before, so every component demo on the docs site was
// silently missing its own styling (only inline styles/tokens applied);
// variant props like Heading's `size`/`weight`/`color` rendered identically
// regardless of value since the classes existed on the element but no rule
// for them was ever loaded.
import '@panux-ui/react/styles.css';
import type { Metadata } from 'next';
import { ROBOTS_INDEXABLE, SITE_URL, SUBLINE, TAGLINE } from '../scripts/lib/site.mjs';
import { RootProvider } from 'fumadocs-ui/provider/next';
import 'fumadocs-ui/style.css';
import type { ReactNode } from 'react';
import { DocsThemeBridge } from './DocsThemeBridge';
import { PanuxSearchDialogLazy } from './components/PanuxSearchDialogLazy';
import { rootProviderTheme } from './docsTheme';
import { fontMono, fontSans } from './fonts';
import './fumadocs-theme.css';
import './preview-direction.css';
import { PreviewDirectionScript } from './PreviewDirectionScript';
import './shiki.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Panux UI', template: '%s | Panux UI' },
  description: `${TAGLINE} ${SUBLINE}`,
  alternates: { canonical: './' },
  openGraph: { siteName: 'Panux UI', type: 'website' },
  robots: ROBOTS_INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * One theme, two consumers. `next-themes` (active through Fumadocs'
 * `RootProvider`) is the single source of truth: it stores the mode under
 * `panux-ui-theme` and puts it on `<html>` as a class (`light | dark |
 * contrast`) for Fumadocs' chrome, and is the only writer of that key. `DocsThemeBridge` then drives
 * `@panux-ui/react`'s `ThemeProvider` controlled from it (a controlled provider writes nothing), so the `--panux-*`
 * tokens every example reads follow the same value. Both inline pre-paint
 * scripts read that one key with the same OS-preference fallback for valid,
 * missing and `system` values (`docsTheme.ts` records where they differ). See docs/adr/0001-styling-engine-and-rsc-strategy.md §2.
 *
 * The docs-only RTL preview toggle is separate state (`previewDirection.ts`):
 * it flips the Example preview panes and nothing else. Its pre-paint script
 * sits in `<head>`, ahead of first paint.
 *
 * Search: `GET /api/search` is a build-time static Orama export
 * (`app/api/search/route.ts`); `PanuxSearchDialog` (behind the lazy boundary in
 * `components/PanuxSearchDialogLazy.tsx`, fetched on first open) loads it and searches in the
 * browser, and fixes the stock dialog's focus-return and listbox-semantics gaps.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fontSans.variable} ${fontMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <PreviewDirectionScript />
      </head>
      <body>
        <RootProvider
          theme={rootProviderTheme}
          search={{
            SearchDialog: PanuxSearchDialogLazy,
            preload: false,
            options: { api: '/api/search' },
          }}
        >
          <DocsThemeBridge>{children}</DocsThemeBridge>
        </RootProvider>
      </body>
    </html>
  );
}
