import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { SUBLINE, TAGLINE } from '../scripts/lib/site.mjs';

// One site-level Open Graph image, rendered once at build time. Per-page
// images stay deferred (architecture.md, D-S3). Twitter picks this same image
// up through the `twitter:image` fallback to `og:image`.
export const dynamic = 'force-static';
export const alt = `Panux UI. ${TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Literal hex values on purpose: ImageResponse renders outside the CSS
// cascade, so token variables do not resolve. They mirror the light-mode
// canvas, text and accent tokens; the decorative pink is the mark's family and
// is never text.
const CANVAS = '#FCFCFC';
const TEXT = '#18181B';
const MUTED = '#52525B';
const TEAL = '#0F766E';
const PINK = '#EC4899';

// No font file is installed locally (next/font fetches Inter into build
// output as woff2, which ImageResponse cannot read), so this uses
// ImageResponse's bundled default sans.
export default async function OpenGraphImage() {
  const mark = await readFile(join(process.cwd(), 'public', 'brand', 'logo-mark.png'));
  const markSrc = `data:image/png;base64,${mark.toString('base64')}`;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '72px 80px',
        background: CANVAS,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          right: -140,
          bottom: -200,
          width: 560,
          height: 560,
          borderRadius: 280,
          background: PINK,
          opacity: 0.14,
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <img src={markSrc} width={64} height={64} alt="" />
        <div style={{ marginLeft: 20, fontSize: 40, fontWeight: 700, color: TEXT }}>panux-ui</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ width: 96, height: 8, borderRadius: 4, background: TEAL, marginBottom: 36 }} />
        <div
          style={{
            fontSize: 88,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: -2,
            color: TEXT,
            maxWidth: 900,
          }}
        >
          {TAGLINE}
        </div>
        <div style={{ marginTop: 32, fontSize: 32, lineHeight: 1.35, color: MUTED, maxWidth: 780 }}>
          {SUBLINE}
        </div>
      </div>
    </div>,
    { ...size },
  );
}
