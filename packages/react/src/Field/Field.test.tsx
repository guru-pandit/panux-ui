import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Input } from '../Input/Input';
import { Field, FieldDescription, FieldError, FieldLabel, FieldRoot } from './Field';
import * as FieldModule from './Field';
import { FIELD_DEFAULTS, fieldError, fieldRecipe } from './Field.css';

const PLACEMENTS = ['stacked', 'floating', 'inline', 'inside'] as const;
const tick = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });

describe('Field exports', () => {
  it('exports the four parts and the compound namespace', () => {
    expect(Object.keys(FieldModule).sort()).toEqual(
      ['Field', 'FieldDescription', 'FieldError', 'FieldLabel', 'FieldRoot'].sort(),
    );
    expect(Field.Root).toBe(FieldRoot);
    expect(Field.Label).toBe(FieldLabel);
    expect(Field.Description).toBe(FieldDescription);
    expect(Field.Error).toBe(FieldError);
  });
});

describe('Field wiring', () => {
  it('names the control with the label, and sets describedby and aria-invalid', async () => {
    render(
      <Field.Root invalid>
        <Field.Label>Email</Field.Label>
        <Input />
        <Field.Description>We never share it</Field.Description>
        <Field.Error>Enter a valid email</Field.Error>
      </Field.Root>,
    );
    await tick();
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(screen.getByText('Email').closest('label')).toHaveAttribute('for', input.id);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const description = screen.getByText('We never share it');
    const error = screen.getByText('Enter a valid email');
    expect(input.getAttribute('aria-describedby')).toBe(`${description.id} ${error.id}`);
  });

  it('renders the label before the control, then the description, then the error, in every placement', async () => {
    for (const labelPlacement of PLACEMENTS) {
      const { container, unmount } = render(
        <Field.Root labelPlacement={labelPlacement} invalid>
          <Field.Label>Email</Field.Label>
          <Input />
          <Field.Description>Help</Field.Description>
          <Field.Error>Bad</Field.Error>
        </Field.Root>,
      );
      const root = container.firstElementChild as HTMLElement;
      expect(
        Array.from(root.children).map((child) => child.tagName.toLowerCase()),
        labelPlacement,
      ).toEqual(['label', 'input', 'div', 'div']);
      unmount();
    }
  });
});

