import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { BANNED_WORDS } from '../../lib/bannedWords';
import { warningsData } from '../../lib/warnings';
import { WarningsNote, WarningsReference, warningGroupNames } from './ReferenceWarnings';

/** `##` headings outside code fences. */
function h2Headings(markdown: string): string[] {
  let fenced = false;
  const out: string[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    else if (!fenced && /^##\s+/.test(line)) out.push(line.replace(/^##\s+/, '').trim());
  }
  return out;
}

const page = readFileSync(join(process.cwd(), 'content', 'docs', 'contract', 'warnings.mdx'), 'utf8');

describe('the Warnings page', () => {
  it('has one ## heading per group, in the data order, and a <WarningsReference> under each', () => {
    expect(h2Headings(page)).toEqual(warningGroupNames);
    for (const name of warningGroupNames) expect(page).toContain(`<WarningsReference group="${name}" />`);
  });

  it('states once, near the top, that the warnings are development only', () => {
    const intro = page.slice(0, page.indexOf('## '));
    expect(intro).toMatch(/development only/i);
    expect(intro).toMatch(/production build/i);
  });

  it('renders every id of the data, each with when, why and fix', () => {
    const { container } = render(
      <div>
        {warningGroupNames.map((name) => (
          <WarningsReference key={name} group={name} />
        ))}
      </div>,
    );
    const shown = new Set([...container.querySelectorAll('h3 code')].map((el) => el.textContent));
    for (const group of warningsData.groups) {
      for (const warning of group.warnings) {
        expect(shown.has(warning.id), warning.id).toBe(true);
        for (const variant of warning.variants ?? []) expect(container.textContent, variant).toContain(variant);
      }
    }
    expect(container.querySelectorAll('dt').length).toBeGreaterThanOrEqual(warningsData.counts.warnings * 3);
  });

  it('every group link is a docs path', () => {
    for (const group of warningsData.groups) for (const link of group.links) expect(link.href).toMatch(/^\/docs\//);
  });

  it('uses no banned word', () => {
    const text = JSON.stringify(warningsData) + page;
    for (const word of BANNED_WORDS) expect(text.toLowerCase(), word).not.toMatch(new RegExp(`\\b${word}\\b`));
  });

  it.each(['light', 'dark', 'contrast'] as const)('has zero axe violations in the %s theme', async (theme) => {
    const { container } = render(
      <main data-theme={theme}>
        <h1>Warnings</h1>
        <WarningsNote />
        {warningGroupNames.map((name) => (
          <section key={name} aria-label={name}>
            <h2>{name}</h2>
            <WarningsReference group={name} />
          </section>
        ))}
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
