/**
 * The standard "visually hidden but present for assistive tech" clip
 * technique, as a plain frozen object. It has no React import, so server-safe
 * code (`announce()`) shares the exact values `VisuallyHidden` renders. Every
 * value is a string so it can be written to a CSSOM declaration property by
 * property as well as passed to a React `style` prop.
 */
export const visuallyHiddenStyle = Object.freeze({
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: '0px',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0px, 0px, 0px, 0px)',
  whiteSpace: 'nowrap',
  border: '0px',
} as const);
