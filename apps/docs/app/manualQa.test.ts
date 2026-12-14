// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { manualQa, manualQaProblems, type ManualQa } from '../lib/manualQa';
import { componentRegistry } from '../lib/component-registry';

/**
 * Guards for the manual accessibility matrix (lib/manual-qa.json, OQ-12). Today every
 * cell is `not-run`; a result may be recorded only with evidence. The guard is a pure
 * function over the matrix, so the tests below also run it over broken matrices to
 * show it can fail.
 */

const clone = (): ManualQa => JSON.parse(JSON.stringify(manualQa)) as ManualQa;

describe('lib/manual-qa.json', () => {
  it('is sound: every recorded result carries evidence, and the NVDA, VoiceOver and High Contrast cells are still not-run', () => {
    expect(manualQaProblems(manualQa)).toEqual([]);
    const statuses = manualQa.surfaces.flatMap((s) => manualQa.checks.map((c) => manualQa.cells[s.slug]![c.id]!.status));
    expect(statuses.length).toBe(manualQa.surfaces.length * manualQa.checks.length);
    const notRunOnly = new Set(['nvda-firefox', 'voiceover-safari', 'voiceover-ios', 'windows-high-contrast']);
    for (const s of manualQa.surfaces) {
      for (const c of manualQa.checks.filter((c) => notRunOnly.has(c.id))) {
        expect(manualQa.cells[s.slug]![c.id]!.status, `${s.slug} / ${c.id}`).toBe('not-run');
      }
    }
  });

  it('records the Android run of 2026-12-13 and 2026-12-14: touch on every component but Announce, TalkBack passed on eleven (Number Input on 2026-12-14, after the stepper fix)', () => {
    const status = (slug: string, id: string) => manualQa.cells[slug]![id]!.status;
    for (const s of manualQa.surfaces) {
      expect(status(s.slug, 'touch-device'), s.slug).toBe(s.slug === 'announce' ? 'not-run' : 'passed');
    }
    const passed = manualQa.surfaces.filter((s) => status(s.slug, 'talkback-chrome') === 'passed').map((s) => s.slug);
    expect(passed.sort()).toEqual(
      ['button', 'checkbox', 'close-button', 'form', 'icon-button', 'native-select', 'number-input', 'radio', 'select', 'slider', 'switch'],
    );
    expect(status('number-input', 'talkback-chrome')).toBe('passed');
    const e = manualQa.cells['number-input']!['talkback-chrome']!.evidence!;
    expect(e.date).toBe('2026-12-14');
    expect(e.with).toContain('TalkBack 17.0.1');
  });

  it('names only components of the registry, once each', () => {
    const slugs = new Set(componentRegistry.map((c) => c.slug));
    const seen = new Set<string>();
    for (const surface of manualQa.surfaces) {
      expect(slugs.has(surface.slug), `${surface.slug} is a registry component`).toBe(true);
      expect(seen.has(surface.slug), `${surface.slug} listed twice`).toBe(false);
      seen.add(surface.slug);
    }
  });

  it('has unique check ids and no cell for an unknown surface or check', () => {
    const ids = manualQa.checks.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const surfaceSlugs = new Set(manualQa.surfaces.map((s) => s.slug));
    for (const [slug, row] of Object.entries(manualQa.cells)) {
      expect(surfaceSlugs.has(slug), `cell row ${slug}`).toBe(true);
      for (const id of Object.keys(row)) expect(ids, `${slug} / ${id}`).toContain(id);
    }
  });
});

describe('manualQaProblems (the guard can fail)', () => {
  it('flags a result recorded without evidence, with incomplete evidence or with a bad date', () => {
    const qa = clone();
    qa.cells.button!['nvda-firefox'] = { status: 'passed' };
    expect(manualQaProblems(qa)).toEqual(['button / nvda-firefox: passed without complete evidence (by, date, with, notes)']);
    qa.cells.button!['nvda-firefox'] = { status: 'passed', evidence: { by: 'A', date: 'yesterday', with: 'NVDA 2025.1, Firefox 140', notes: 'notes.md' } };
    expect(manualQaProblems(qa)).toHaveLength(1);
    qa.cells.button!['nvda-firefox'] = { status: 'failed', evidence: { by: '', date: '2027-01-02', with: 'x', notes: 'y' } };
    expect(manualQaProblems(qa)).toHaveLength(1);
  });

  it('accepts a result with complete evidence and flags evidence on a not-run cell', () => {
    const qa = clone();
    const evidence = { by: 'A. Tester', date: '2027-01-02', with: 'NVDA 2025.1 and Firefox 140 on Windows 11', notes: 'issues.md, section M1' };
    qa.cells.button!['nvda-firefox'] = { status: 'passed', evidence };
    expect(manualQaProblems(qa)).toEqual([]);
    qa.cells.input!['nvda-firefox'] = { status: 'not-run', evidence };
    expect(manualQaProblems(qa)).toEqual(['input / nvda-firefox: a not-run cell carries evidence']);
  });

  it('flags a missing cell', () => {
    const qa = clone();
    delete qa.cells.form!['touch-device'];
    expect(manualQaProblems(qa)).toEqual(['form / touch-device: no cell']);
  });
});

describe('the Safari screen-reader statement on the Accessibility page', () => {
  const page = readFileSync(join(process.cwd(), 'content', 'docs', 'accessibility', 'index.mdx'), 'utf8');
  const voiceOverCells = (qa: ManualQa) =>
    qa.surfaces.flatMap((s) => qa.checks.filter((c) => c.id.startsWith('voiceover')).map((c) => qa.cells[s.slug]![c.id]!));
  const STATEMENT = /VoiceOver has not been run on any component[^\n]*you have a Mac or an iPhone, you are invited to run it and record the result in `lib\/manual-qa\.json`/;
  const allNotRun = (qa: ManualQa) => voiceOverCells(qa).every((cell) => cell.status === 'not-run');

  it('is on the page exactly while both VoiceOver columns are not-run (a recorded result means the statement must go)', () => {
    expect(voiceOverCells(manualQa).length).toBe(manualQa.surfaces.length * 2);
    expect(STATEMENT.test(page)).toBe(allNotRun(manualQa));
    expect(allNotRun(manualQa)).toBe(true);
  });

  it('the check can fail: a recorded VoiceOver result flips the expectation', () => {
    const qa = clone();
    qa.cells[qa.surfaces[0]!.slug]!['voiceover-safari'] = { status: 'passed' } as never;
    expect(allNotRun(qa)).toBe(false);
    expect(STATEMENT.test('no statement here')).toBe(false);
  });
});
