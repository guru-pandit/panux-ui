import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { DocsTable, createDocsPre } from './mdxElements';

describe('mdxElements a11y', () => {
  const Pre = createDocsPre();

  it('has zero axe violations with several code blocks and a table on one page', async () => {
    const { container } = render(
      <main>
        <Pre>
          <code>first</code>
        </Pre>
        <Pre>
          <code>second</code>
        </Pre>
        <DocsTable>
          <thead>
            <tr>
              <th>Prop</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>size</td>
            </tr>
          </tbody>
        </DocsTable>
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('sanity: the harness can fail (two code regions sharing one name is landmark-unique, which the per-render counter prevents)', async () => {
    const { container } = render(
      <main>
        <div role="region" aria-label="Code block" tabIndex={0}>
          one
        </div>
        <div role="region" aria-label="Code block" tabIndex={0}>
          two
        </div>
      </main>,
    );
    expect((await axe(container)).violations.map((v) => v.id)).toContain('landmark-unique');
  });
});
