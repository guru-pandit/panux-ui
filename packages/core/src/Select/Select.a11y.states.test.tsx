import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { configureAxe } from 'jest-axe';
import { settle } from '../Checkbox/toggleTestUtils';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { flush, SelectFixture, trigger, viewport } from './selectTestUtils';

// Same configuration as Select.a11y.test.tsx (color-contrast and the page-level region rule are not computable on a fixture).
async function axeViolations(container: Element, extra: Record<string, { enabled: boolean }> = {}): Promise<string[]> {
  const axe = configureAxe({ rules: { 'color-contrast': { enabled: false }, region: { enabled: false }, ...extra } });
  const results = await axe(container);
  return results.violations.map((violation) => `${violation.id} (${violation.nodes.length})`);
}

describe('Select: more documented states (axe)', () => {
  it('right-to-left, closed and open (the list copies the direction onto itself)', async () => {
    render(
      <div dir="rtl" style={{ direction: 'rtl' }}>
        <SelectFixture defaultValue="banana" />
      </div>,
    );
    await flush();
    expect(await axeViolations(document.body)).toEqual([]);
    trigger().click();
    await flush();
    expect(document.querySelector('[role="listbox"]')?.closest('[dir]')?.getAttribute('dir')).toBe('rtl');
    expect(await axeViolations(document.body)).toEqual([]);
  });

  it('open while required, invalid and described by a Field', async () => {
    render(
      <FieldRoot required invalid>
        <FieldLabel>Fruit</FieldLabel>
        <FieldDescription>Pick one</FieldDescription>
        <FieldError>Required</FieldError>
        <SelectFixture withName={false} name="fruit" defaultOpen />
      </FieldRoot>,
    );
    await settle();
    expect(await axeViolations(document.body)).toEqual([]);
  });

  it('open and disabled-by-Field is not reachable, and the closed disabled trigger is clean', async () => {
    render(
      <FieldRoot disabled>
        <FieldLabel>Fruit</FieldLabel>
        <SelectFixture withName={false} name="fruit" />
      </FieldRoot>,
    );
    await settle();
    expect(trigger()).toBeDisabled();
    expect(await axeViolations(document.body)).toEqual([]);
  });

  it('keeps the closed list out of the accessibility tree (hidden and inert)', async () => {
    render(<SelectFixture />);
    await flush();
    expect(viewport().closest('[hidden]')).not.toBeNull();
    expect(viewport().closest('[inert]')).not.toBeNull();
  });
});

describe('Select: scrollable-region-focusable (known open risk; the verdict is an e2e one)', () => {
  // jsdom cannot decide this rule: it reports it "inapplicable" even for a plain scrolling
  // region with forced scroll geometry (checked while writing this), because it has no layout.
  // So no jsdom test can prove the listbox viewport passes. What can be pinned here is the
  // structure the rule inspects in a real browser: a scroll container passes only if it, or
  // something inside it, is keyboard focusable. Today neither the viewport nor an item is in
  // the tab order (focus stays on the trigger by design), so a real browser may report the
  // OPEN list's viewport once it overflows. If the product answer is `tabindex="-1"` or a
  // different pattern, this test is the one to update on purpose.
  it('open: the scrollable viewport and its items carry no tabindex (nothing is keyboard focusable inside)', async () => {
    render(<SelectFixture defaultOpen />);
    await flush();
    expect(viewport()).not.toHaveAttribute('tabindex');
    expect(viewport().querySelector('[tabindex]')).toBeNull();
    expect(viewport().querySelector('button, a[href], input, select, textarea')).toBeNull();
  });

  it('closed: the viewport sits inside a hidden, inert container, so the rule cannot apply while closed', async () => {
    render(<SelectFixture />);
    await flush();
    expect(viewport().closest('[hidden][inert]')).not.toBeNull();
  });
});
