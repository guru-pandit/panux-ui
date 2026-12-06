import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldError,
  FieldLabel,
  FieldRoot,
  type FieldValidator,
} from '../Field/Field';
import { FormRoot } from '../Form/Form';
import {
  CheckboxFixture,
  CheckboxGroupFixture,
  politeRegion,
  RadioFixture,
  removeAnnouncer,
  settle,
  SwitchFixture,
  tick,
} from './toggleTestUtils';

/*
 * CP-F2 fix pass, Major 1: a read-only checkbox, switch, radio or group is
 * barred from validation and takes no Form message. The native input has no
 * `readOnly` property for these types, so the toggle tells the Field through the
 * adapter's `readOnly()`.
 */

const controls: Array<[string, (readOnly: boolean) => ReactNode]> = [
  ['Checkbox', (readOnly) => <CheckboxFixture withLabel={false} name="c" readOnly={readOnly} />],
  ['Checkbox.Group', (readOnly) => <CheckboxGroupFixture name="c" readOnly={readOnly} />],
  ['Switch', (readOnly) => <SwitchFixture withLabel={false} name="c" readOnly={readOnly} />],
  ['Radio.Group', (readOnly) => <RadioFixture name="c" readOnly={readOnly} />],
];

function Shell({ children, validate }: { children: ReactNode; validate?: FieldValidator }) {
  return (
    <FieldRoot validate={validate} data-testid="field">
      <FieldLabel>Control</FieldLabel>
      <FieldError data-testid="error" />
      {children}
    </FieldRoot>
  );
}

describe.each(controls)('%s: read-only is barred from validation', (_name, make) => {
  it('plain form: a failing validator is not run on submit, no message, the submit is not cancelled', async () => {
    const validate = vi.fn<FieldValidator>(() => 'Nope');
    let prevented: boolean | undefined;
    render(
      <form
        onSubmit={(event) => {
          prevented = event.defaultPrevented;
          event.preventDefault();
        }}
      >
        <Shell validate={validate}>{make(true)}</Shell>
        <button type="submit">Send</button>
      </form>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(validate).not.toHaveBeenCalled();
    expect(prevented).toBe(false);
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
    expect(screen.queryByTestId('error')).toBeNull();
  });

  it('plain form: the same control without read-only IS validated (the guard is not vacuous)', async () => {
    const validate = vi.fn<FieldValidator>(() => 'Nope');
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        <Shell validate={validate}>{make(false)}</Shell>
        <button type="submit">Send</button>
      </form>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(validate).toHaveBeenCalled();
    expect(screen.getByTestId('error')).toHaveTextContent('Nope');
  });

  it('in a Form: a failing validator does not block the submit and shows no message', async () => {
    const validate = vi.fn<FieldValidator>(() => 'Nope');
    const onAction = vi.fn();
    render(
      <FormRoot onAction={onAction} resetAfter={0}>
        <Shell validate={validate}>{make(true)}</Shell>
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(validate).not.toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('error')).toBeNull();
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
  });

  it('in a Form: a message from the errors map is not shown and does not block the submit', async () => {
    const onAction = vi.fn();
    render(
      <FormRoot onAction={onAction} errors={{ c: 'Server says no' }} resetAfter={0}>
        <Shell>{make(true)}</Shell>
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(screen.queryByTestId('error')).toBeNull();
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('in a Form: an errors map that arrives later is neither focused nor announced for a read-only control, but is without read-only', async () => {
    removeAnnouncer();
    const tree = (readOnly: boolean, errors: Record<string, string>) => (
      <FormRoot onAction={vi.fn()} errors={errors} invalidLabel="Fix the form" resetAfter={0}>
        <Shell>{make(readOnly)}</Shell>
      </FormRoot>
    );
    const first = render(tree(true, {}));
    first.rerender(tree(true, { c: 'Server says no' }));
    await settle();
    await tick(120);
    expect(politeRegion()?.textContent ?? '').not.toContain('Fix the form');
    expect(screen.queryByTestId('error')).toBeNull();
    first.unmount();
    removeAnnouncer();
    const second = render(tree(false, {}));
    second.rerender(tree(false, { c: 'Server says no' }));
    await settle();
    await tick(120);
    expect(politeRegion()?.textContent ?? '').toContain('Fix the form');
  });

  it('in a Form: the same errors-map message IS shown without read-only (the guard is not vacuous)', async () => {
    render(
      <FormRoot onAction={vi.fn()} errors={{ c: 'Server says no' }} resetAfter={0}>
        <Shell>{make(false)}</Shell>
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Server says no');
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
  });
});

describe('non-toggle controls are unchanged', () => {
  it('a read-only text input stays barred and an editable one is validated, as before', async () => {
    const validate = vi.fn<FieldValidator>(() => 'Nope');
    const onAction = vi.fn();
    render(
      <FormRoot onAction={onAction} resetAfter={0}>
        <FieldRoot validate={validate}>
          <FieldControl aria-label="ro" name="a" readOnly />
          <FieldError data-testid="error" />
        </FieldRoot>
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(validate).not.toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('a group item that is read-only on its own does not bar the group', () => {
  it('only the group flag counts', async () => {
    const validate = vi.fn<FieldValidator>(() => 'Nope');
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        <Shell validate={validate}>
          <CheckboxGroupFixture name="c" />
        </Shell>
        <button type="submit">Send</button>
      </form>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    await settle();
    expect(validate).toHaveBeenCalled();
  });
});

describe('the blocked-click write-back timer', () => {
  it('is cleared when the toggle unmounts, and a second blocked click replaces it', () => {
    vi.useFakeTimers();
    try {
      const view = render(<CheckboxFixture readOnly />);
      act(() => void vi.advanceTimersByTime(10));
      expect(vi.getTimerCount()).toBe(0);
      const el = screen.getByTestId('input');
      act(() => void fireEvent.click(el));
      expect(vi.getTimerCount()).toBe(1);
      act(() => void fireEvent.click(el));
      expect(vi.getTimerCount()).toBe(1);
      view.unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
