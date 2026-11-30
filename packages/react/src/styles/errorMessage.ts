import { staticVars } from '@panux-ui/tokens';
import type { StyleRule } from '@vanilla-extract/css';

/**
 * The error message box shared by `Field.Error` and `Fieldset.Error`: a flex row with a
 * non-text glyph (a triangle, so the error does not rest on colour alone) drawn on
 * `::before` with an empty `content`. The component never adds children to core's error
 * part (children are the message), so the glyph is `aria-hidden` by construction.
 * `color` is the colour (a component variable). `forcedColor` is the system colour the
 * text takes under forced colors when the component does not map its variable there.
 * The glyph is a background (discarded under forced colors), so it keeps its shape with
 * the system CanvasText, a pair that is legible on the Canvas the message sits on.
 */
export function errorMessageStyle(color: string, forcedColor?: 'CanvasText'): StyleRule {
  return {
    display: 'flex',
    alignItems: 'flex-start',
    gap: staticVars.space['2'],
    color,
    fontFamily: staticVars.font.family.ui,
    fontSize: staticVars.font.size.sm,
    lineHeight: staticVars.font.lineHeight.snug,
    selectors: {
      '&::before': {
        content: '""',
        flex: 'none',
        inlineSize: '0.875em',
        blockSize: '0.875em',
        marginBlockStart: 'calc((1lh - 0.875em) / 2)',
        backgroundColor: 'currentColor',
        clipPath: 'polygon(50% 0, 100% 100%, 0 100%)',
      },
    },
    '@media': {
      '(forced-colors: active)': {
        ...(forcedColor ? { color: forcedColor } : {}),
        selectors: {
          // A background is discarded under forced colors; keep the shape with a system colour.
          '&::before': { forcedColorAdjust: 'none', backgroundColor: 'CanvasText' },
        },
      },
    },
  };
}
