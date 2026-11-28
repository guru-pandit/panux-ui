import { fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetDescription,
  FieldsetError,
  FieldsetLegend,
  FieldsetRoot,
} from './Field';

/**
 * CP-F1 B1: an `asChild` child must never override what a part owns. The shared
 * Slot lets a defined child prop win, so every part reads its owned keys off the
 * child and clears them there; what the part owns wins, what the consumer set
 * (an id on the control, `disabled`, `aria-describedby`) is folded in, and the
 * rest of the merge (className, handlers) is untouched.
 */

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('asChild: the part owns its attributes (%s)', (_name, wrap) => {
  describe('Field.Control', () => {
    it('honours a child id, registers it, and the label for follows', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Name</FieldLabel>
            <FieldControl asChild>
              <input id="child-id" />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input.id).toBe('child-id');
      expect(screen.getByText('Name')).toHaveAttribute('for', 'child-id');
      expect(screen.getByRole('textbox', { name: 'Name' })).toBe(input);
    });

    it('treats an empty child id (and an empty control id) as no id', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Name</FieldLabel>
            <FieldControl asChild>
              <input id="" />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input.id).toMatch(/-control$/);
      expect(screen.getByText('Name')).toHaveAttribute('for', input.id);
    });

    it('a child disabled={false} cannot undo the Field disabled', () => {
      render(
        wrap(
          <FieldRoot disabled>
            <FieldControl asChild aria-label="x">
              <input disabled={false} />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input).toBeDisabled();
      expect(input).toHaveAttribute('data-disabled');
    });

    it('a child required={false} cannot undo the Field required', () => {
      render(
        wrap(
          <FieldRoot required>
            <FieldControl asChild aria-label="x">
              <input required={false} />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input).toBeRequired();
      expect(input).toHaveAttribute('data-required');
    });

    it('a child readOnly={false} cannot undo the Field readOnly', () => {
      render(
        wrap(
          <FieldRoot readOnly>
            <FieldControl asChild aria-label="x">
              <input readOnly={false} />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
    });

    it('a child disabled, required and readOnly are OR-ed in (and state is data-tagged)', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldControl asChild aria-label="x">
              <input disabled required readOnly />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input).toBeDisabled();
      expect(input).toBeRequired();
      expect(input).toHaveAttribute('readonly');
      expect(input).toHaveAttribute('data-disabled');
      expect(input).toHaveAttribute('data-required');
      expect(input).toHaveAttribute('data-readonly');
    });

    it('a child aria-describedby comes first, then the description, then the error', () => {
      render(
        wrap(
          <FieldRoot invalid>
            <FieldLabel>Name</FieldLabel>
            <FieldDescription>Help</FieldDescription>
            <FieldError>Bad</FieldError>
            <FieldControl asChild>
              <input aria-describedby="mine" />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe(
        `mine ${screen.getByText('Help').id} ${screen.getByText('Bad').id}`,
      );
    });

    it('a child aria-labelledby comes first, then the non-native label', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel asChild>
              <span>Name</span>
            </FieldLabel>
            <FieldControl asChild>
              <input aria-labelledby="mine" />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox').getAttribute('aria-labelledby')).toBe(
        `mine ${screen.getByText('Name').id}`,
      );
    });

    it('a child aria-invalid="false" cannot hide an invalid field', () => {
      render(
        wrap(
          <FieldRoot invalid>
            <FieldControl asChild aria-label="x">
              <input aria-invalid="false" />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('a child aria-invalid passes through while the control is not invalid', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldControl asChild aria-label="x">
              <input aria-invalid="true" />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('a child data-invalid and the other state attributes are not kept, the Field decides', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldControl asChild aria-label="x">
              <input
                data-invalid=""
                data-validating=""
                data-required=""
                data-disabled=""
                data-readonly=""
              />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      for (const key of [
        'data-invalid',
        'data-validating',
        'data-required',
        'data-disabled',
        'data-readonly',
      ]) {
        expect(input).not.toHaveAttribute(key);
      }
    });

    it('still merges the child className and handlers with the consumer ones', () => {
      const order: string[] = [];
      render(
        wrap(
          <FieldRoot>
            <FieldControl
              asChild
              aria-label="x"
              className="consumer"
              onFocus={() => order.push('consumer')}
            >
              <input className="child" onFocus={() => order.push('child')} />
            </FieldControl>
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      fireEvent.focus(input);
      expect(order).toEqual(['child', 'consumer']);
      expect(input).toHaveClass('consumer');
      expect(input).toHaveClass('child');
    });

    it('works standalone (no Field) with a child id and disabled', () => {
      render(
        wrap(
          <FieldControl asChild aria-label="x">
            <input id="solo" disabled />
          </FieldControl>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input.id).toBe('solo');
      expect(input).toBeDisabled();
    });
  });

  describe('Field.Label, Field.Description and Field.Error', () => {
    it('Label: the Field id, for and state win over the child, className and handlers merge', () => {
      const clicks: string[] = [];
      render(
        wrap(
          <FieldRoot invalid>
            <FieldLabel asChild className="consumer" onClick={() => clicks.push('consumer')}>
              <label
                id="mine"
                htmlFor="other"
                data-invalid="no"
                data-disabled=""
                className="child"
                onClick={() => clicks.push('child')}
              >
                Name
              </label>
            </FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      const label = screen.getByText('Name');
      const input = screen.getByRole('textbox');
      expect(label.id).toMatch(/-label$/);
      expect(label).toHaveAttribute('for', input.id);
      expect(label).toHaveAttribute('data-invalid', '');
      expect(label).not.toHaveAttribute('data-disabled');
      expect(label).toHaveClass('consumer');
      expect(label).toHaveClass('child');
      fireEvent.click(label);
      expect(clicks).toEqual(['child', 'consumer']);
    });

    it('Label: a child data-invalid does not survive on a valid field', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel asChild>
              <label data-invalid="">Name</label>
            </FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      expect(screen.getByText('Name')).not.toHaveAttribute('data-invalid');
    });

    it('Description: the Field id and state win over the child, className and handlers merge', () => {
      const clicks: string[] = [];
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Name</FieldLabel>
            <FieldDescription asChild className="consumer" onClick={() => clicks.push('consumer')}>
              <p
                id="mine"
                data-invalid=""
                data-required=""
                className="child"
                onClick={() => clicks.push('child')}
              >
                Help
              </p>
            </FieldDescription>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      const description = screen.getByText('Help');
      expect(description.id).toMatch(/-description$/);
      expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe(description.id);
      expect(description).not.toHaveAttribute('data-invalid');
      expect(description).not.toHaveAttribute('data-required');
      expect(description).toHaveClass('consumer');
      expect(description).toHaveClass('child');
      fireEvent.click(description);
      expect(clicks).toEqual(['child', 'consumer']);
    });

    it('Error: the Field id and state win over the child, className and handlers merge', () => {
      const clicks: string[] = [];
      render(
        wrap(
          <FieldRoot invalid>
            <FieldLabel>Name</FieldLabel>
            <FieldError asChild className="consumer" onClick={() => clicks.push('consumer')}>
              <p
                id="mine"
                data-invalid="no"
                data-validating=""
                className="child"
                onClick={() => clicks.push('child')}
              >
                Bad
              </p>
            </FieldError>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      const error = screen.getByText('Bad');
      expect(error.id).toMatch(/-error$/);
      expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe(error.id);
      expect(error).toHaveAttribute('data-invalid', '');
      expect(error).not.toHaveAttribute('data-validating');
      expect(error).toHaveClass('consumer');
      expect(error).toHaveClass('child');
      fireEvent.click(error);
      expect(clicks).toEqual(['child', 'consumer']);
    });

    it('Root: a child data-invalid, data-disabled and data-required do not survive', () => {
      render(
        wrap(
          <FieldRoot asChild>
            <section data-testid="r" data-invalid="" data-disabled="" data-required="" id="mine">
              <FieldControl aria-label="x" />
            </section>
          </FieldRoot>,
        ),
      );
      const root = screen.getByTestId('r');
      expect(root).not.toHaveAttribute('data-invalid');
      expect(root).not.toHaveAttribute('data-disabled');
      expect(root).not.toHaveAttribute('data-required');
      // The Field owns no id on its root: a consumer id stays.
      expect(root.id).toBe('mine');
    });
  });

  describe('Fieldset parts', () => {
    it('Root: a child aria-describedby comes first; its data-disabled and data-invalid are not kept', () => {
      const clicks: string[] = [];
      render(
        wrap(
          <FieldsetRoot
            asChild
            className="consumer"
            onClick={() => clicks.push('consumer')}
          >
            <div
              role="group"
              aria-label="G"
              aria-describedby="mine"
              data-disabled=""
              data-invalid=""
              className="child"
              onClick={() => clicks.push('child')}
            >
              <FieldsetDescription>About</FieldsetDescription>
            </div>
          </FieldsetRoot>,
        ),
      );
      const group = screen.getByRole('group');
      expect(group.getAttribute('aria-describedby')).toBe(`mine ${screen.getByText('About').id}`);
      expect(group).not.toHaveAttribute('data-disabled');
      expect(group).not.toHaveAttribute('data-invalid');
      expect(group).toHaveClass('consumer');
      expect(group).toHaveClass('child');
      fireEvent.click(group);
      expect(clicks).toEqual(['child', 'consumer']);
    });

    it('Legend: the Fieldset id and state win over the child, className and handlers merge', () => {
      const clicks: string[] = [];
      render(
        wrap(
          <FieldsetRoot invalid>
            <FieldsetLegend asChild className="consumer" onClick={() => clicks.push('consumer')}>
              <legend
                id="mine"
                data-invalid="no"
                data-disabled=""
                className="child"
                onClick={() => clicks.push('child')}
              >
                Shipping
              </legend>
            </FieldsetLegend>
          </FieldsetRoot>,
        ),
      );
      const legend = screen.getByText('Shipping');
      expect(legend.id).toMatch(/-legend$/);
      expect(legend).toHaveAttribute('data-invalid', '');
      expect(legend).not.toHaveAttribute('data-disabled');
      expect(legend).toHaveClass('consumer');
      expect(legend).toHaveClass('child');
      fireEvent.click(legend);
      expect(clicks).toEqual(['child', 'consumer']);
    });

    it('Description and Error: the Fieldset id and state win over the child; className and handlers merge', () => {
      const clicks: string[] = [];
      render(
        wrap(
          <FieldsetRoot invalid>
            <FieldsetLegend>Shipping</FieldsetLegend>
            <FieldsetDescription asChild className="a" onClick={() => clicks.push('a')}>
              <p id="mine-d" data-invalid="no" data-disabled="" className="b">
                About
              </p>
            </FieldsetDescription>
            <FieldsetError asChild className="c" onClick={() => clicks.push('c')}>
              <p id="mine-e" data-invalid="no" data-disabled="" className="d">
                Wrong
              </p>
            </FieldsetError>
          </FieldsetRoot>,
        ),
      );
      const description = screen.getByText('About');
      const error = screen.getByText('Wrong');
      expect(description.id).toMatch(/-description$/);
      expect(error.id).toMatch(/-error$/);
      for (const element of [description, error]) {
        expect(element).toHaveAttribute('data-invalid', '');
        expect(element).not.toHaveAttribute('data-disabled');
      }
      expect(description).toHaveClass('a');
      expect(description).toHaveClass('b');
      expect(error).toHaveClass('c');
      expect(error).toHaveClass('d');
      fireEvent.click(description);
      fireEvent.click(error);
      expect(clicks).toEqual(['a', 'c']);
    });
  });
});
