import data from './manual-qa.json';

/**
 * The typed view of `lib/manual-qa.json`, the manual accessibility matrix the
 * Accessibility page shows. Every cell is `not-run` until a person records a
 * result with evidence (app/manualQa.test.ts enforces that).
 */

export type ManualStatus = 'not-run' | 'passed' | 'failed';

export interface ManualEvidence {
  /** Who ran the check. */
  by: string;
  /** The date it was run, `YYYY-MM-DD`. */
  date: string;
  /** What it was run with: product and version. */
  with: string;
  /** Where the notes are. */
  notes: string;
}

export interface ManualCell {
  status: ManualStatus;
  evidence?: ManualEvidence;
}

export interface ManualQa {
  comment: string;
  checks: Array<{ id: string; label: string; platform: string }>;
  surfaces: Array<{ slug: string; label: string }>;
  cells: Record<string, Record<string, ManualCell>>;
}

export const manualQa = data as unknown as ManualQa;

/**
 * What is wrong with a manual matrix (empty when it is sound): a cell that is not
 * `not-run` must carry evidence (who, when as `YYYY-MM-DD`, with what, where the notes
 * are), a `not-run` cell must carry none, and every surface needs a cell for every check.
 */
export function manualQaProblems(qa: ManualQa): string[] {
  const problems: string[] = [];
  for (const surface of qa.surfaces) {
    for (const check of qa.checks) {
      const cell = qa.cells[surface.slug]?.[check.id];
      const where = `${surface.slug} / ${check.id}`;
      if (!cell) {
        problems.push(`${where}: no cell`);
      } else if (cell.status === 'not-run') {
        if (cell.evidence) problems.push(`${where}: a not-run cell carries evidence`);
      } else {
        const e = cell.evidence;
        if (!e || !e.by.trim() || !e.with.trim() || !e.notes.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) {
          problems.push(`${where}: ${cell.status} without complete evidence (by, date, with, notes)`);
        }
      }
    }
  }
  return problems;
}
