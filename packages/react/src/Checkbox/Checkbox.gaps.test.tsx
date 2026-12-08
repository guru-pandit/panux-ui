import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';

// Gap tests from the F2 Test Engineer review: paths the F2 suites left to the core package
// or covered only on one arm (keys the keyboard table does not list, the dev warning for a
// controlled/uncontrolled switch, a link inside the label, and the group arrays and form).

function Box({
  label = 'Accept',
  ...props
}: Partial<Parameters<typeof Checkbox.Root>[0]> & { label?: string }) {
  return (
    <Checkbox.Root {...props}>
      <Checkbox.Input />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label>{label}</Checkbox.Label>
    </Checkbox.Root>
  );
}

function Item({ value }: { value: string }) {
  return (
    <Checkbox.Root value={value}>
      <Checkbox.Input />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label>{value}</Checkbox.Label>
    </Checkbox.Root>
  );
}

afterEach(() => vi.restoreAllMocks());

describe('Checkbox keyboard table, gaps', () => {
  it('Space takes an indeterminate checkbox to checked, then to unchecked, reporting booleans only', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Box defaultChecked="indeterminate" onCheckedChange={onCheckedChange} />);
    const input = screen.getByRole('checkbox', { name: 'Accept' }) as HTMLInputElement;
    expect(input.indeterminate).toBe(true);
    await user.tab();
    await user.keyboard(' ');
    expect(input.checked).toBe(true);
    expect(input.indeterminate).toBe(false);
    await user.keyboard(' ');
    expect(input.checked).toBe(false);
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it('Enter does not toggle it: the keyboard table lists Tab, Shift+Tab and Space only', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Box onCheckedChange={onCheckedChange} />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('Shift+Tab moves focus back to the previous focusable element and does not toggle it', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <>
        <button>before</button>
        <Box onCheckedChange={onCheckedChange} />
      </>,
    );
    await user.tab();
    await user.tab();
    expect(screen.getByRole('checkbox')).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByText('before')).toHaveFocus();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});

describe('Checkbox controlled and uncontrolled, gaps', () => {
  it('a controlled checkbox given an indeterminate prop stays indeterminate through Space until the parent moves it', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { rerender } = render(<Box checked="indeterminate" onCheckedChange={onCheckedChange} />);
    const input = screen.getByRole('checkbox') as HTMLInputElement;
    await user.tab();
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(input.indeterminate).toBe(true);
    expect(input.closest('span')).toHaveAttribute('data-indeterminate', '');
    rerender(<Box checked onCheckedChange={onCheckedChange} />);
    expect(input.checked).toBe(true);
    expect(input.indeterminate).toBe(false);
  });

  it('switching from controlled to uncontrolled warns in development and does not throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(<Box checked onCheckedChange={() => {}} />);
    rerender(<Box checked={undefined} onCheckedChange={() => {}} />);
    expect(warn.mock.calls.flat().join(' ')).toMatch(/controlled/i);
  });
});

describe('Checkbox.Label with a link', () => {
  it('a click on a link inside the label follows the link and does not toggle the box', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <Checkbox.Root onCheckedChange={onCheckedChange}>
        <Checkbox.Input />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label>
          I accept the{' '}
          <a href="#terms" onClick={(event) => event.preventDefault()}>
            terms
          </a>
        </Checkbox.Label>
      </Checkbox.Root>,
    );
    await user.click(screen.getByRole('link', { name: 'terms' }));
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(onCheckedChange).not.toHaveBeenCalled();
    await user.click(screen.getByText(/I accept the/));
    expect(screen.getByRole('checkbox')).toBeChecked();
  });
});

describe('Checkbox.Group arrays and form, gaps', () => {
  const Group = (props: Partial<Parameters<typeof Checkbox.Group>[0]>) => (
    <Checkbox.Group aria-label="Interests" name="interest" {...props}>
      {['a', 'b', 'c'].map((value) => (
        <Item key={value} value={value} />
      ))}
    </Checkbox.Group>
  );

  it('reports the array in click order, and unchecking removes only that value (nothing is deduplicated away)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Group onValueChange={onValueChange} />);
    await user.click(screen.getByRole('checkbox', { name: 'c' }));
    await user.click(screen.getByRole('checkbox', { name: 'a' }));
    await user.click(screen.getByRole('checkbox', { name: 'c' }));
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['c'], ['c', 'a'], ['a']]);
  });

  it('has no minimum and no maximum: a max or min prop limits nothing, and every box can be cleared', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const limits = { max: 1, min: 1 } as object;
    render(<Group {...limits} defaultValue={['a']} onValueChange={onValueChange} />);
    await user.click(screen.getByRole('checkbox', { name: 'b' }));
    await user.click(screen.getByRole('checkbox', { name: 'c' }));
    expect(
      screen.getAllByRole('checkbox').filter((box) => (box as HTMLInputElement).checked),
    ).toHaveLength(3);
    for (const name of ['a', 'b', 'c']) await user.click(screen.getByRole('checkbox', { name }));
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(screen.getAllByRole('checkbox').some((box) => (box as HTMLInputElement).checked)).toBe(
      false,
    );
  });

  it('a controlled group never mutates itself: a consumer that ignores the change keeps the array', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Group value={['a']} onValueChange={onValueChange} />);
    await user.click(screen.getByRole('checkbox', { name: 'b' }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['a', 'b']);
    expect(screen.getByRole('checkbox', { name: 'b' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'a' })).toBeChecked();
  });

  it('a controlled group follows a state held by its parent', async () => {
    const user = userEvent.setup();
    function Parent() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <>
          <Group value={value} onValueChange={setValue} />
          <output>{value.join(',')}</output>
        </>
      );
    }
    render(<Parent />);
    await user.click(screen.getByRole('checkbox', { name: 'b' }));
    await user.click(screen.getByRole('checkbox', { name: 'a' }));
    expect(screen.getByRole('status')).toHaveTextContent('b,a');
  });

  it('submits one entry per checked value in DOM order, leaves out a disabled item, and a reset returns to the default', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form aria-label="f">
        <Checkbox.Group
          aria-label="Interests"
          name="interest"
          defaultValue={['c']}
          onValueChange={onValueChange}
        >
          <Item value="a" />
          <Checkbox.Root value="b" disabled defaultChecked>
            <Checkbox.Input />
            <Checkbox.Label>b</Checkbox.Label>
          </Checkbox.Root>
          <Item value="c" />
        </Checkbox.Group>
        <button type="reset">Reset</button>
      </form>,
    );
    const form = screen.getByRole('form') as HTMLFormElement;
    await user.click(screen.getByRole('checkbox', { name: 'a' }));
    expect(new FormData(form).getAll('interest')).toEqual(['a', 'c']);
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(new FormData(form).getAll('interest')).toEqual(['c']);
    expect(screen.getByRole('checkbox', { name: 'a' })).not.toBeChecked();
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('a read-only group blocks a click and Space on every item and reports nothing', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Group readOnly defaultValue={['a']} onValueChange={onValueChange} />);
    await user.click(screen.getByText('b'));
    await user.tab();
    await user.keyboard(' ');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: 'a' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'b' })).not.toBeChecked();
  });

  it('a controlled group follows a rerender with a new array', () => {
    const { rerender } = render(<Group value={['a']} />);
    rerender(<Group value={['b', 'c']} />);
    expect(screen.getByRole('checkbox', { name: 'a' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'c' })).toBeChecked();
  });
});
