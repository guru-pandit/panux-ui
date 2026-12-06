import { globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import {
  toggleControl,
  toggleInput,
  toggleLabel,
  TOGGLE_LABEL_INTERACTIVE,
  toggleGlyphRules,
  toggleLabelInteractive,
  toggleMark,
  toggleRoot,
  toggleScheme,
  toggleSizeVars,
  toggleThumb,
  toggleVariant,
  type ToggleKind,
  type ToggleVars,
} from '../../src/styles/toggle';
import { staticVars } from '@panux-ui/tokens';

/**
 * A REFERENCE build of a toggle recipe, used only by `verify-css-forms.test.ts`: it
 * wires the shared fragment (`src/styles/toggle.ts`) exactly the way `Checkbox.css.ts`,
 * `Radio.css.ts` and `Switch.css.ts` will (F2-4..6), with the documented
 * `--panux-checkbox-*`, `--panux-radio-*` and `--panux-switch-*` contracts, and is compiled
 * through the real esbuild and vanilla-extract pipeline. The CSS rules are therefore checked
 * against real compiler output today, before any recipe exists; when a real recipe lands the
 * same rules run on its built CSS as well. It is never part of the package build or its exports.
 *
 * The axis order mirrors the text controls: the base rule, then variant, size, radius, scheme,
 * so each step's variable assignment wins at equal specificity.
 */
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

export function buildReference(kind: ToggleKind, vars: ToggleVars) {
  const root = style(toggleRoot(vars, kind));
  const rootRecipe = recipe(
    {
      base: root,
      variants: {
        ...(kind === 'switch'
          ? {}
          : {
              variant: {
                solid: toggleVariant(vars, 'solid'),
                outline: toggleVariant(vars, 'outline'),
              },
            }),
        size: {
          sm: toggleSizeVars(vars, 'sm', kind),
          md: toggleSizeVars(vars, 'md', kind),
          lg: toggleSizeVars(vars, 'lg', kind),
        },
        ...(vars.radius
          ? {
              radius: {
                none: { vars: { [vars.radius]: staticVars.radius.none } },
                sm: { vars: { [vars.radius]: staticVars.radius.sm } },
                md: { vars: { [vars.radius]: staticVars.radius.md } },
                lg: { vars: { [vars.radius]: staticVars.radius.lg } },
                full: { vars: { [vars.radius]: staticVars.radius.full } },
              },
            }
          : {}),
        colorScheme: Object.fromEntries(
          SCHEMES.map((scheme) => [scheme, toggleScheme(vars, scheme)]),
        ),
      },
    },
    kind,
  );
  const mark = kind === 'switch' ? style(toggleThumb(vars)) : style(toggleMark(vars));
  // A Checkbox Indicator renders both glyphs and CSS picks one (server-safe).
  if (kind === 'checkbox') {
    for (const [selector, rule] of toggleGlyphRules(mark)) globalStyle(selector, rule);
  }
  const label = style(toggleLabel());
  // A link or button inside the Label is lifted above the Input overlay.
  for (const tag of TOGGLE_LABEL_INTERACTIVE) {
    globalStyle(`${label} ${tag}`, toggleLabelInteractive());
  }
  return {
    rootRecipe,
    root,
    input: style(toggleInput()),
    control: style(toggleControl(vars, root, kind)),
    mark,
    label,
  };
}
