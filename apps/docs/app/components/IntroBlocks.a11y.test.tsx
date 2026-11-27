import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { BuiltInventory, SectionCard, SectionCards, Step, Steps } from './IntroBlocks';

describe('IntroBlocks a11y', () => {
  it('Steps has zero axe violations', async () => {
    const { container } = render(
      <Steps>
        <Step>
          <h2>Install</h2>
          <p>Run the command.</p>
        </Step>
        <Step>
          <h2>Import</h2>
          <p>Load the styles.</p>
        </Step>
      </Steps>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('SectionCards has zero axe violations', async () => {
    const { container } = render(
      <SectionCards>
        <SectionCard href="/docs/get-started" title="Get started">
          Install and render a Button.
        </SectionCard>
        <SectionCard href="/docs/styling" title="Styling">
          Three ways to change a component.
        </SectionCard>
      </SectionCards>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BuiltInventory (real registry) has zero axe violations', async () => {
    const { container } = render(<BuiltInventory />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