describe('Field.Root', () => {
  it.each(PLACEMENTS)('renders data-label-placement="%s" and the recipe class', (labelPlacement) => {
    const { container } = render(<Field.Root labelPlacement={labelPlacement} />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute('data-label-placement', labelPlacement);
    expect(root.className.split(' ')).toEqual(
      expect.arrayContaining(fieldRecipe({ labelPlacement }).split(' ')),
    );
  });

  it('defaults to stacked, from FIELD_DEFAULTS, in the attribute and the class', () => {
    const { container } = render(<Field.Root />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute('data-label-placement', FIELD_DEFAULTS.labelPlacement);
    expect(root.className).toBe(fieldRecipe());
  });

  it('emits the five core state attributes plus data-label-placement and nothing else', () => {
    const { container } = render(
      <Field.Root required disabled readOnly invalid labelPlacement="inline" />,
    );
    const root = container.firstElementChild as HTMLElement;
    const names = Array.from(root.attributes)
      .map((attr) => attr.name)
      .filter((name) => name.startsWith('data-'))
      .sort();
    expect(names).toEqual(
      [
        'data-disabled',
        'data-invalid',
        'data-label-placement',
        'data-readonly',
        'data-required',
      ].sort(),
    );
  });

  it('has no orientation prop or attribute', () => {
    const { container } = render(<Field.Root />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).not.toHaveAttribute('data-orientation');
    expect(root).not.toHaveAttribute('aria-orientation');
  });

  it('merges a consumer className and spreads DOM props', () => {
    render(<Field.Root className="mine" data-testid="root" title="t" />);
    const root = screen.getByTestId('root');
    expect(root).toHaveClass('mine');
    expect(root).toHaveAttribute('title', 't');
  });

  it('forwards the ref to the div', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Field.Root ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });

  it('with asChild renders the child element with the Field attributes and class', () => {
    render(
      <Field.Root asChild labelPlacement="floating">
        <section data-testid="host" className="child" />
      </Field.Root>,
    );
    const host = screen.getByTestId('host');
    expect(host.tagName).toBe('SECTION');
    expect(host).toHaveAttribute('data-label-placement', 'floating');
    expect(host).toHaveClass('child');
    expect(host.className).toContain(fieldRecipe({ labelPlacement: 'floating' }));
  });
});

describe('Field.Label', () => {
  it('wraps the text in a span and draws an aria-hidden marker only in the DOM of a required Field', () => {
    const { container } = render(
      <Field.Root required>
        <Field.Label>Email</Field.Label>
      </Field.Root>,
    );
    const label = container.querySelector('label') as HTMLLabelElement;
    expect(label).toHaveAttribute('data-required');
    expect(label.children).toHaveLength(2);
    expect(label.children[0]).toHaveTextContent('Email');
    expect(label.children[1]).toHaveAttribute('aria-hidden', 'true');
    expect(label.children[1]).toHaveTextContent('*');
  });

  it('keeps the marker out of the accessible name', () => {
    render(
      <Field.Root required>
        <Field.Label>Email</Field.Label>
        <Input />
      </Field.Root>,
    );
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeRequired();
  });

  it('renders the marker element for a Field that is not required, with no required attribute on the label (CSS shows it)', () => {
    const { container } = render(
      <Field.Root>
        <Field.Label>Email</Field.Label>
      </Field.Root>,
    );
    const label = container.querySelector('label') as HTMLLabelElement;
    expect(label).not.toHaveAttribute('data-required');
    expect(label.children).toHaveLength(2);
  });

  it('requiredIndicator replaces the marker, and null or false removes it', () => {
    const { container, rerender } = render(
      <Field.Root required>
        <Field.Label requiredIndicator="(required)">Email</Field.Label>
      </Field.Root>,
    );
    expect(container.querySelector('[aria-hidden]')).toHaveTextContent('(required)');
    for (const none of [null, false] as const) {
      rerender(
        <Field.Root required>
          <Field.Label requiredIndicator={none}>Email</Field.Label>
        </Field.Root>,
      );
      expect(container.querySelector('[aria-hidden]')).toBeNull();
    }
  });

  it('with asChild renders the child as the label and adds neither the text span nor the marker', async () => {
    render(
      <Field.Root required>
        <Field.Label asChild>
          <span data-testid="host" id="mine">
            Email
          </span>
        </Field.Label>
        <Input />
      </Field.Root>,
    );
    await tick();
    const host = screen.getByTestId('host');
    expect(host.tagName).toBe('SPAN');
    expect(host.children).toHaveLength(0);
    // the id is the Field's, not the child's (core liftOwned)
    expect(host.id).not.toBe('mine');
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-labelledby', host.id);
  });

  it('forwards the ref to the label and merges the class', () => {
    const ref = createRef<HTMLLabelElement>();
    render(
      <Field.Root>
        <Field.Label ref={ref} className="mine">
          Email
        </Field.Label>
      </Field.Root>,
    );
    expect(ref.current?.tagName).toBe('LABEL');
    expect(ref.current).toHaveClass('mine');
  });

  it('clicking the label focuses the control', async () => {
    render(
      <Field.Root>
        <Field.Label>Email</Field.Label>
        <Input />
      </Field.Root>,
    );
    await userEvent.click(screen.getByText('Email'));
    expect(screen.getByRole('textbox')).toHaveFocus();
  });
});

describe('Field.Description', () => {
  it('renders a div with the Field-owned id, a class and the ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Field.Root>
        <Field.Description ref={ref} className="mine" id="ignored">
          Help
        </Field.Description>
      </Field.Root>,
    );
    expect(ref.current?.tagName).toBe('DIV');
    expect(ref.current).toHaveClass('mine');
    expect(ref.current?.id).not.toBe('ignored');
  });

  it('with asChild renders the child element', () => {
    render(
      <Field.Root>
        <Field.Description asChild>
          <p data-testid="host">Help</p>
        </Field.Description>
      </Field.Root>,
    );
    expect(screen.getByTestId('host').tagName).toBe('P');
  });
});

