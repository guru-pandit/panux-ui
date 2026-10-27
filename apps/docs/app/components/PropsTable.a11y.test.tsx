import { render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { PropsTable } from './PropsTable';

/**
 * Zero-axe gate and real-data check for PropsTable. Unlike PropsTable.test.tsx
 * (a mocked fixture), this reads the real generated props-tables.json that
 * `pnpm test` regenerates first, so a column swap or a generator change that
 * unquotes string defaults fails here too.
 */
describe('PropsTable (real generated data)', () => {
  it('has zero axe violations for a real component table', async () => {
    const { container } = render(<PropsTable component="Text" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('keeps the wide real Heading table inside a focusable, labelled scroll group', async () => {
    const { container } = render(<PropsTable component="Heading" />);
    const scroller = screen.getByRole('group', { name: 'Scrollable table' });
    expect(scroller).toHaveAttribute('tabindex', '0');
    expect(scroller).toContainElement(screen.getByRole('table'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in an RTL container', async () => {
    const { container } = render(
      <div dir="rtl">
        <PropsTable component="Text" />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in the missing-component alert state', async () => {
    const { container } = render(<PropsTable component="DoesNotExist" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts Text's quoted `as` default in the column before its Type", () => {
    render(<PropsTable component="Text" />);
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    const defaultIndex = headers.indexOf('Default');
    expect(defaultIndex).toBeGreaterThan(-1);
    expect(defaultIndex).toBeLessThan(headers.indexOf('Type'));

    const row = screen.getByRole('row', { name: /^as\?/ });
    const cells = within(row).getAllByRole('cell');
    expect(cells[defaultIndex]).toHaveTextContent("'span'");
    expect(cells[headers.indexOf('Type')]).not.toHaveTextContent("'span'");
  });
});
