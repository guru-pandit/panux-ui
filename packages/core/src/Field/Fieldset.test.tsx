import { render, screen } from '@testing-library/react';
import { createRef, StrictMode, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import {
  FieldControl,
  FieldLabel,
  FieldRoot,
  FieldsetDescription,
  FieldsetError,
  FieldsetLegend,
  FieldsetRoot,
  useFieldsetContext,
} from './Field';
import { silenceConsoleError } from './fieldTestUtils';

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Fieldset (%s)', (_name, wrap) => {
  it('is a native fieldset named by its legend', () => {
    render(
      wrap(
        <FieldsetRoot>
          <FieldsetLegend>Shipping</FieldsetLegend>
          <FieldControl aria-label="Street" />
        </FieldsetRoot>,
      ),
    );
    const group = screen.getByRole('group', { name: 'Shipping' });
    expect(group.tagName).toBe('FIELDSET');
  });

  it('gives the legend a derived id', () => {
    render(
      wrap(
        <FieldsetRoot>
          <FieldsetLegend>Shipping</FieldsetLegend>
        </FieldsetRoot>,
      ),
    );
    expect(screen.getByText('Shipping').id).toMatch(/-legend$/);
  });

  it('describes the group with the description then the error, no aria-invalid on the group', () => {
    render(
      wrap(
        <FieldsetRoot invalid aria-describedby="mine">
          <FieldsetLegend>Shipping</FieldsetLegend>
          <FieldsetDescription>About</FieldsetDescription>
          <FieldsetError>Group is wrong</FieldsetError>
        </FieldsetRoot>,
      ),
    );
    const group = screen.getByRole('group');
    expect(group.getAttribute('aria-describedby')).toBe(
      `mine ${screen.getByText('About').id} ${screen.getByText('Group is wrong').id}`,
    );
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).toHaveAttribute('data-invalid');
  });

  it('the error shows only while invalid', () => {
    const { rerender } = render(
      wrap(
        <FieldsetRoot>
          <FieldsetLegend>G</FieldsetLegend>
          <FieldsetError>Oops</FieldsetError>
        </FieldsetRoot>,
      ),
    );
    expect(screen.queryByText('Oops')).toBeNull();
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-describedby');
    rerender(
      wrap(
        <FieldsetRoot invalid>
          <FieldsetLegend>G</FieldsetLegend>
          <FieldsetError>Oops</FieldsetError>
        </FieldsetRoot>,
      ),
    );
    expect(screen.getByText('Oops')).toBeInTheDocument();
  });

  it('disabled reaches every control inside through the browser and the context', () => {
    render(
      wrap(
        <FieldsetRoot disabled>
          <FieldsetLegend>G</FieldsetLegend>
          <FieldRoot>
            <FieldLabel>One</FieldLabel>
            <FieldControl />
          </FieldRoot>
          <FieldControl aria-label="two" />
        </FieldsetRoot>,
      ),
    );
    expect(screen.getByRole('group')).toBeDisabled();
    expect(screen.getByRole('group')).toHaveAttribute('data-disabled');
    for (const control of screen.getAllByRole('textbox')) {
      expect(control).toBeDisabled();
      expect(control).toHaveAttribute('data-disabled');
    }
  });

  it('the legend resets disabled for its own subtree (first-legend exemption)', () => {
    render(
      wrap(
        <FieldsetRoot disabled>
          <FieldsetLegend>
            <FieldControl aria-label="inside legend" />
          </FieldsetLegend>
          <FieldControl aria-label="outside legend" />
        </FieldsetRoot>,
      ),
    );
    expect(screen.getByLabelText('inside legend')).not.toBeDisabled();
    expect(screen.getByLabelText('inside legend')).not.toHaveAttribute('data-disabled');
    expect(screen.getByLabelText('outside legend')).toBeDisabled();
  });

  it('a Field inside the legend sees the group as enabled', () => {
    render(
      wrap(
        <FieldsetRoot disabled>
          <FieldsetLegend>
            <FieldRoot data-testid="inner">
              <FieldLabel>L</FieldLabel>
              <FieldControl />
            </FieldRoot>
          </FieldsetLegend>
        </FieldsetRoot>,
      ),
    );
    expect(screen.getByTestId('inner')).not.toHaveAttribute('data-disabled');
    expect(screen.getByRole('textbox')).not.toBeDisabled();
  });

  it('an asChild div still propagates disabled and invalid through context', () => {
    render(
      wrap(
        <FieldsetRoot asChild disabled invalid>
          <div data-testid="group" role="group" aria-label="Custom">
            <FieldsetError>Group error</FieldsetError>
            <FieldControl aria-label="inside" />
          </div>
        </FieldsetRoot>,
      ),
    );
    const group = screen.getByTestId('group');
    expect(group.tagName).toBe('DIV');
    expect(group).toHaveAttribute('data-disabled');
    expect(group).toHaveAttribute('data-invalid');
    expect(group).not.toHaveAttribute('disabled');
    expect(screen.getByLabelText('inside')).toBeDisabled();
    expect(screen.getByText('Group error')).toBeInTheDocument();
    expect(group).toHaveAttribute('aria-describedby', screen.getByText('Group error').id);
  });

  it('exposes the context through useFieldsetContext, null outside', () => {
    const seen: unknown[] = [];
    function Probe() {
      seen.push(useFieldsetContext());
      return null;
    }
    render(
      wrap(
        <>
          <Probe />
          <FieldsetRoot disabled>
            <Probe />
          </FieldsetRoot>
        </>,
      ),
    );
    expect(seen[0]).toBeNull();
    expect(seen.at(-1)).toMatchObject({ disabled: true, invalid: false });
  });

  it('forwards refs on every part and spreads DOM props', () => {
    const root = createRef<HTMLFieldSetElement>();
    const legend = createRef<HTMLLegendElement>();
    const description = createRef<HTMLDivElement>();
    const error = createRef<HTMLDivElement>();
    render(
      wrap(
        <FieldsetRoot ref={root} invalid data-x="root" className="r">
          <FieldsetLegend ref={legend} data-x="legend">
            L
          </FieldsetLegend>
          <FieldsetDescription ref={description} data-x="description">
            D
          </FieldsetDescription>
          <FieldsetError ref={error} data-x="error">
            E
          </FieldsetError>
        </FieldsetRoot>,
      ),
    );
    expect(root.current).toBeInstanceOf(HTMLFieldSetElement);
    expect(legend.current).toBeInstanceOf(HTMLLegendElement);
    expect(description.current).toBeInstanceOf(HTMLDivElement);
    expect(error.current).toBeInstanceOf(HTMLDivElement);
    expect(root.current).toHaveAttribute('data-x', 'root');
    expect(root.current).toHaveClass('r');
    expect(legend.current).toHaveAttribute('data-x', 'legend');
    expect(description.current).toHaveAttribute('data-x', 'description');
    expect(error.current).toHaveAttribute('data-x', 'error');
  });

  it('renders every part onto its asChild child', () => {
    const legendRef = createRef<HTMLElement>();
    render(
      wrap(
        <FieldsetRoot asChild invalid>
          <section data-testid="root" role="group" aria-label="g">
            <FieldsetLegend asChild ref={legendRef as never}>
              <h2 data-testid="legend">L</h2>
            </FieldsetLegend>
            <FieldsetDescription asChild>
              <p data-testid="description">D</p>
            </FieldsetDescription>
            <FieldsetError asChild>
              <p data-testid="error">E</p>
            </FieldsetError>
          </section>
        </FieldsetRoot>,
      ),
    );
    expect(screen.getByTestId('root').tagName).toBe('SECTION');
    expect(screen.getByTestId('legend').tagName).toBe('H2');
    expect(legendRef.current).toBe(screen.getByTestId('legend'));
    expect(screen.getByTestId('description').tagName).toBe('P');
    expect(screen.getByTestId('error').tagName).toBe('P');
  });

  it.each([
    ['Fieldset.Legend', () => <FieldsetLegend>x</FieldsetLegend>],
    ['Fieldset.Description', () => <FieldsetDescription>x</FieldsetDescription>],
    ['Fieldset.Error', () => <FieldsetError>x</FieldsetError>],
  ])('%s outside Fieldset.Root throws a clear invariant', (part, ui) => {
    silenceConsoleError(() => {
      expect(() => render(wrap(ui()))).toThrow(`${part} must be rendered inside Fieldset.Root`);
    });
  });
});
