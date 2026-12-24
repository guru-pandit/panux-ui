import { colorVars } from '@panux-ui/tokens';
import { describe, expect, it } from 'vitest';
import { STATUSES, statusSchemeVars, statusTokens } from './statusScheme';

describe('statusScheme', () => {
  it('lists the four statuses in order', () => {
    expect(STATUSES).toEqual(['info', 'success', 'warning', 'error']);
  });

  it('maps each status to its token group: info->accent, success->success, warning->warning, error->danger', () => {
    expect(statusTokens.info).toEqual({
      solid: colorVars.accent.solid,
      onSolid: colorVars.fg.onAccent,
      bg: colorVars.accent.bg,
      text: colorVars.accent.text,
    });
    expect(statusTokens.success).toEqual({
      solid: colorVars.success.solid,
      onSolid: colorVars.fg.onSuccess,
      bg: colorVars.success.bg,
      text: colorVars.success.text,
    });
    expect(statusTokens.warning).toEqual({
      solid: colorVars.warning.solid,
      onSolid: colorVars.fg.onWarning,
      bg: colorVars.warning.bg,
      text: colorVars.warning.text,
    });
    expect(statusTokens.error).toEqual({
      solid: colorVars.danger.solid,
      onSolid: colorVars.fg.onDanger,
      bg: colorVars.danger.bg,
      text: colorVars.danger.text,
    });
  });

  it('has an entry for every status and nothing else', () => {
    expect(Object.keys(statusTokens)).toEqual([...STATUSES]);
  });

  it('never paints warning text from warning.solid (the 3:1 remedy, see colors.feedback.test.ts)', () => {
    expect(statusTokens.warning.text).toBe(colorVars.warning.text);
    expect(statusTokens.warning.text).not.toBe(colorVars.warning.solid);
  });

  it('statusSchemeVars assigns exactly the four scheme variables per status, under the names it is given', () => {
    const names = { solid: '--s-solid', onSolid: '--s-on', bg: '--s-bg', text: '--s-text' };
    const rules = statusSchemeVars(names);
    expect(Object.keys(rules)).toEqual([...STATUSES]);
    for (const status of STATUSES) {
      expect(rules[status]).toEqual({
        vars: {
          '--s-solid': statusTokens[status].solid,
          '--s-on': statusTokens[status].onSolid,
          '--s-bg': statusTokens[status].bg,
          '--s-text': statusTokens[status].text,
        },
      });
    }
  });
});
