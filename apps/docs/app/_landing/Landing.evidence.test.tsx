import { ThemeProvider } from '@panux-ui/react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre class="shiki" tabindex="0"><code>${code}</code></pre>`),
}));

// Facts as the spec gives them, except that Form is not among the components with a `pending` state.
vi.mock('./facts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./facts')>();
  return {
    ...actual,
    loadFacts: (root?: string) => {
      const facts = actual.loadFacts(root);
      return {
        ...facts,
        lifecycle: {
          ...facts.lifecycle,
          components: facts.lifecycle.components.filter((component) => component.slug !== 'form'),
        },
      };
    },
  };
});

import HomePage from '../page';

describe('landing pillar 01 evidence', () => {
  it('makes no claim about a Form validating before onAction when Form is not among the lifecycle components', async () => {
    const page = await HomePage();
    render(<ThemeProvider theme="light">{page}</ThemeProvider>);
    expect(screen.getByText(/onAction sets data-state to idle, pending, success or error/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/A Form runs its fields' validation before onAction/);
  });
});
