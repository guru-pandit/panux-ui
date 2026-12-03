import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '../announce/announce';
import {
  FieldControl,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  type FieldFormSeam,
  type FieldRootProps,
} from './Field';
import { deferred, politeRegion, removeAnnouncer } from './fieldTestUtils';

// The real announcer still runs (so the live region can be read); the spy counts the calls.
vi.mock('../announce/announce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../announce/announce')>();
  return { ...actual, announce: vi.fn(actual.announce) };
});

const announceSpy = vi.mocked(announce);

beforeEach(() => {
  vi.useFakeTimers();
  removeAnnouncer();
  announceSpy.mockClear();
});
afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
});

function Harness({
  errorChildren,
  form,
  ...root
}: Omit<FieldRootProps, 'children'> & { errorChildren?: ReactNode; form?: boolean }) {
  const field = (
    <FieldRoot data-testid="root" {...root}>
      <FieldLabel>Email</FieldLabel>
      <FieldError>{errorChildren}</FieldError>
      <FieldControl />
    </FieldRoot>
  );
  return form ? <form data-testid="form">{field}</form> : field;
}

// userEvent awaits real timers, which fake timers would stall: drive the events directly.
const typeText = (value: string) => fireEvent.change(input(), { target: { value } });
const typeMore = (more: string) => typeText(input().value + more);
const blur = () => fireEvent.blur(input());
const input = () => screen.getByRole('textbox') as HTMLInputElement;

