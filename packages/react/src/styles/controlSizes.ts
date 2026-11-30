import { staticVars } from '@panux-ui/tokens';

/**
 * The three text-control sizes, as token KEYS: the single table the control fragment
 * (`control.ts`: padding, font size, height) and the Field label geometry (`Field.css.ts`:
 * where the label sits over the control) both read, so the two cannot drift. A key names
 * a step of `staticVars.space`, `staticVars.font.size` and `staticVars.control.height`.
 */
export const CONTROL_SIZES = {
  sm: { height: 'sm', padInline: '2', padBlock: '1', font: 'sm' },
  md: { height: 'md', padInline: '3', padBlock: '2', font: 'md' },
  lg: { height: 'lg', padInline: '4', padBlock: '2', font: 'lg' },
} as const;

/** The size steps as resolved CSS values: the inline padding and the font size of each. */
export function controlSizeValues(size: keyof typeof CONTROL_SIZES): { padInline: string; font: string } {
  const s = CONTROL_SIZES[size];
  return { padInline: staticVars.space[s.padInline], font: staticVars.font.size[s.font] };
}
