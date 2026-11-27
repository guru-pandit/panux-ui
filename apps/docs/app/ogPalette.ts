// Literal hex values on purpose: ImageResponse renders outside the CSS
// cascade, so token variables do not resolve. They are the light-mode values of
// --panux-bg-canvas, --panux-fg-default, --panux-fg-muted and
// --panux-accent-solid (packages/tokens/dist/index.css), and the decorative
// pink is the landing page blob colour (--docs-brand-blob in
// _landing/landing.module.css), the mark's family. opengraphImage.test.ts fails
// when any of them drifts. The pink is decorative and never text.
// Kept apart from opengraph-image.tsx because a Next metadata route file may
// only export the fields Next reads.
export const CANVAS = '#FCFCFC';
export const TEXT = '#1A1A1A';
export const MUTED = '#6B6B6B';
export const TEAL = '#0F766E';
export const PINK = '#F0297A';
