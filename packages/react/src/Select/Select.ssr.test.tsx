import { FieldDescription, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Select } from './Select';
import { selectIcon, selectTriggerRecipe, selectValue } from './Select.css';

const ui = (props: React.ComponentProps<typeof Select.Root> = {}, value?: string) => (
  <Select.Root name="fruit" defaultValue="banana" {...props}>
    <Select.Trigger aria-label="Fruit" data-testid="trigger">
      <Select.Value placeholder="Pick a fruit">{value}</Select.Value>
      <Select.Icon />
    </Select.Trigger>
    <Select.Content>
      <Select.Viewport>
        <Select.Item value="apple">
          <Select.ItemText>Apple</Select.ItemText>
          <Select.ItemIndicator />
        </Select.Item>
        <Select.Item value="banana">
          <Select.ItemText>Banana</Select.ItemText>
          <Select.ItemIndicator />
        </Select.Item>
      </Select.Viewport>
    </Select.Content>
  </Select.Root>
);

describe('Select server render', () => {
  it('renders on the server with its classes and no hooks, window, document or layout-effect warning', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(ui());
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain(selectTriggerRecipe());
    expect(markup).toContain(selectValue);
    expect(markup).toContain(selectIcon);
    expect(markup).toContain('role="combobox"');
  });

  it('renders the closed trigger: collapsed, with the open and placeholder state and the look hook, and the chevron glyph', () => {
    const markup = renderToString(ui({ defaultValue: '' }));
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain('aria-haspopup="listbox"');
    expect(markup).toContain('data-state="closed"');
    expect(markup).toContain('data-placeholder=""');
    expect(markup).toContain('data-panux-control="select outline md accent radius-md"');
    expect(markup).toContain('data-panux-toggle-glyph="chevron"');
    expect(markup).toContain('Pick a fruit');
  });

  it('renders the hidden native select with the current value, so a form has it from first paint', () => {
    const markup = renderToString(ui());
    expect(markup).toContain('data-panux-select-native=""');
    expect(markup).toContain('name="fruit"');
    expect(markup).toMatch(/<option value="banana"[^>]*>banana<\/option>/);
    expect(markup).toMatch(/<select[^>]*aria-hidden="true"/);
  });

  it('renders no list and no option: the content mounts after hydration, even when open by default', () => {
    const markup = renderToString(ui({ defaultOpen: true }));
    expect(markup).not.toContain('role="listbox"');
    expect(markup).not.toContain('role="option"');
    expect(markup).not.toContain('data-panux-select-trigger');
  });

  it('writes no ARIA id reference in the server HTML', () => {
    for (const element of [
      ui(),
      ui({ defaultOpen: true }),
      <FieldRoot key="f">
        <FieldLabel>Fruit</FieldLabel>
        <FieldDescription>Pick one</FieldDescription>
        {ui()}
      </FieldRoot>,
    ]) {
      expect(renderToString(element)).not.toMatch(/aria-controls|aria-activedescendant|aria-owns|aria-labelledby/);
    }
  });

  it('shows the Select.Value children on the server (the SSR-correct path) and nothing for the value without them', () => {
    expect(renderToString(ui({}, 'Banana'))).toContain('Banana</span>');
    const without = renderToString(ui());
    expect(without).not.toMatch(/<span[^>]*>Banana<\/span>/);
  });

  it('writes the look axes as recipe classes, never as inline style', () => {
    const markup = renderToString(
      <Select.Root>
        <Select.Trigger aria-label="x" variant="subtle" size="lg" colorScheme="danger" radius="full" />
      </Select.Root>,
    );
    expect(markup).toContain(selectTriggerRecipe({ variant: 'subtle', size: 'lg', colorScheme: 'danger', radius: 'full' }));
    expect(markup).toContain('data-panux-control="select subtle lg danger radius-full"');
    expect(markup).not.toMatch(/<button[^>]*style=/);
  });
});
