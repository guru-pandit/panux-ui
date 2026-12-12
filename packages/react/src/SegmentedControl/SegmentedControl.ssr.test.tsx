import { FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl } from './SegmentedControl';
import { segmentedControlItem, segmentedControlRecipe } from './SegmentedControl.css';

describe('SegmentedControl server render', () => {
  const ui = (props: React.ComponentProps<typeof SegmentedControl.Root> = {}) => (
    <SegmentedControl.Root name="view" defaultValue="grid" aria-label="View" {...props}>
      <SegmentedControl.Item value="list">List</SegmentedControl.Item>
      <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
    </SegmentedControl.Root>
  );

  it('renders on the server with its classes and no hooks, window, document or layout-effect warning', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(ui());
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain(segmentedControlRecipe());
    expect(markup).toContain(segmentedControlItem);
    expect(markup).toContain('role="radiogroup"');
    expect(markup).toContain('type="radio"');
  });

  it('puts the checked segment, the orientation and the group states in the server HTML, so the static fill is right at first paint', () => {
    const markup = renderToString(ui({ orientation: 'vertical', invalid: true, required: true }));
    expect(markup).toContain('data-orientation="vertical"');
    expect(markup).toContain('data-invalid=""');
    expect(markup).toContain('data-required=""');
    expect(markup).toMatch(/data-checked=""[^>]*>[^]*Grid/);
    expect(markup).toContain('checked=""');
  });

  it('renders the indicator unmeasured: no data-measured and no indicator variable in the server HTML', () => {
    const markup = renderToString(ui());
    expect(markup).toContain('data-panux-segmented-control-indicator=""');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).not.toContain('data-measured');
    expect(markup).not.toContain('--panux-segmented-control-indicator');
  });

  it('writes the look axes as recipe classes, never as inline style or data attributes', () => {
    const markup = renderToString(ui({ variant: 'outline', size: 'lg', colorScheme: 'danger', radius: 'full' }));
    expect(markup).toContain(segmentedControlRecipe({ variant: 'outline', size: 'lg', colorScheme: 'danger', radius: 'full' }));
    expect(markup).not.toContain('style=');
  });

  it('puts the Field label wiring (aria-labelledby, no for) in the server HTML', () => {
    const markup = renderToString(
      <FieldRoot>
        <FieldLabel>View</FieldLabel>
        <SegmentedControl.Root name="v">
          <SegmentedControl.Item value="a">A</SegmentedControl.Item>
        </SegmentedControl.Root>
      </FieldRoot>,
    );
    expect(markup).toContain('role="radiogroup"');
    expect(markup).toContain('aria-labelledby=');
  });
});
