import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { axeViolations, settle } from '../Checkbox/toggleTestUtils';
import { pointer, SliderFixture, stubCapture, stubRect } from './sliderTestUtils';

describe('Slider: zero axe violations in every documented state', () => {
  it.each([
    ['default', <SliderFixture key="d" />],
    ['with a value', <SliderFixture key="v" defaultValue={[40]} />],
    ['with min, max and step', <SliderFixture key="m" defaultValue={[5]} min={-10} max={10} step={0.5} />],
    ['with a name (form submission)', <SliderFixture key="n" defaultValue={[40]} name="vol" />],
    ['a range', <SliderFixture key="r" defaultValue={[20, 70]} />],
    ['a range with a gap', <SliderFixture key="g" defaultValue={[20, 70]} minStepsBetweenThumbs={5} />],
    ['vertical', <SliderFixture key="vt" defaultValue={[40]} orientation="vertical" />],
    ['a vertical range', <SliderFixture key="vr" defaultValue={[20, 70]} orientation="vertical" />],
    ['disabled', <SliderFixture key="di" defaultValue={[40]} disabled />],
    ['read-only', <SliderFixture key="ro" defaultValue={[40]} readOnly />],
    ['required', <SliderFixture key="rq" defaultValue={[40]} required />],
    ['invalid', <SliderFixture key="iv" defaultValue={[40]} invalid />],
    ['with value text', <SliderFixture key="vtx" defaultValue={[2]} max={10} getValueText={(value) => `${value} days`} />],
    ['percent format', <SliderFixture key="p" defaultValue={[0.5]} max={1} step={0.01} formatOptions={{ style: 'percent' }} />],
    ['de-DE locale', <SliderFixture key="l" defaultValue={[1234.5]} max={5000} step={0.5} locale="de-DE" formatOptions={{ maximumFractionDigits: 1 }} />],
    ['at the minimum', <SliderFixture key="mn" defaultValue={[0]} />],
    ['at the maximum', <SliderFixture key="mx" defaultValue={[100]} />],
    ['without a Range part', <SliderFixture key="nr" defaultValue={[40]} withRange={false} />],
  ])('%s', async (_name, element) => {
    const { container } = render(element);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('a range group named by an aria-labelledby label', async () => {
    const { container } = render(
      <div>
        <span id="price">Price</span>
        <SliderFixture defaultValue={[20, 70]} aria-labelledby="price" />
      </div>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it('a single thumb inside a Field with a label, a description and an error', async () => {
    const { container } = render(
      <FieldRoot validate={() => 'Too loud'} validateOn="change">
        <FieldLabel>Volume</FieldLabel>
        <FieldDescription>How loud</FieldDescription>
        <FieldError />
        <SliderFixture withName={false} name="vol" defaultValue={[10]} />
      </FieldRoot>,
    );
    fireEvent.change(screen.getByRole('slider'), { target: { value: '30' } });
    await settle();
    expect(screen.getByRole('slider')).toHaveAttribute('aria-invalid', 'true');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('a range inside a Field with a label, a description and an error', async () => {
    const { container } = render(
      <FieldRoot validate={() => 'Bad range'} validateOn="change">
        <FieldLabel>Price</FieldLabel>
        <FieldDescription>Pick a range</FieldDescription>
        <FieldError />
        <SliderFixture name="price" defaultValue={[20, 70]} />
      </FieldRoot>,
    );
    act(() => screen.getAllByRole('slider')[0]!.focus());
    fireEvent.keyDown(screen.getAllByRole('slider')[0]!, { key: 'ArrowRight' });
    await settle();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('while a drag is in progress', async () => {
    const { container } = render(<SliderFixture defaultValue={[20]} />);
    stubRect(screen.getByTestId('track'), { width: 200, height: 20 });
    stubCapture(screen.getByTestId('track'));
    pointer('pointerDown', screen.getByTestId('track'), { clientX: 100 });
    expect(screen.getByTestId('root')).toHaveAttribute('data-dragging', '');
    expect(await axeViolations(container)).toEqual([]);
    pointer('pointerUp', screen.getByTestId('track'));
  });

  it('exposes the slider role with a name, a value and a range to assistive technology', () => {
    render(<SliderFixture defaultValue={[40]} min={10} max={90} />);
    const slider = screen.getByRole('slider', { name: 'Volume' });
    expect(slider).toHaveAttribute('aria-valuenow', '40');
    expect(slider).toHaveAttribute('aria-valuemin', '10');
    expect(slider).toHaveAttribute('aria-valuemax', '90');
  });
});
