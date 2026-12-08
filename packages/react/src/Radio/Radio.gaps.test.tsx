import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Radio } from './Radio';

// Gap tests from the F2 Test Engineer review: the roving keys the table lists and the keys it
// does not, a controlled group that ignores a change, the dev warning for a controlled/
// uncontrolled switch, a link in the label, and the group inside a form.

function Item({ value, disabled }: { value: string; disabled?: boolean }) {
  return (
    <Radio.Item value={value} disabled={disabled}>
      <Radio.Input />
      <Radio.Control>
        <Radio.Indicator />
      </Radio.Control>
      <Radio.Label>{value}</Radio.Label>
    </Radio.Item>
  );
}

function Group(props: Partial<Parameters<typeof Radio.Group>[0]>) {
  return (
    <Radio.Group aria-label="Plan" name="plan" {...props}>
      {['a', 'b', 'c'].map((value) => (
        <Item key={value} value={value} />
      ))}
    </Radio.Group>
  );
}

afterEach(() => vi.restoreAllMocks());

describe('Radio keyboard table, gaps', () => {
  it('Tab with nothing selected lands on the first radio, and Shift+Tab back returns to the selected one', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Group />
        <button>after</button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('radio', { name: 'a' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    await user.tab();
    expect(screen.getByText('after')).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
  });

  it('the arrow keys skip a disabled item', async () => {
    const user = userEvent.setup();
    render(
      <Radio.Group aria-label="Plan" name="plan" defaultValue="a">
        <Item value="a" />
        <Item value="b" disabled />
        <Item value="c" />
      </Radio.Group>,
    );
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'c' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'c' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'b' })).not.toBeChecked();
  });

  it('Enter selects nothing: the keyboard table lists Tab, the arrows and Space (Home and End are a jsdom gap, see manual QA)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Group defaultValue="b" onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('radio', { name: 'b' })).toBeChecked();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Radio controlled and uncontrolled, gaps', () => {
  it('a controlled group reports an arrow move but keeps the displayed value until the parent follows', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Group value="a" onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(screen.getByRole('radio', { name: 'a' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'b' })).not.toBeChecked();
    rerender(<Group value="b" onValueChange={onValueChange} />);
    expect(screen.getByRole('radio', { name: 'b' })).toBeChecked();
  });

  it('switching from controlled to uncontrolled warns in development and does not throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(<Group value="a" onValueChange={() => {}} />);
    rerender(<Group value={undefined} onValueChange={() => {}} />);
    expect(warn.mock.calls.flat().join(' ')).toMatch(/controlled/i);
  });
});

describe('Radio.Label with a link', () => {
  it('a click on a link inside the label does not select the radio, a click on the text does', async () => {
    const user = userEvent.setup();
    render(
      <Radio.Group aria-label="Plan" name="plan">
        <Radio.Item value="a">
          <Radio.Input />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>
            Pro, see the{' '}
            <a href="#pricing" onClick={(event) => event.preventDefault()}>
              pricing
            </a>
          </Radio.Label>
        </Radio.Item>
      </Radio.Group>,
    );
    await user.click(screen.getByRole('link', { name: 'pricing' }));
    expect(screen.getByRole('radio')).not.toBeChecked();
    await user.click(screen.getByText(/Pro, see/));
    expect(screen.getByRole('radio')).toBeChecked();
  });
});

describe('Radio.Group in a form, gaps', () => {
  it('submits the value reached by the arrow keys, and a reset returns to the default without a callback', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form aria-label="f">
        <Group defaultValue="a" onValueChange={onValueChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    const form = screen.getByRole('form') as HTMLFormElement;
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(new FormData(form).get('plan')).toBe('c');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(new FormData(form).get('plan')).toBe('a');
    expect(screen.getByRole('radio', { name: 'a' })).toBeChecked();
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it('a required group with nothing selected is invalid, and valid once a radio is chosen', async () => {
    const user = userEvent.setup();
    render(
      <form aria-label="f">
        <Radio.Group aria-label="Plan" name="plan" required>
          {['a', 'b'].map((value) => (
            <Item key={value} value={value} />
          ))}
        </Radio.Group>
      </form>,
    );
    const form = screen.getByRole('form') as HTMLFormElement;
    expect(form.checkValidity()).toBe(false);
    await user.click(screen.getByText('b'));
    expect(form.checkValidity()).toBe(true);
  });

  it('a disabled selected radio stays selected but is not submitted', () => {
    render(
      <form aria-label="f">
        <Radio.Group aria-label="Plan" name="plan" defaultValue="a">
          <Item value="a" disabled />
          <Item value="b" />
        </Radio.Group>
      </form>,
    );
    const form = screen.getByRole('form') as HTMLFormElement;
    expect(screen.getByRole('radio', { name: 'a' })).toBeChecked();
    expect(new FormData(form).has('plan')).toBe(false);
  });
});
