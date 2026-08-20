import { primitiveColors } from '@panux-ui/tokens';
import type { ThemeRegistrationRaw } from 'shiki';

/**
 * Custom on-brand Shiki theme built from @panux-ui/tokens' own primitive
 * color scales (deep teal accent + true cool gray + green/amber) — never a
 * copied default like "GitHub Dark"/"Dracula", per
 * .claude/context/design-system.md §Originality Requirement. Deliberately
 * restrained (4 hues, not a rainbow) to match the "direct, technical,
 * unhyped" brand voice.
 *
 * Scale index -> step (see packages/tokens/src/primitives/colors.ts):
 * [1]=step2 subtle bg, [8]=step9 solid, [9]=step10 hovered solid,
 * [10]=step11 low-contrast text, [11]=step12 high-contrast text.
 *
 * Every foreground index below is chosen so its rendered color clears
 * WCAG 2.2 AA (>= 4.5:1) against `editor.background` (gray[1]) in BOTH
 * light and dark — verified against the actual computed hex pairs, not
 * assumed from step number (a step that passes in one mode can fail in the
 * other). `punctuation`/`meta.tag` uses gray[10] (not gray[9], which reads
 * 4.01:1 in light / 4.15:1 in dark) — the same step as `comment`, since the
 * neutral scale's step9/step10 gap is too narrow to fit two distinct
 * low-emphasis grays that both clear 4.5:1; `comment`'s italic keeps the
 * two scopes visually distinct despite the shared color. `constant.numeric`/
 * `constant.language` uses warning[9] (not warning[8], which reads 2.97:1
 * in light) — still the amber/orange hue, one step further into the scale.
 */
function buildTheme(
  name: string,
  type: 'light' | 'dark',
  scale: primitiveColors.ColorScales,
): ThemeRegistrationRaw {
  const { gray, accent, success, warning } = scale;
  return {
    name,
    type,
    colors: {
      'editor.background': gray[1],
      'editor.foreground': gray[11],
    },
    // `settings` — the TextMate-native key Shiki's theme engine actually
    // reads. `tokenColors` (the VSCode-theme-JSON name for the same data) is
    // declared on the type but never consumed by @shikijs/core — verified by
    // grepping its compiled output. Every rule must live here.
    settings: [
      {
        scope: ['comment', 'punctuation.definition.comment'],
        settings: { foreground: gray[10], fontStyle: 'italic' },
      },
      {
        scope: ['punctuation', 'punctuation.definition.tag', 'meta.tag', 'punctuation.separator'],
        settings: { foreground: gray[10] },
      },
      {
        scope: [
          'keyword',
          'keyword.control',
          'keyword.operator.new',
          'storage.type',
          'storage.modifier',
          'variable.language.this',
        ],
        settings: { foreground: accent[8] },
      },
      {
        scope: ['string', 'string.quoted', 'string.template'],
        settings: { foreground: success[8] },
      },
      {
        scope: ['constant.numeric', 'constant.language', 'constant.language.boolean'],
        settings: { foreground: warning[9] },
      },
      {
        scope: [
          'entity.name.tag',
          'entity.name.function',
          'support.class.component',
          'meta.function-call',
        ],
        settings: { foreground: accent[10], fontStyle: 'bold' },
      },
      {
        scope: ['entity.other.attribute-name', 'variable.parameter'],
        settings: { foreground: gray[11] },
      },
    ],
  };
}

export const panuxShikiLight = buildTheme('panux-light', 'light', primitiveColors.light);
export const panuxShikiDark = buildTheme('panux-dark', 'dark', primitiveColors.dark);
