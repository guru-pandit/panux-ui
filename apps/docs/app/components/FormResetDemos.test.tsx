import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputFormResetExample } from './InputDemos';
import { TextareaFormResetExample } from './TextareaDemos';

// `Example` renders its Code tab through Shiki; mock it as the other demo tests do.
vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

/**
 * The two reset demos are bare forms with no submit target. Without a handler, Enter in the single text
 * Input submits the form natively and navigates the docs page to a GET URL that carries the typed text.
 * A document-level listener sees the submit event after React's handler ran, so `defaultPrevented` there
 * is what the browser would act on.
 */
const submits: boolean[] = [];
const record = (event: Event) => submits.push(event.defaultPrevented);
document.addEventListener('submit', record);

afterEach(() => {
  submits.length = 0;
});

describe('reset demos never submit the page', () => {
  it('pressing Enter in the Input reset demo does not submit (the event is default-prevented)', async () => {
    const user = userEvent.setup();
    render(<InputFormResetExample />);
    const input = screen.getByLabelText('Display name');
    await user.click(input);
    await user.keyboard('{Enter}');
    expect(submits.length).toBeGreaterThan(0);
    expect(submits.every(Boolean)).toBe(true);
  });

  it('a submit of the Input reset demo form is default-prevented', () => {
    const { container } = render(<InputFormResetExample />);
    const form = container.querySelector('form');
    if (!form) throw new Error('no form');
    // fireEvent returns false when a handler called preventDefault.
    expect(fireEvent.submit(form)).toBe(false);
  });

  it('a submit of the Textarea reset demo form is default-prevented', () => {
    const { container } = render(<TextareaFormResetExample />);
    const form = container.querySelector('form');
    if (!form) throw new Error('no form');
    expect(fireEvent.submit(form)).toBe(false);
  });

  it('still resets the Input when Reset is pressed', async () => {
    const user = userEvent.setup();
    render(<InputFormResetExample />);
    const input = screen.getByLabelText('Display name') as HTMLInputElement;
    await user.clear(input);
    await user.type(input, 'Grace');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(input.value).toBe('Ada Lovelace');
  });
});
