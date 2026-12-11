import { act, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { axeViolations } from '../Checkbox/toggleTestUtils';
import { FieldLabel, FieldRoot } from '../Field/Field';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
} from './NumberInput';

/*
 * ISSUE-F3-3: a stepper's aria-controls follows the Input's real id. It is written
 * from the element's own id after mount and never rendered, so server markup
 * cannot carry an auto id that dangles when the Input has its own `id`.
 */
const input = () => screen.getByRole('spinbutton') as HTMLInputElement;
const steppers = () => [screen.getByTestId('decrement'), screen.getByTestId('increment')];

describe('NumberInput steppers: aria-controls follows the real input id', () => {
  it('an explicit id on the Input wins over the auto id', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" id="mine" />
        <NumberInputDecrement data-testid="decrement" aria-label="Less" />
        <NumberInputIncrement data-testid="increment" aria-label="More" />
      </NumberInputRoot>,
    );
    expect(input().id).toBe('mine');
    for (const stepper of steppers()) expect(stepper).toHaveAttribute('aria-controls', 'mine');
  });

  it('with no id the auto id is used, and it is the input id', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" />
        <NumberInputDecrement data-testid="decrement" />
        <NumberInputIncrement data-testid="increment" />
      </NumberInputRoot>,
    );
    expect(input().id).not.toBe('');
    for (const stepper of steppers()) expect(stepper).toHaveAttribute('aria-controls', input().id);
  });

  it('steppers rendered BEFORE the Input get the id too', () => {
    render(
      <NumberInputRoot>
        <NumberInputDecrement data-testid="decrement" />
        <NumberInputIncrement data-testid="increment" />
        <NumberInputInput aria-label="Q" id="after" />
      </NumberInputRoot>,
    );
    for (const stepper of steppers()) expect(stepper).toHaveAttribute('aria-controls', 'after');
  });

  it('asChild steppers follow it as well', () => {
    render(
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" id="slot-id" />
        <NumberInputDecrement asChild>
          <span role="button" data-testid="decrement" />
        </NumberInputDecrement>
        <NumberInputIncrement asChild>
          <span role="button" data-testid="increment" />
        </NumberInputIncrement>
      </NumberInputRoot>,
    );
    for (const stepper of steppers()) expect(stepper).toHaveAttribute('aria-controls', 'slot-id');
  });

  it('follows an id that changes, and a Field id', () => {
    const tree = (id?: string) => (
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" id={id} />
        <NumberInputIncrement data-testid="increment" />
      </NumberInputRoot>
    );
    const { rerender } = render(tree('one'));
    expect(screen.getByTestId('increment')).toHaveAttribute('aria-controls', 'one');
    rerender(tree('two'));
    expect(screen.getByTestId('increment')).toHaveAttribute('aria-controls', 'two');

    render(
      <FieldRoot>
        <FieldLabel>Quantity</FieldLabel>
        <NumberInputRoot>
          <NumberInputInput />
          <NumberInputIncrement data-testid="field-increment" />
        </NumberInputRoot>
      </FieldRoot>,
    );
    const fieldInput = screen.getByLabelText('Quantity');
    expect(screen.getByTestId('field-increment')).toHaveAttribute('aria-controls', fieldInput.id);
  });

  it('server markup writes no aria-controls (nothing that can dangle), and hydration adds the real id', async () => {
    const app = (
      <NumberInputRoot>
        <NumberInputInput aria-label="Q" id="hydrated" />
        <NumberInputIncrement data-testid="increment" />
      </NumberInputRoot>
    );
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    expect(container.querySelector('button')).not.toHaveAttribute('aria-controls');
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect(container.querySelector('button')).toHaveAttribute('aria-controls', 'hydrated');
    container.remove();
  });

  it('every aria-controls in a docs-like composition points at an element in the document, with zero axe violations', async () => {
    const { container } = render(
      <div>
        {['a', 'b'].map((name) => (
          <NumberInputRoot key={name}>
            <NumberInputInput aria-label={`Quantity ${name}`} id={`ni-${name}`} />
            <NumberInputDecrement data-testid={`dec-${name}`} />
            <NumberInputIncrement data-testid={`inc-${name}`} />
          </NumberInputRoot>
        ))}
        <NumberInputRoot>
          <NumberInputInput aria-label="Plain" />
          <NumberInputIncrement asChild>
            <button type="button" aria-label="More plain" data-testid="inc-slot" />
          </NumberInputIncrement>
        </NumberInputRoot>
      </div>,
    );
    const controlled = container.querySelectorAll('[aria-controls]');
    expect(controlled.length).toBe(5);
    controlled.forEach((element) => {
      expect(document.getElementById(element.getAttribute('aria-controls')!)).not.toBeNull();
    });
    expect(await axeViolations(container)).toEqual([]);
  });
});
