import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import {
  FieldControl,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  type FieldFormSeam,
  type FieldHandle,
} from './Field';

// warnOnce keeps one process-wide set, so the key is asserted in this file only:
// the negative case (a Field.Error part exists) lives in Field.external.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const warned = () =>
  warn.mock.calls.map((call) => String(call[0])).filter((m) => m.includes('no Field.Error'));

function seamFor(handles: FieldHandle[]): FieldFormSeam {
  return {
    announcementsSuppressed: false,
    formElement: () => null,
    notify() {},
    register(handle) {
      handles.push(handle);
      return () => {};
    },
  };
}

describe('Field:external-no-error-part', () => {
  it('a barred control gets no warning: the message is ignored before it', () => {
    // First on purpose: the key is process-wide, so this only means something before the positive case warns.
    const handles: FieldHandle[] = [];
    render(
      <FieldFormContext.Provider value={seamFor(handles)}>
        <FieldRoot disabled>
          <FieldLabel>Email</FieldLabel>
          <FieldControl name="email" />
        </FieldRoot>
      </FieldFormContext.Provider>,
    );
    act(() => handles[0]!.setExternalMessage('Taken'));
    expect(warned()).toHaveLength(0);
  });

  it('clearing a message never warns', () => {
    const handles: FieldHandle[] = [];
    render(
      <FieldFormContext.Provider value={seamFor(handles)}>
        <FieldRoot>
          <FieldLabel>Email</FieldLabel>
          <FieldError />
          <FieldControl name="email" />
        </FieldRoot>
      </FieldFormContext.Provider>,
    );
    act(() => handles[0]!.setExternalMessage(undefined));
    expect(warned()).toHaveLength(0);
  });
  it('a message for a field without a Field.Error warns once, naming the fix, and still shows nothing to read', () => {
    const handles: FieldHandle[] = [];
    render(
      <FieldFormContext.Provider value={seamFor(handles)}>
        <FieldRoot data-testid="root">
          <FieldLabel>Email</FieldLabel>
          <FieldControl name="email" />
        </FieldRoot>
      </FieldFormContext.Provider>,
    );
    act(() => handles[0]!.setExternalMessage('Taken'));
    expect(warned()).toHaveLength(1);
    expect(warned()[0]).toContain('Add a Field.Error');
    // The field is invalid all the same: the Form focuses it and announces.
    expect(handles[0]!.invalid).toBe(true);
    act(() => handles[0]!.setExternalMessage('Taken again'));
    expect(warned()).toHaveLength(1);
  });
});
