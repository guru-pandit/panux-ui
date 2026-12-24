import type { Status } from './statusScheme';

/**
 * The four status glyphs of the Feedback family (`Alert` today, `Toast` next), on a
 * 16 grid, drawn in `currentColor` so they follow the host's icon colour in every
 * variant, theme and forced-colours mode. Internal: not exported from the barrel.
 *
 * Each status has a distinct SHAPE, not only a colour (WCAG 1.4.1): an "i" in a
 * circle (info), a check in a circle (success), an exclamation in a triangle
 * (warning) and a cross in a circle (error). The check and the cross reuse the
 * geometry of the Button lifecycle glyphs (`M3 8.5l3.5 3.5L13 4.5` and
 * `M4 4l8 8M12 4l-8 8`), scaled by 0.55 into the circle. Every glyph is decorative
 * (`aria-hidden`, `focusable="false"`): the status is also carried in text by the host
 * (`data-status`, the Title). The host recipe sets the size.
 */
const glyphProps = {
  'data-panux-status-glyph': '',
  'aria-hidden': 'true',
  focusable: 'false',
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const CIRCLE = <circle cx="8" cy="8" r="6.5" />;

export function InfoGlyph() {
  return (
    <svg {...glyphProps}>
      {CIRCLE}
      <path d="M8 7.25v3.75M8 5h.01" />
    </svg>
  );
}

export function SuccessGlyph() {
  return (
    <svg {...glyphProps}>
      {CIRCLE}
      <path d="M5.25 8.1l1.9 1.9 3.6-4.1" />
    </svg>
  );
}

export function WarningGlyph() {
  return (
    <svg {...glyphProps}>
      <path d="M8 1.75l6.5 11.5h-13z" />
      <path d="M8 6.25v3M8 11.25h.01" />
    </svg>
  );
}

export function ErrorGlyph() {
  return (
    <svg {...glyphProps}>
      {CIRCLE}
      <path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" />
    </svg>
  );
}

/**
 * The glyph for a status. An unknown value renders the info glyph (the component owns
 * the unknown-status warning, not this module).
 */
export function StatusGlyph({ status }: { status: Status }) {
  switch (status) {
    case 'success':
      return <SuccessGlyph />;
    case 'warning':
      return <WarningGlyph />;
    case 'error':
      return <ErrorGlyph />;
    default:
      return <InfoGlyph />;
  }
}
