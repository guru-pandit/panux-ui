import { fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldLabel,
  FieldRoot,
  FieldsetLegend,
  FieldsetRoot,
  useFieldContext,
  useFieldsetContext,
} from './Field';

/** CP-F1 B2, S1, S2 and S7: nested groups, the legend exemption, the group name and the two-attribute tag. */

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Fieldset groups (%s)', (_name, wrap) => {
  describe('a nested Fieldset inherits the outer disabled', () => {
    it('a native outer: the inner group, its controls and a Field inside are disabled', () => {
      render(
        wrap(
          <FieldsetRoot disabled>
            <FieldsetRoot data-testid="inner">
              <FieldRoot>
                <FieldLabel>Deep</FieldLabel>
                <FieldControl />
              </FieldRoot>
            </FieldsetRoot>
          </FieldsetRoot>,
        ),
      );
      const inner = screen.getByTestId('inner');
      expect(inner).toHaveAttribute('data-disabled');
      expect(inner).toBeDisabled();
      expect(screen.getByLabelText('Deep')).toBeDisabled();
      expect(screen.getByLabelText('Deep')).toHaveAttribute('data-disabled');
    });

    it('an asChild outer: the inner group still sees it through context', () => {
      render(
        wrap(
          <FieldsetRoot asChild disabled>
            <div role="group" aria-label="outer">
              <FieldsetRoot data-testid="inner">
                <FieldRoot>
                  <FieldLabel>Deep</FieldLabel>
                  <FieldControl />
                </FieldRoot>
              </FieldsetRoot>
            </div>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByTestId('inner')).toHaveAttribute('data-disabled');
      expect(screen.getByLabelText('Deep')).toBeDisabled();
    });

    it('an inner asChild group inside a disabled outer is disabled too', () => {
      render(
        wrap(
          <FieldsetRoot disabled>
            <FieldsetRoot asChild>
              <div role="group" aria-label="inner" data-testid="inner">
                <FieldControl aria-label="Deep" />
              </div>
            </FieldsetRoot>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByTestId('inner')).toHaveAttribute('data-disabled');
      expect(screen.getByLabelText('Deep')).toBeDisabled();
    });

    it('a group inside the outer legend is exempt, as in HTML', () => {
      render(
        wrap(
          <FieldsetRoot disabled>
            <FieldsetLegend>
              <FieldsetRoot data-testid="inner">
                <FieldControl aria-label="InLegend" />
              </FieldsetRoot>
            </FieldsetLegend>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByTestId('inner')).not.toHaveAttribute('data-disabled');
      expect(screen.getByLabelText('InLegend')).toBeEnabled();
    });

    it('an enabled outer leaves an enabled inner enabled, and the inner own disabled still applies', () => {
      render(
        wrap(
          <FieldsetRoot>
            <FieldsetRoot data-testid="inner" disabled>
              <FieldControl aria-label="Deep" />
            </FieldsetRoot>
            <FieldControl aria-label="Sibling" />
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByLabelText('Deep')).toBeDisabled();
      expect(screen.getByLabelText('Sibling')).toBeEnabled();
    });
  });

  describe('the legend exemption (S1)', () => {
    it('a native legend is exempt', () => {
      render(
        wrap(
          <FieldsetRoot disabled>
            <FieldsetLegend>
              <FieldControl aria-label="InLegend" />
            </FieldsetLegend>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByLabelText('InLegend')).toBeEnabled();
      expect(screen.getByLabelText('InLegend')).not.toHaveAttribute('disabled');
    });

    it('an asChild legend that is a real legend is exempt', () => {
      render(
        wrap(
          <FieldsetRoot disabled>
            <FieldsetLegend asChild>
              <legend>
                <FieldControl aria-label="InLegend" />
              </legend>
            </FieldsetLegend>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByLabelText('InLegend')).toBeEnabled();
    });

    it('an asChild legend rendered as another element is not exempt (the browser would not exempt it)', () => {
      render(
        wrap(
          <FieldsetRoot disabled>
            <FieldsetLegend asChild>
              <span>
                <FieldControl aria-label="InSpan" />
              </span>
            </FieldsetLegend>
          </FieldsetRoot>,
        ),
      );
      // jsdom (like a browser) also disables it natively, so the context-set attribute is what proves the exemption was not granted.
      expect(screen.getByLabelText('InSpan')).toHaveAttribute('disabled');
      expect(screen.getByLabelText('InSpan')).toHaveAttribute('data-disabled');
    });
  });

  describe('the group name (S2)', () => {
    it('a native fieldset with a native legend has no aria-labelledby', () => {
      render(
        wrap(
          <FieldsetRoot>
            <FieldsetLegend>Shipping</FieldsetLegend>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByRole('group', { name: 'Shipping' })).not.toHaveAttribute('aria-labelledby');
    });

    it('an asChild root is named by its legend through aria-labelledby', () => {
      render(
        wrap(
          <FieldsetRoot asChild>
            <div role="group">
              <FieldsetLegend>Shipping</FieldsetLegend>
            </div>
          </FieldsetRoot>,
        ),
      );
      const group = screen.getByRole('group', { name: 'Shipping' });
      expect(group.getAttribute('aria-labelledby')).toBe(screen.getByText('Shipping').id);
    });

    it('a native fieldset with a legend rendered as a span is named through aria-labelledby', () => {
      render(
        wrap(
          <FieldsetRoot>
            <FieldsetLegend asChild>
              <span>Shipping</span>
            </FieldsetLegend>
          </FieldsetRoot>,
        ),
      );
      const group = screen.getByRole('group', { name: 'Shipping' });
      expect(group.getAttribute('aria-labelledby')).toBe(screen.getByText('Shipping').id);
    });

    it('a consumer aria-labelledby comes first', () => {
      render(
        wrap(
          <FieldsetRoot asChild aria-labelledby="mine">
            <div role="group">
              <FieldsetLegend>Shipping</FieldsetLegend>
            </div>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByRole('group').getAttribute('aria-labelledby')).toBe(
        `mine ${screen.getByText('Shipping').id}`,
      );
    });

    it('a group with no legend has no aria-labelledby, and the attribute leaves with the legend', () => {
      const { rerender } = render(
        wrap(
          <FieldsetRoot asChild>
            <div role="group" aria-label="G">
              <FieldsetLegend>Shipping</FieldsetLegend>
            </div>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby');
      rerender(
        wrap(
          <FieldsetRoot asChild>
            <div role="group" aria-label="G" />
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');
    });
  });

  describe('group parts tag exactly two attributes (S7)', () => {
    it('every Fieldset part carries data-invalid and data-disabled and never the other three', () => {
      render(
        wrap(
          <FieldsetRoot data-testid="root" invalid disabled>
            <FieldsetLegend data-testid="legend">L</FieldsetLegend>
          </FieldsetRoot>,
        ),
      );
      for (const id of ['root', 'legend']) {
        const element = screen.getByTestId(id);
        expect(element).toHaveAttribute('data-invalid');
        expect(element).toHaveAttribute('data-disabled');
        for (const key of ['data-validating', 'data-required', 'data-readonly']) {
          expect(element).not.toHaveAttribute(key);
        }
      }
    });
  });

  describe('the public context types (S8)', () => {
    it('useFieldContext and useFieldsetContext expose the public shape; the registration plumbing is not in the type', () => {
      let field: ReturnType<typeof useFieldContext> = null;
      let group: ReturnType<typeof useFieldsetContext> = null;
      function Probe() {
        field = useFieldContext();
        group = useFieldsetContext();
        // @ts-expect-error the internal registration functions are not part of the public type
        void field?.registerControl;
        // @ts-expect-error the internal registration functions are not part of the public type
        void group?.registerLegend;
        return null;
      }
      render(
        wrap(
          <FieldsetRoot>
            <FieldRoot invalid>
              <Probe />
            </FieldRoot>
          </FieldsetRoot>,
        ),
      );
      expect(field).toMatchObject({ invalid: true, disabled: false, hasError: false });
      expect(group).toMatchObject({ invalid: false, disabled: false });
    });
  });
});

describe('a native disabled fieldset around a Field', () => {
  it('skips validation for a control inside it (disabled through the ancestor)', () => {
    const validate = vi.fn(() => 'Bad');
    render(
      <fieldset disabled>
        <FieldRoot data-testid="root" validate={validate}>
          <FieldLabel>Name</FieldLabel>
          <FieldControl />
        </FieldRoot>
      </fieldset>,
    );
    const input = screen.getByRole('textbox');
    fireEvent.blur(input);
    expect(validate).not.toHaveBeenCalled();
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
  });
});
