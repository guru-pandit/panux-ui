import { act, render, screen } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Textarea } from '../Textarea/Textarea';
import {
  Fieldset,
  FieldsetDescription,
  FieldsetError,
  FieldsetLegend,
  FieldsetRoot,
} from './Fieldset';
import * as FieldsetModule from './Fieldset';
import { fieldsetDescription, fieldsetError, fieldsetLegend, fieldsetRecipe } from './Fieldset.css';

const tick = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });

const dataNames = (el: Element) =>
  Array.from(el.attributes)
    .map((attr) => attr.name)
    .filter((name) => name.startsWith('data-') && name !== 'data-testid')
    .sort();

describe('Fieldset exports', () => {
  it('exports the four parts and the compound namespace', () => {
    expect(Object.keys(FieldsetModule).sort()).toEqual(
      ['Fieldset', 'FieldsetDescription', 'FieldsetError', 'FieldsetLegend', 'FieldsetRoot'].sort(),
    );
    expect(Fieldset.Root).toBe(FieldsetRoot);
    expect(Fieldset.Legend).toBe(FieldsetLegend);
    expect(Fieldset.Description).toBe(FieldsetDescription);
    expect(Fieldset.Error).toBe(FieldsetError);
  });
});

describe('Fieldset.Root', () => {
  it('renders a fieldset with the recipe class, named by its legend', () => {
    render(
      <Fieldset.Root>
        <Fieldset.Legend>Shipping address</Fieldset.Legend>
      </Fieldset.Root>,
    );
    const group = screen.getByRole('group', { name: 'Shipping address' });
    expect(group.tagName).toBe('FIELDSET');
    expect(group.className).toBe(fieldsetRecipe());
    // a native fieldset with a native legend needs no explicit reference
    expect(group).not.toHaveAttribute('aria-labelledby');
  });

  it('carries exactly data-disabled and data-invalid when both are set, and no data attribute otherwise', () => {
    const { rerender } = render(<Fieldset.Root data-testid="root" />);
    expect(dataNames(screen.getByTestId('root'))).toEqual([]);
    rerender(<Fieldset.Root data-testid="root" disabled invalid />);
    expect(dataNames(screen.getByTestId('root'))).toEqual(['data-disabled', 'data-invalid']);
  });

  it('has no aria-invalid and no variant attribute on the group', () => {
    render(<Fieldset.Root data-testid="root" invalid disabled />);
    const root = screen.getByTestId('root');
    expect(root).not.toHaveAttribute('aria-invalid');
    expect(root).not.toHaveAttribute('data-variant');
    expect(root).not.toHaveAttribute('data-size');
  });

  it('is natively disabled when disabled', () => {
    render(<Fieldset.Root data-testid="root" disabled />);
    expect(screen.getByTestId('root')).toBeDisabled();
  });

  it('merges a consumer className and spreads DOM props', () => {
    render(<Fieldset.Root className="mine" data-testid="root" title="t" />);
    const root = screen.getByTestId('root');
    expect(root).toHaveClass('mine');
    expect(root).toHaveClass(fieldsetRecipe());
    expect(root).toHaveAttribute('title', 't');
  });

  it('forwards the ref to the fieldset', () => {
    const ref = createRef<HTMLFieldSetElement>();
    render(<Fieldset.Root ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLFieldSetElement);
  });

  it('with asChild renders the child element, names it from the legend and keeps the Fieldset class', async () => {
    render(
      <Fieldset.Root asChild>
        <section role="group" data-testid="host" className="child">
          <Fieldset.Legend>Billing</Fieldset.Legend>
        </section>
      </Fieldset.Root>,
    );
    await tick();
    const host = screen.getByTestId('host');
    expect(host.tagName).toBe('SECTION');
    expect(host).toHaveClass('child');
    expect(host.className).toContain(fieldsetRecipe());
    expect(screen.getByRole('group', { name: 'Billing' })).toBe(host);
    expect(host).toHaveAttribute('aria-labelledby', screen.getByText('Billing').id);
  });

  it('an asChild root that is disabled still disables the Fields inside through context', () => {
    render(
      <Fieldset.Root asChild disabled>
        <div role="group" aria-label="Group" data-testid="host">
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input />
          </Field.Root>
        </div>
      </Fieldset.Root>,
    );
    const host = screen.getByTestId('host');
    // a div cannot be natively disabled, so the host carries no disabled attribute
    expect(host).not.toHaveAttribute('disabled');
    expect(host).toHaveAttribute('data-disabled');
    const input = screen.getByRole('textbox');
    expect(input).toBeDisabled();
    expect(input).toHaveAttribute('data-disabled');
  });
});

