import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { DataList } from './DataList';

/**
 * jsdom has no layout engine, so axe-core's `color-contrast` rule does not run under
 * jest-axe: these assertions prove each state renders with no structural violation
 * (definition-list and dlitem structure). The label colour (`fg.muted` on the canvas)
 * is gated numerically at 4.5:1 in the token colour tests.
 */
const orientations = ['vertical', 'horizontal'] as const;
const variants = ['plain', 'divided'] as const;
const sizes = ['sm', 'md', 'lg'] as const;

const items = (
  <>
    <DataList.Item>
      <DataList.Label>Name</DataList.Label>
      <DataList.Value>Ada Lovelace</DataList.Value>
    </DataList.Item>
    <DataList.Item>
      <DataList.Label>Role</DataList.Label>
      <DataList.Value>Engineer</DataList.Value>
    </DataList.Item>
  </>
);

describe('DataList a11y', () => {
  it.each(
    orientations.flatMap((o) => variants.flatMap((v) => sizes.map((s) => [o, v, s] as const))),
  )('has zero axe violations with orientation="%s" variant="%s" size="%s"', async (o, v, s) => {
    const { container } = render(
      <DataList.Root orientation={o} variant={v} size={s}>
        {items}
      </DataList.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['sm', 'md'] as const)('has zero axe violations with stackBelow="%s"', async (s) => {
    const { container } = render(
      <DataList.Root orientation="horizontal" stackBelow={s}>
        {items}
      </DataList.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with several values per label and no Item wrapper', async () => {
    const { container } = render(
      <DataList.Root>
        <DataList.Label>Email</DataList.Label>
        <DataList.Value>a@x.test</DataList.Value>
        <DataList.Value>b@x.test</DataList.Value>
      </DataList.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with asChild parts and in a right-to-left context', async () => {
    const { container } = render(
      <div dir="rtl" lang="ar">
        <DataList.Root asChild>
          <dl>
            <DataList.Item asChild>
              <div>
                <DataList.Label asChild>
                  <dt>الاسم</dt>
                </DataList.Label>
                <DataList.Value asChild>
                  <dd>أدا</dd>
                </DataList.Value>
              </div>
            </DataList.Item>
          </dl>
        </DataList.Root>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('reports a violation for a dt outside a dl (sanity: the axe harness can fail)', async () => {
    const { container } = render(
      <div>
        <DataList.Label>Orphan</DataList.Label>
      </div>,
    );
    const results = await axe(container);
    expect(results.violations.map((violation) => violation.id)).toContain('dlitem');
  });
});
