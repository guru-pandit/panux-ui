import { staticVars } from '@panux-ui/tokens';

/**
 * The corner radius a multi-line control (`Textarea`) paints for `radius="full"`.
 * `radius-full` is a 9999px token: on a single-line control it makes a pill, but on a
 * box several lines tall the browser scales it down to half the height, which is a
 * lozenge no label band can follow (the band is one line high and its square-ish
 * corners would poke out of the curve). A multi-line control therefore caps its
 * "full" step at one and a half times the large radius, a generously rounded box whose
 * corners a Field's label band matches. `Textarea.css.ts` assigns it to the radius
 * variable and `Field.css.ts` rounds the band by it (minus the border width); both read
 * this one definition so they cannot drift.
 */
export const multilineFullRadius = `calc(${staticVars.radius.lg} * 1.5)`;
