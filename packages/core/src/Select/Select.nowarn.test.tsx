import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { tick } from '../Checkbox/toggleTestUtils';
import {
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectRoot,
  SelectTrigger,
  SelectViewport,
} from './Select';
import { SelectFixture, trigger } from './selectTestUtils';

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Select: no warning for correct use', () => {
  it('a full select, uncontrolled, controlled and open, stays silent', async () => {
    render(
      <>
        <SelectFixture name="a" />
        <SelectFixture name="b" defaultValue="banana" />
        <SelectFixture name="c" value="date" onValueChange={() => {}} />
        <SelectFixture name="d" defaultOpen contentProps={{ maxHeight: 320 }} />
      </>,
    );
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });

  it('valid maxHeight strings, an asChild button trigger, textValue without text and groups stay silent', async () => {
    render(
      <>
        <SelectFixture contentProps={{ maxHeight: '20rem' }} />
        <SelectFixture contentProps={{ maxHeight: 'calc(100vh - 2rem)' }} />
        <SelectRoot>
          <SelectTrigger asChild>
            <button aria-label="x" />
          </SelectTrigger>
          <SelectContent>
            <SelectViewport>
              <SelectGroup>
                <SelectLabel>Group</SelectLabel>
                <SelectItem value="a" textValue="Alpha">
                  <svg aria-hidden="true" />
                </SelectItem>
              </SelectGroup>
            </SelectViewport>
          </SelectContent>
        </SelectRoot>
      </>,
    );
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });

  it('a value with no items yet (still loading) and an empty list stay silent', async () => {
    render(
      <>
        <SelectFixture value="later" onValueChange={() => {}} itemsNode={null} />
        <SelectFixture itemsNode={null} />
      </>,
    );
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });

  it('opening, choosing and closing stays silent', async () => {
    render(<SelectFixture name="f" />);
    fireEvent.click(trigger());
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'Enter' });
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });
});