async function flush() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200);
  });
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Field announcements (%s)', (_name, wrap) => {
  it('announces the message politely, exactly once, when a blur moves the field to invalid', async () => {
    render(wrap(<Harness validate={() => 'Not valid'} />));
    blur();
    await flush();
    expect(announceSpy).toHaveBeenCalledTimes(1);
    expect(announceSpy).toHaveBeenCalledWith('Not valid', { politeness: 'polite' });
    expect(politeRegion()?.textContent).toBe('Not valid');
  });

  it('does not repeat the announcement for the same message', async () => {
    render(wrap(<Harness validate={() => 'Not valid'} />));
    blur();
    blur();
    typeMore('a');
    blur();
    await flush();
    expect(announceSpy).toHaveBeenCalledTimes(1);
  });

  it('announces again when the message changes', async () => {
    render(wrap(<Harness validate={(v) => (v.length < 2 ? 'Too short' : 'Not an email')} />));
    typeMore('a');
    blur();
    await flush();
    typeMore('b');
    await flush();
    expect(announceSpy.mock.calls.map((call) => call[0])).toEqual(['Too short', 'Not an email']);
  });

  it('announces again after the field was valid in between', async () => {
    render(wrap(<Harness validate={(v) => (v === 'ok' ? null : 'Bad')} />));
    typeMore('x');
    blur();
    typeText('');
    typeMore('ok');
    await flush();
    typeText('');
    typeMore('no');
    blur();
    await flush();
    expect(announceSpy.mock.calls.map((call) => call[0])).toEqual(['Bad', 'Bad']);
  });

  it('announces the Error children text when it has children', async () => {
    render(wrap(<Harness validate={() => 'validator text'} errorChildren="Children text" />));
    blur();
    await flush();
    expect(announceSpy).toHaveBeenCalledTimes(1);
    expect(announceSpy).toHaveBeenCalledWith('Children text', { politeness: 'polite' });
  });

  it('announces a change-triggered transition', async () => {
    render(wrap(<Harness validateOn="change" validate={() => 'Bad'} />));
    typeMore('a');
    await flush();
    expect(announceSpy).toHaveBeenCalledTimes(1);
  });

  it('never announces on mount, even for a field that mounts invalid with an Error', async () => {
    render(wrap(<Harness invalid errorChildren="Server says no" />));
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
    expect(document.querySelector('[data-panux-announcer]')).toBeNull();
  });

  it('never announces when the controlled invalid prop changes', async () => {
    const { rerender } = render(wrap(<Harness invalid={false} errorChildren="No" />));
    rerender(wrap(<Harness invalid errorChildren="No" />));
    await flush();
    rerender(wrap(<Harness invalid={false} errorChildren="No" />));
    rerender(wrap(<Harness invalid errorChildren="Other" />));
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it('never announces for a submit, and a later blur with the same message stays silent', async () => {
    render(wrap(<Harness form validate={() => 'Bad'} />));
    fireEvent.submit(screen.getByTestId('form'));
    await flush();
    expect(screen.getByText('Bad')).toBeInTheDocument();
    expect(announceSpy).not.toHaveBeenCalled();
    blur();
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it('never announces on the native invalid event', async () => {
    render(wrap(<Harness validateOn="submit" />));
    fireEvent(input(), new Event('invalid'));
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it('does not announce when a controlled field refuses to show the error', async () => {
    render(wrap(<Harness invalid={false} validate={() => 'Bad'} />));
    blur();
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it('stays silent while the Form seam suppresses announcements', async () => {
    const seam: FieldFormSeam = {
      register: () => () => {},
      notify: () => {},
      formElement: () => null,
      announcementsSuppressed: true,
    };
    render(
      wrap(
        <FieldFormContext.Provider value={seam}>
          <Harness validate={() => 'Bad'} />
        </FieldFormContext.Provider>,
      ),
    );
    blur();
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
    // The error itself is still shown.
    expect(screen.getByText('Bad')).toBeInTheDocument();
  });

  it('announces again once the seam stops suppressing, for a new message', async () => {
    const seam = (announcementsSuppressed: boolean): FieldFormSeam => ({
      register: () => () => {},
      notify: () => {},
      formElement: () => null,
      announcementsSuppressed,
    });
    const ui = (suppressed: boolean) =>
      wrap(
        <FieldFormContext.Provider value={seam(suppressed)}>
          <Harness validate={(v) => (v.length > 1 ? 'Long' : 'Short')} />
        </FieldFormContext.Provider>,
      );
    const { rerender } = render(ui(true));
    typeMore('a');
    blur();
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
    rerender(ui(false));
    typeMore('b');
    await flush();
    expect(announceSpy.mock.calls.map((call) => call[0])).toEqual(['Long']);
  });
});

describe('Field announcements: IME', () => {
  it('announces nothing mid-composition and once after compositionend', async () => {
    render(<Harness validateOn="change" validate={() => 'Bad'} />);
    fireEvent.compositionStart(input());
    fireEvent.change(input(), { target: { value: 'k' } });
    fireEvent.change(input(), { target: { value: 'ka' } });
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input());
    await flush();
    expect(announceSpy).toHaveBeenCalledTimes(1);
  });
});

describe('Field announcements: lifecycle edges', () => {
  it('announces nothing for a result that lands after the Field unmounted', async () => {
    const pending = deferred();
    const view = render(<Harness validate={() => pending.promise} />);
    blur();
    await flush();
    view.unmount();
    await act(async () => pending.resolve('Too late'));
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it('announces nothing for a result a form reset cancelled', async () => {
    const pending = deferred();
    render(<Harness form validate={() => pending.promise} />);
    blur();
    await flush();
    act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
    await act(async () => pending.resolve('Too late'));
    await flush();
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it('announces the newest run only when two runs overlap', async () => {
    const runs = [deferred(), deferred()];
    let call = 0;
    render(<Harness validate={() => runs[call++]!.promise} />);
    blur();
    blur();
    await act(async () => runs[1]!.resolve('Second'));
    await act(async () => runs[0]!.resolve('First'));
    await flush();
    expect(announceSpy.mock.calls.map((entry) => entry[0])).toEqual(['Second']);
  });

  it('two Fields announce independently, once each', async () => {
    render(
      <>
        <Harness validate={() => 'Bad one'} />
        <FieldRoot validate={() => 'Bad two'}>
          <FieldLabel>Other</FieldLabel>
          <FieldError />
          <FieldControl aria-label="other" />
        </FieldRoot>
      </>,
    );
    fireEvent.blur(screen.getAllByRole('textbox')[0]!);
    fireEvent.blur(screen.getAllByRole('textbox')[1]!);
    await flush();
    expect(announceSpy.mock.calls.map((entry) => entry[0]).sort()).toEqual(['Bad one', 'Bad two']);
  });
});
