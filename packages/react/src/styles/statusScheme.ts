import { colorVars } from '@panux-ui/tokens';

/**
 * Shared status vocabulary for the Feedback family (`Alert` today, `Toast` next):
 * the four statuses a message can carry, and the token group each one paints from.
 * Internal: not exported from the barrel. Pure and hook-free (no `warnOnce`: the
 * unknown-status fallback and its warning belong to the component, which owns the
 * warning id), so it runs in a server component.
 */
export const STATUSES = ['info', 'success', 'warning', 'error'] as const;

export type Status = (typeof STATUSES)[number];

/**
 * The token group of each status: info -> accent, success -> success, warning ->
 * warning, error -> danger. Each entry is the four colours a status needs:
 * `solid` (the strong fill), `onSolid` (text on that fill), `bg` (the quiet tint)
 * and `text` (a hue that reads as text or a glyph on the page or on the tint).
 * Warning text is `warning.text`, never `warning.solid`, which fails 3:1 on its own
 * tint (gated in packages/tokens/src/primitives/colors.feedback.test.ts).
 */
export const statusTokens = {
  info: {
    solid: colorVars.accent.solid,
    onSolid: colorVars.fg.onAccent,
    bg: colorVars.accent.bg,
    text: colorVars.accent.text,
  },
  success: {
    solid: colorVars.success.solid,
    onSolid: colorVars.fg.onSuccess,
    bg: colorVars.success.bg,
    text: colorVars.success.text,
  },
  warning: {
    solid: colorVars.warning.solid,
    onSolid: colorVars.fg.onWarning,
    bg: colorVars.warning.bg,
    text: colorVars.warning.text,
  },
  error: {
    solid: colorVars.danger.solid,
    onSolid: colorVars.fg.onDanger,
    bg: colorVars.danger.bg,
    text: colorVars.danger.text,
  },
} as const satisfies Record<Status, { solid: string; onSolid: string; bg: string; text: string }>;

/** The four scheme variables a component declares for the two-level pattern (Tag precedent). */
export interface StatusSchemeVarNames {
  solid: string;
  onSolid: string;
  bg: string;
  text: string;
}

/**
 * The status classes' variable assignments, Tag's two-level pattern: a status only
 * assigns the four SCHEME variables (`vars.solid`, `vars.onSolid`, `vars.bg`,
 * `vars.text`, which a component declares in its own contract), and the variant
 * only maps those onto its own `bg`, `fg`, `borderColor` and icon colour. Four
 * status classes and three variant classes cover twelve looks. The result is keyed by
 * status, each value a style rule (`{ vars }`) for a recipe variant axis.
 */
export function statusSchemeVars(
  vars: StatusSchemeVarNames,
): Record<Status, { vars: Record<string, string> }> {
  const entry = (status: Status) => ({
    vars: {
      [vars.solid]: statusTokens[status].solid,
      [vars.onSolid]: statusTokens[status].onSolid,
      [vars.bg]: statusTokens[status].bg,
      [vars.text]: statusTokens[status].text,
    },
  });
  return {
    info: entry('info'),
    success: entry('success'),
    warning: entry('warning'),
    error: entry('error'),
  };
}
