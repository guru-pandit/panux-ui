import { manualQa, type ManualQa } from '../../lib/manualQa';
import { DocsTable } from './mdxElements';

const STATUS_TEXT = { 'not-run': 'Not yet run', passed: 'Passed', failed: 'Failed' } as const;

/**
 * The manual accessibility matrix: one row per interactive component, one column per
 * check no automated run can do. A cell says "Not yet run" until `lib/manual-qa.json`
 * records a result with evidence, so the page cannot imply a screen-reader pass that
 * nobody made. `data` is a test seam.
 */
export function ManualQaMatrix({ data = manualQa }: { data?: ManualQa }) {
  return (
    <DocsTable label="Manual accessibility checks">
      <thead>
        <tr>
          <th>Component</th>
          {data.checks.map((check) => (
            <th key={check.id}>
              {check.label} <span>({check.platform})</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.surfaces.map((surface) => (
          <tr key={surface.slug}>
            <th scope="row">{surface.label}</th>
            {data.checks.map((check) => {
              const cell = data.cells[surface.slug]?.[check.id];
              return <td key={check.id}>{STATUS_TEXT[cell?.status ?? 'not-run']}</td>;
            })}
          </tr>
        ))}
      </tbody>
    </DocsTable>
  );
}
