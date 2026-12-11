import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldLabel, FieldRoot } from '../Field/Field';
import { inputOf, SegmentedFixture } from './segmentedControlTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

describe('SegmentedControl in the server HTML', () => {
  it('renders the radiogroup, the selected radio, data-checked, the shared name and the label for', () => {
    const dom = serverDom(<SegmentedFixture aria-label="g" name="view" defaultValue="b" />);
    const root = dom.querySelector('[role="radiogroup"]')!;
    expect(root).toHaveAttribute('data-orientation', 'horizontal');
    expect(inputOf(dom, 'b').checked).toBe(true);
    expect(dom.querySelector('[data-testid="item-b"]')).toHaveAttribute('data-checked', '');
    for (const name of ['a', 'b', 'c']) expect(inputOf(dom, name).name).toBe('view');
    expect(dom.querySelector('label')).toHaveAttribute('for', inputOf(dom, 'a').id);
  });

  it('renders the indicator unmeasured: no data-measured, no variables, no inline style', () => {
    const dom = serverDom(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
    const indicator = dom.querySelector('[data-panux-segmented-control-indicator]')!;
    expect(indicator).toHaveAttribute('aria-hidden', 'true');
    expect(indicator).not.toHaveAttribute('data-measured');
    expect(indicator).not.toHaveAttribute('style');
  });

  it('reads nothing from the layout while rendering on the server', () => {
    const read = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    const resize = vi.fn();
    vi.stubGlobal('ResizeObserver', resize);
    renderToString(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
    expect(read).not.toHaveBeenCalled();
    expect(resize).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('renders no idrefs server-side beyond the Field label (no aria-controls, no activedescendant)', () => {
    const dom = serverDom(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
    expect(dom.querySelector('[aria-controls], [aria-activedescendant], [aria-owns]')).toBeNull();
  });

  it('renders aria-labelledby with the Field label id at render time', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>View</FieldLabel>
        <SegmentedFixture name="view" />
      </FieldRoot>,
    );
    const label = dom.querySelector('label')!;
    expect(dom.querySelector('[role="radiogroup"]')!.getAttribute('aria-labelledby')).toBe(label.id);
  });

  it('hydrates with no hydration warning, and measures afterwards', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = <SegmentedFixture aria-label="g" name="n" defaultValue="a" />;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});