describe('Fieldset.Legend', () => {
  it('renders a legend with its class, the Fieldset-owned id and the ref', () => {
    const ref = createRef<HTMLLegendElement>();
    render(
      <Fieldset.Root>
        <Fieldset.Legend ref={ref} className="mine" id="ignored">
          Group
        </Fieldset.Legend>
      </Fieldset.Root>,
    );
    expect(ref.current?.tagName).toBe('LEGEND');
    expect(ref.current).toHaveClass('mine');
    expect(ref.current).toHaveClass(fieldsetLegend);
    expect(ref.current?.id).not.toBe('ignored');
  });

  it('with asChild renders the child element, keeps the Fieldset id and names the group by aria-labelledby', async () => {
    render(
      <Fieldset.Root>
        <Fieldset.Legend asChild>
          <h3 id="mine" data-testid="host">
            Group
          </h3>
        </Fieldset.Legend>
      </Fieldset.Root>,
    );
    await tick();
    const host = screen.getByTestId('host');
    expect(host.tagName).toBe('H3');
    expect(host.id).not.toBe('mine');
    expect(host).toHaveClass(fieldsetLegend);
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', host.id);
  });

  it('mirrors the group state: data-disabled and data-invalid, and nothing else', () => {
    render(
      <Fieldset.Root disabled invalid>
        <Fieldset.Legend data-testid="legend">Group</Fieldset.Legend>
        <Fieldset.Description data-testid="description">Help</Fieldset.Description>
        <Fieldset.Error data-testid="error">Bad</Fieldset.Error>
      </Fieldset.Root>,
    );
    for (const id of ['legend', 'description', 'error']) {
      expect(dataNames(screen.getByTestId(id)), id).toEqual(['data-disabled', 'data-invalid']);
    }
  });
});

describe('Fieldset.Description', () => {
  it('renders a div with the Fieldset-owned id, a class and the ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Fieldset.Root>
        <Fieldset.Description ref={ref} className="mine" id="ignored">
          Help
        </Fieldset.Description>
      </Fieldset.Root>,
    );
    expect(ref.current?.tagName).toBe('DIV');
    expect(ref.current).toHaveClass('mine');
    expect(ref.current).toHaveClass(fieldsetDescription);
    expect(ref.current?.id).not.toBe('ignored');
  });

  it('with asChild renders the child element', () => {
    render(
      <Fieldset.Root>
        <Fieldset.Description asChild>
          <p data-testid="host">Help</p>
        </Fieldset.Description>
      </Fieldset.Root>,
    );
    expect(screen.getByTestId('host').tagName).toBe('P');
  });

  it('is listed by the group aria-describedby after the group has registered it', async () => {
    render(
      <Fieldset.Root aria-describedby="mine">
        <Fieldset.Legend>Group</Fieldset.Legend>
        <Fieldset.Description>Help</Fieldset.Description>
      </Fieldset.Root>,
    );
    await tick();
    expect(screen.getByRole('group').getAttribute('aria-describedby')).toBe(
      `mine ${screen.getByText('Help').id}`,
    );
  });
});

describe('Fieldset.Error', () => {
  it('renders nothing while the group is valid', () => {
    const { container } = render(
      <Fieldset.Root>
        <Fieldset.Error>Bad</Fieldset.Error>
      </Fieldset.Root>,
    );
    expect(container.textContent).toBe('');
  });

  it('renders exactly its message when invalid, with no element added by the react layer, and the group points at it', async () => {
    render(
      <Fieldset.Root invalid>
        <Fieldset.Legend>Group</Fieldset.Legend>
        <Fieldset.Description>Help</Fieldset.Description>
        <Fieldset.Error>Bad</Fieldset.Error>
      </Fieldset.Root>,
    );
    await tick();
    const error = screen.getByText('Bad');
    expect(error.children).toHaveLength(0);
    expect(error.childNodes).toHaveLength(1);
    expect(error).toHaveClass(fieldsetError);
    expect(screen.getByRole('group').getAttribute('aria-describedby')).toBe(
      `${screen.getByText('Help').id} ${error.id}`,
    );
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-invalid');
  });

  it('with asChild renders the child element', () => {
    render(
      <Fieldset.Root invalid>
        <Fieldset.Error asChild>
          <p data-testid="host">Bad</p>
        </Fieldset.Error>
      </Fieldset.Root>,
    );
    expect(screen.getByTestId('host').tagName).toBe('P');
  });

  it('forwards the ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Fieldset.Root invalid>
        <Fieldset.Error ref={ref}>Bad</Fieldset.Error>
      </Fieldset.Root>,
    );
    expect(ref.current?.tagName).toBe('DIV');
  });

  it('leaves the group description when the group becomes valid again', async () => {
    const { rerender } = render(
      <Fieldset.Root invalid>
        <Fieldset.Error>Bad</Fieldset.Error>
      </Fieldset.Root>,
    );
    await tick();
    expect(screen.getByRole('group')).toHaveAttribute('aria-describedby');
    rerender(
      <Fieldset.Root>
        <Fieldset.Error>Bad</Fieldset.Error>
      </Fieldset.Root>,
    );
    await tick();
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-describedby');
  });
});