describe('Field.Error', () => {
  it('renders nothing while the field is valid', () => {
    const { container } = render(
      <Field.Root>
        <Field.Error>Bad</Field.Error>
      </Field.Root>,
    );
    expect(container.textContent).toBe('');
  });

  it('renders exactly its message when invalid, with no element added by the react layer', () => {
    render(
      <Field.Root invalid>
        <Field.Error>Bad</Field.Error>
      </Field.Root>,
    );
    const error = screen.getByText('Bad');
    expect(error.children).toHaveLength(0);
    expect(error.childNodes).toHaveLength(1);
    expect(error).toHaveClass(fieldError);
  });

  it('shows the validator message when it has no children, and still has no added element', async () => {
    render(
      <Field.Root validate={() => 'Too short'} validateOn="change">
        <Field.Label>Name</Field.Label>
        <Input />
        <Field.Error />
      </Field.Root>,
    );
    await userEvent.type(screen.getByRole('textbox'), 'a');
    await tick();
    // The polite announcer region repeats the text once it lands (under load before this line), so pick the part itself.
    const error = screen.getByText('Too short', { selector: '[data-invalid]' });
    expect(error.children).toHaveLength(0);
  });

  it('with asChild renders the child element', () => {
    render(
      <Field.Root invalid>
        <Field.Error asChild>
          <p data-testid="host">Bad</p>
        </Field.Error>
      </Field.Root>,
    );
    expect(screen.getByTestId('host').tagName).toBe('P');
  });

  it('forwards the ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Field.Root invalid>
        <Field.Error ref={ref}>Bad</Field.Error>
      </Field.Root>,
    );
    expect(ref.current?.tagName).toBe('DIV');
  });
});

describe('compound misuse', () => {
  it.each([
    ['Field.Label', () => <Field.Label>x</Field.Label>],
    ['Field.Description', () => <Field.Description>x</Field.Description>],
    ['Field.Error', () => <Field.Error>x</Field.Error>],
  ])('%s outside Field.Root throws the core context invariant', (name, ui) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(ui())).toThrow(`${name} must be rendered inside Field.Root`);
    error.mockRestore();
  });
});

describe('StrictMode', () => {
  it('wires the parts under StrictMode', async () => {
    render(
      <StrictMode>
        <Field.Root labelPlacement="floating" required>
          <Field.Label>Email</Field.Label>
          <Input />
          <Field.Description>Help</Field.Description>
        </Field.Root>
      </StrictMode>,
    );
    await tick();
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-describedby', screen.getByText('Help').id);
  });
});

describe('Input inside a Field placement keeps its own attributes', () => {
  it.each(PLACEMENTS)('in %s the Input has the same attributes and its own data-panux-control', (labelPlacement) => {
    const { container } = render(
      <Field.Root labelPlacement={labelPlacement} required>
        <Field.Label>Email</Field.Label>
        <Input size="lg" variant="subtle" colorScheme="success" />
      </Field.Root>,
    );
    const input = container.querySelector('input') as HTMLInputElement;
    expect(input).toHaveAttribute('data-panux-control', 'input subtle lg success');
    expect(input).toHaveAttribute('placeholder', ' ');
    expect(input).toHaveAttribute('data-required', '');
    expect(input).not.toHaveAttribute('data-label-placement');
    expect(input).toBeRequired();
  });
});
