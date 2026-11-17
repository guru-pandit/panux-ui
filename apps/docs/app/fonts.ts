import { Geist_Mono, Inter } from 'next/font/google';

// Docs-site typefaces, self-hosted at build time by next/font (no runtime
// request to Google). They feed `--docs-font-sans` / `--docs-font-mono`, which
// fumadocs-theme.css maps onto Fumadocs' `--font-sans` / `--font-mono`; the
// `@panux-ui/tokens` contract is not touched.
export const fontSans = Inter({
  subsets: ['latin'],
  axes: ['opsz'],
  display: 'swap',
  variable: '--docs-font-sans',
});

export const fontMono = Geist_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--docs-font-mono',
});
