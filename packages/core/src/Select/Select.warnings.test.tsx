import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { tick } from '../Checkbox/toggleTestUtils';
import { SelectContent, SelectItem, SelectItemText, SelectRoot, SelectTrigger, SelectViewport } from './Select';
import { SelectFixture } from './selectTestUtils';

// warnOnce keeps one process-wide set, so each id is asserted once per file: the negative cases live in Select.nowarn.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const messages = () => warn.mock.calls.map((call) => String(call[0]));

describe('Select:item-empty-value', () => {
  it("warns once for an item with the value '', and leaves it out of the choices", async () => {
    render(
      <SelectFixture
        name="f"
        itemsNode={
          <>
            <SelectItem value="" data-testid="item-empty">
              <SelectItemText>None</SelectItemText>
            </SelectItem>
            <SelectItem value="a" data-testid="item-a">
              <SelectItemText>A</SelectItemText>
            </SelectItem>
          </>
        }
      />,
    );
    await tick(20);
    const found = messages().filter((message) => message.includes("has the value ''"));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('placeholder');
    expect(document.querySelector('select')!.options).toHaveLength(2); // the empty option and 'a'
    expect(document.querySelector('[data-testid="item-empty"]')).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('Select:duplicate-value', () => {
  it('warns once, naming the value, for two items with one value', async () => {
    render(
      <SelectFixture
        items={[
          { value: 'x', label: 'One' },
          { value: 'x', label: 'Two' },
        ]}
      />,
    );
    await tick(20);
    const found = messages().filter((message) => message.includes('two items with the value'));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('"x"');
  });
});

describe('Select:value-not-found', () => {
  it('warns once, naming the value, when the value matches no mounted item', async () => {
    render(<SelectFixture value="mango" onValueChange={() => {}} />);
    await tick(20);
    const found = messages().filter((message) => message.includes('matches no Select.Item'));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('"mango"');
  });
});

describe('Select:item-no-text', () => {
  it('warns once for an item with no text and no textValue', async () => {
    render(
      <SelectFixture
        itemsNode={
          <SelectItem value="a" data-testid="item-a">
            <svg aria-hidden="true" />
          </SelectItem>
        }
      />,
    );
    await tick(20);
    const found = messages().filter((message) => message.includes('Select.Item has no text'));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('textValue');
  });
});

describe('Select:trigger-asChild-not-button', () => {
  it('warns once when the asChild child is not a button', async () => {
    render(
      <SelectRoot>
        <SelectTrigger asChild>
          <div data-testid="trigger" />
        </SelectTrigger>
        <SelectContent>
          <SelectViewport>
            <SelectItem value="a">
              <SelectItemText>A</SelectItemText>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectRoot>,
    );
    await tick(20);
    const found = messages().filter((message) => message.includes('needs a <button> child'));
    expect(found).toHaveLength(1);
  });
});

describe('Select:max-height-invalid', () => {
  it('warns once, quoting the value, for an unusable maxHeight', async () => {
    render(<SelectFixture contentProps={{ maxHeight: 'tall' }} />);
    await tick(20);
    const found = messages().filter((message) => message.includes('is not a usable size'));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('"tall"');
  });
});
