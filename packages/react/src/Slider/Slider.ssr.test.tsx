import { FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Slider } from './Slider';
import { sliderRecipe } from './Slider.css';

describe('Slider server render', () => {
  const ui = (props: React.ComponentProps<typeof Slider.Root> = {}) => (
    <Slider.Root defaultValue={[25]} {...props}>
      <Slider.Track>
        <Slider.Range />
      </Slider.Track>
      <Slider.Thumb aria-label="Volume" />
    </Slider.Root>
  );

  it('renders on the server with its class and no hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(ui());
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain(sliderRecipe());
    expect(markup).toContain('type="range"');
  });

  it('puts every position fraction in the server HTML, so the first paint is right', () => {
    const markup = renderToString(ui());
    expect(markup).toContain('--panux-slider-position-0:0.25');
    expect(markup).toContain('--panux-slider-position:0.25');
    expect(markup).toContain('--panux-slider-position-start:0');
    expect(markup).toContain('--panux-slider-position-end:0.25');
  });

  it('puts both fractions of a range and the vertical orientation in the server HTML', () => {
    const markup = renderToString(
      <Slider.Root defaultValue={[10, 60]} orientation="vertical" aria-label="Range">
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb aria-label="Low" />
        <Slider.Thumb aria-label="High" />
      </Slider.Root>,
    );
    expect(markup).toContain('--panux-slider-position-1:0.6');
    expect(markup).toContain('role="group"');
    expect(markup).toContain('data-orientation="vertical"');
  });

  it('puts the Field label for in the server HTML, matching the thumb input id', () => {
    const markup = renderToString(
      <FieldRoot>
        <FieldLabel>Volume</FieldLabel>
        <Slider.Root defaultValue={[5]}>
          <Slider.Track />
          <Slider.Thumb />
        </Slider.Root>
      </FieldRoot>,
    );
    const id = /<label[^>]* for="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain(`id="${id}"`);
  });
});
