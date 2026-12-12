import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, 'ComponentsIndex.module.css'), 'utf8');
const page = readFileSync(join(__dirname, '../docs/[[...slug]]/page.tsx'), 'utf8');

describe('/docs/components index layout', () => {
  it('steps the grid 1 -> 2 (34rem) -> 3 (44rem) -> 4 (68rem) columns by container width', () => {
    for (const [rem, cols] of [[34, 2], [44, 3], [68, 4]] as const) {
      const re = new RegExp(`@container \\(min-width: ${rem}rem\\)\\s*\\{\\s*\\.grid\\s*\\{\\s*grid-template-columns: repeat\\(${cols}, minmax\\(0, 1fr\\)\\);`);
      expect(css, `${rem}rem`).toMatch(re);
    }
  });

  it('renders the components index with DocsPage `full` (no empty TOC rail) and keeps the main-landmark wiring', () => {
    expect(page).toContain("page.url === '/docs/components'");
    expect(page).toContain('full={isComponentsIndex}');
    expect(page).toContain('role="main"');
    expect(page).toContain("aria-labelledby': 'toc-title'");
    expect(page).toContain('tableOfContentPopover={{ component: <DocsTocPopover /> }}');
  });
});