describe('disabled propagation', () => {
  it('disables an Input and a Textarea inside, natively and with data-disabled', () => {
    render(
      <Fieldset.Root disabled>
        <Fieldset.Legend>Group</Fieldset.Legend>
        <Field.Root>
          <Field.Label>Name</Field.Label>
          <Input />
        </Field.Root>
        <Field.Root>
          <Field.Label>Bio</Field.Label>
          <Textarea />
        </Field.Root>
      </Fieldset.Root>,
    );
    for (const control of [
      screen.getByRole('textbox', { name: 'Name' }),
      screen.getByRole('textbox', { name: 'Bio' }),
    ]) {
      expect(control).toBeDisabled();
      expect(control).toHaveAttribute('data-disabled');
    }
    // the Field parts see it too (the label colour and the not-allowed cursor read data-disabled)
    expect(screen.getByText('Name').closest('label')).toHaveAttribute('data-disabled');
  });

  it('a bare Input inside a disabled Fieldset is disabled, and enabled again in an enabled one', () => {
    const { rerender } = render(
      <Fieldset.Root disabled>
        <Input aria-label="bare" />
      </Fieldset.Root>,
    );
    expect(screen.getByLabelText('bare')).toBeDisabled();
    rerender(
      <Fieldset.Root>
        <Input aria-label="bare" />
      </Fieldset.Root>,
    );
    expect(screen.getByLabelText('bare')).toBeEnabled();
  });

  it('exempts a control inside a real legend, and only there', () => {
    render(
      <Fieldset.Root disabled>
        <Fieldset.Legend>
          <Input aria-label="in legend" />
        </Fieldset.Legend>
        <Input aria-label="in body" />
      </Fieldset.Root>,
    );
    expect(screen.getByLabelText('in legend')).toBeEnabled();
    expect(screen.getByLabelText('in body')).toBeDisabled();
  });

  it('does not exempt the subtree of a legend rendered as another element (asChild, not a legend)', () => {
    render(
      <Fieldset.Root disabled>
        <Fieldset.Legend asChild>
          <h3>
            <Input aria-label="in heading" />
          </h3>
        </Fieldset.Legend>
      </Fieldset.Root>,
    );
    expect(screen.getByLabelText('in heading')).toBeDisabled();
  });

  it('exempts the subtree of an asChild legend whose child is a real legend', () => {
    render(
      <Fieldset.Root disabled>
        <Fieldset.Legend asChild>
          <legend>
            <Input aria-label="in legend" />
          </legend>
        </Fieldset.Legend>
      </Fieldset.Root>,
    );
    expect(screen.getByLabelText('in legend')).toBeEnabled();
  });

  it('a nested Fieldset inherits the disabled state of its parent', () => {
    render(
      <Fieldset.Root disabled>
        <Fieldset.Legend>Outer</Fieldset.Legend>
        <Fieldset.Root data-testid="inner">
          <Fieldset.Legend>Inner</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input />
          </Field.Root>
        </Fieldset.Root>
      </Fieldset.Root>,
    );
    const inner = screen.getByTestId('inner');
    expect(inner).toHaveAttribute('data-disabled');
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeDisabled();
  });

  it('a disabled Fieldset inside an enabled one disables only its own Fields', () => {
    render(
      <Fieldset.Root>
        <Input aria-label="outside" />
        <Fieldset.Root disabled>
          <Input aria-label="inside" />
        </Fieldset.Root>
      </Fieldset.Root>,
    );
    expect(screen.getByLabelText('outside')).toBeEnabled();
    expect(screen.getByLabelText('inside')).toBeDisabled();
  });
});

describe('compound misuse', () => {
  it.each([
    ['Fieldset.Legend', () => <Fieldset.Legend>x</Fieldset.Legend>],
    ['Fieldset.Description', () => <Fieldset.Description>x</Fieldset.Description>],
    ['Fieldset.Error', () => <Fieldset.Error>x</Fieldset.Error>],
  ])('%s outside Fieldset.Root throws the core context invariant', (name, ui) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(ui())).toThrow(`${name} must be rendered inside Fieldset.Root`);
    error.mockRestore();
  });
});

describe('StrictMode', () => {
  it('wires the parts under StrictMode', async () => {
    render(
      <StrictMode>
        <Fieldset.Root invalid>
          <Fieldset.Legend>Group</Fieldset.Legend>
          <Fieldset.Description>Help</Fieldset.Description>
          <Fieldset.Error>Bad</Fieldset.Error>
        </Fieldset.Root>
      </StrictMode>,
    );
    await tick();
    const group = screen.getByRole('group', { name: 'Group' });
    expect(group.getAttribute('aria-describedby')).toBe(
      `${screen.getByText('Help').id} ${screen.getByText('Bad').id}`,
    );
  });
});
