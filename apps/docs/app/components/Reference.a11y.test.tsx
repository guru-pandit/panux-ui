import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';
import { ManualQaMatrix } from './ManualQaMatrix';
import { LintRulesReference, SizeBudgetsReference, SpecExplorer } from './ReferenceContract';
import {
  ClientEntries,
  CssVariablesReference,
  DataAttributesReference,
  DerivedNote,
  KeyboardReference,
} from './ReferenceLists';
import { ContrastReference, TokensReference } from './ReferenceTokens';

vi.mock('fumadocs-ui/components/codeblock.rsc', () => ({
  ServerCodeBlock: ({ code, codeblock }: { code: string; codeblock?: { viewportProps?: { 'aria-label'?: string } } }) => (
    <pre tabIndex={0} aria-label={codeblock?.viewportProps?.['aria-label']}>
      {code}
    </pre>
  ),
}));

const THEMES = ['light', 'dark', 'contrast'] as const;

/**
 * Every reference component, in the three themes. jsdom has no layout, so axe's
 * color-contrast rule cannot run here; the live pass in three browsers covers it
 * (and the contrast page's ratios are checked as numbers by the generator).
 */
const CASES: Array<[string, () => React.ReactElement]> = [
  ['DerivedNote', () => <DerivedNote of="spec" />],
  ['DataAttributesReference (Forms)', () => <DataAttributesReference category="Forms" />],
  ['CssVariablesReference (Buttons)', () => <CssVariablesReference category="Buttons" />],
  ['KeyboardReference (Forms)', () => <KeyboardReference category="Forms" />],
  ['TokensReference colors', () => <TokensReference kind="colors" />],
  ['TokensReference static', () => <TokensReference kind="static" />],
  ['TokensReference density', () => <TokensReference kind="density" />],
  ['ContrastReference', () => <ContrastReference />],
  ['SpecExplorer', () => <SpecExplorer />],
  ['LintRulesReference', () => <LintRulesReference />],
  ['SizeBudgetsReference', () => <SizeBudgetsReference />],
  ['ClientEntries', () => <ClientEntries />],
  ['ManualQaMatrix', () => <ManualQaMatrix />],
];

describe.each(THEMES)('reference components in the %s theme', (theme) => {
  it.each(CASES)('%s has zero axe violations', async (_name, make) => {
    const { container } = render(
      <main data-theme={theme}>
        <h1>Reference</h1>
        <h2>Section</h2>
        {make()}
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
