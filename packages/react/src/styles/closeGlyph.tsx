/**
 * The X glyph: two crossed strokes drawn in currentColor, so it follows the
 * host button's text color in every variant, theme and forced-colors mode. It is
 * decorative (aria-hidden, not focusable) because the name comes only from
 * label. It is shared by the close button and the tag remove button; the host
 * recipe sets its size.
 */
export function CloseGlyph() {
  return (
    <svg
      data-panux-close-glyph=""
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    >
      <path d="M4.25 4.25 11.75 11.75" />
      <path d="M11.75 4.25 4.25 11.75" />
    </svg>
  );
}
