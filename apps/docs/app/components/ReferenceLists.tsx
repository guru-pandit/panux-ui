import Link from 'fumadocs-core/link';
import type { ReactNode } from 'react';
import {
  componentsWith,
  referenceData,
  type ReferenceCategoryField,
  type ReferenceComponent,
} from '../../lib/referenceData';
import { DocsTable } from './mdxElements';
import styles from './Reference.module.css';

/*
 * Server components for the derived reference pages (data attributes, CSS
 * variables, keyboard). Each renders what `.generated/reference-data.json` holds
 * for one registry category: one `###` heading per component and one table. No
 * client JavaScript. The MDX page supplies the `##` category headings and
 * app/docsIa.test.ts requires them to equal the categories that have data.
 */

/** Turns single-backtick spans in a generated description into `<code>`; other text stays text (no HTML is ever injected). */
export function Inline({ text }: { text: string }): ReactNode {
  return text.split(/`([^`]+)`/).map((part, index) => (index % 2 === 1 ? <code key={index}>{part}</code> : part));
}

type NoteKind = 'dataAttributes' | 'cssVariables' | 'keyboard' | 'tokens' | 'contrast' | 'lintRules' | 'sizeBudgets' | 'spec';

/**
 * The pillar each derived page serves and the observable a reader can check on it
 * (`identity.md`, Differentiation checklist item 1), written as one sentence.
 */
export const NOTE_PILLAR: Record<NoteKind, string> = {
  dataAttributes: 'This page serves the pillar that styling is documented CSS variables and `data-*` attributes only. The observable is the attribute on the rendered element, which a browser inspector shows.',
  cssVariables: 'This page serves the pillar that styling is documented CSS variables and `data-*` attributes only. The observable is the variable in the computed style of the part, which resolves to its default and follows an override.',
  keyboard: 'This page serves the pillar of a contract that tools can check. The observable is the keyboard entry in `panux.spec.json`, which the interaction tests of the component press.',
  tokens: 'This page serves the pillar that defaults adapt to context. The observable is the resolved value of a token under `data-theme` light, dark and contrast.',
  contrast: 'This page serves the pillar that defaults adapt to context. The observable is the ratio of each pairing, recomputed from the built stylesheet, and the site build fails when one is under its threshold.',
  lintRules: 'This page serves the pillar of a contract that tools can check. The observable is the message id a rule reports on a file, listed with each rule.',
  sizeBudgets: 'This page serves the pillar of a contract that tools can check. The observable is the budget in bytes that the size check holds each built file to.',
  spec: 'This page serves the pillar of a contract that tools can check. The observable is the file itself: `/panux.spec.json` serves the same data this page shows.',
};

const NOTE_SOURCE: Record<NoteKind, () => { what: string; from: string }> = {
  dataAttributes: () => ({
    what: `${referenceData.counts.dataAttributes} data attributes on ${referenceData.components.filter((c) => c.dataAttributes.length > 0).length} components`,
    from: 'the component spec (apps/docs/.generated/panux.spec.json)',
  }),
  cssVariables: () => ({
    what: `${referenceData.counts.cssVariables} component CSS variables on ${referenceData.components.filter((c) => c.cssVariables.length > 0).length} components`,
    from: 'the component spec (apps/docs/.generated/panux.spec.json)',
  }),
  keyboard: () => ({
    what: `${referenceData.counts.keyboardEntries} keyboard entries on ${referenceData.components.filter((c) => c.keyboard.length > 0).length} components`,
    from: 'the component spec (apps/docs/.generated/panux.spec.json)',
  }),
  tokens: () => ({
    what: `${referenceData.counts.colorTokens} color tokens and ${referenceData.counts.staticTokens} other tokens`,
    from: 'the built token stylesheet (packages/tokens/dist/index.css) and the token contract',
  }),
  contrast: () => ({
    what: `${referenceData.counts.contrastPairs} pairings in three themes`,
    from: 'the built token stylesheet (packages/tokens/dist/index.css) and the pairing list in apps/docs/lib/contrast-pairs.json',
  }),
  lintRules: () => ({
    what: `${referenceData.counts.lintRules} rules`,
    from: 'the built plugin (packages/eslint-plugin/dist) and its rule documents (packages/eslint-plugin/docs/rules)',
  }),
  sizeBudgets: () => ({
    what: `${referenceData.counts.sizeBudgetEntries} entries`,
    from: 'packages/react/size-budgets.json (budgets, not measured sizes)',
  }),
  spec: () => ({
    what: `${referenceData.counts.components} components`,
    from: 'the component spec (apps/docs/.generated/panux.spec.json)',
  }),
};

/**
 * One line saying where a derived page's tables come from, with the count read
 * from the same file: "Generated at build from ..., N things". It is a note, not
 * a status: it says the tables are not typed by hand.
 */
export function DerivedNote({ of }: { of: NoteKind }) {
  const { what, from } = NOTE_SOURCE[of]();
  return (
    <div className={`not-prose ${styles.note}`}>
      <p>
        <span className={styles.noteLabel}>Generated at build</span> from {from}: {what}. The tables
        and counts are read from those files, so they cannot disagree with them.
      </p>
      <p>
        <Inline text={NOTE_PILLAR[of]} />
      </p>
    </div>
  );
}

function ComponentHeading({ component }: { component: ReferenceComponent }) {
  return (
    <h3 id={component.slug} className={styles.componentHeading}>
      <Link href={component.docsPath}>{component.name}</Link>
    </h3>
  );
}

function CategoryLists({
  category,
  field,
  render,
}: {
  category: string;
  field: ReferenceCategoryField;
  render: (component: ReferenceComponent) => ReactNode;
}) {
  const components = componentsWith(category, field);
  if (components.length === 0) return <p className={styles.empty}>No component in {category} has any.</p>;
  return (
    <>
      {components.map((component) => (
        <div key={component.slug}>
          <ComponentHeading component={component} />
          {render(component)}
        </div>
      ))}
    </>
  );
}

/** The data attributes each component of a category renders, from the spec. */
export function DataAttributesReference({ category }: { category: string }) {
  return (
    <CategoryLists
      category={category}
      field="dataAttributes"
      render={(component) => (
        <DocsTable label={`${component.name} data attributes`}>
          <thead>
            <tr>
              <th>Attribute</th>
              <th>Part</th>
              <th>Values</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {component.dataAttributes.map((attribute, index) => (
              <tr key={`${attribute.part}-${attribute.name}-${index}`}>
                <td>
                  <code>{attribute.name}</code>
                </td>
                <td>{attribute.part}</td>
                <td>
                  {attribute.values && attribute.values.length > 0
                    ? attribute.values.map((value, i) => (
                        <span key={value}>
                          {i > 0 ? ' ' : ''}
                          <code>{value}</code>
                        </span>
                      ))
                    : 'present or absent'}
                </td>
                <td>
                  <Inline text={attribute.description} />
                </td>
              </tr>
            ))}
          </tbody>
        </DocsTable>
      )}
    />
  );
}

/** The component-tier CSS variables each component of a category reads, with their defaults, from the spec. */
export function CssVariablesReference({ category }: { category: string }) {
  return (
    <CategoryLists
      category={category}
      field="cssVariables"
      render={(component) => (
        <DocsTable label={`${component.name} CSS variables`}>
          <thead>
            <tr>
              <th>Variable</th>
              <th>Part</th>
              <th>Default</th>
            </tr>
          </thead>
          <tbody>
            {component.cssVariables.map((variable, index) => (
              <tr key={`${variable.part}-${variable.name}-${index}`}>
                <td>
                  <code>{variable.name}</code>
                </td>
                <td>{variable.part}</td>
                <td>
                  <code>{variable.default}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </DocsTable>
      )}
    />
  );
}

/** The keyboard map each component of a category documents, from the spec. */
export function KeyboardReference({ category }: { category: string }) {
  return (
    <CategoryLists
      category={category}
      field="keyboard"
      render={(component) => (
        <DocsTable label={`${component.name} keyboard`}>
          <thead>
            <tr>
              <th>Keys</th>
              <th>Part</th>
              <th>What happens</th>
            </tr>
          </thead>
          <tbody>
            {component.keyboard.map((entry, index) => (
              <tr key={`${entry.part}-${entry.keys}-${index}`}>
                <td>
                  <kbd>{entry.keys}</kbd>
                </td>
                <td>{entry.part}</td>
                <td>
                  <Inline text={entry.action} />
                </td>
              </tr>
            ))}
          </tbody>
        </DocsTable>
      )}
    />
  );
}

/**
 * The `@panux-ui/react` entries whose built file starts with `"use client"`, read at
 * build time from the first line of each `dist/*.js` (not from a list typed here), so
 * the Server Components page cannot name an entry that is not one or miss one that is.
 */
export function ClientEntries() {
  return (
    <ul>
      {referenceData.clientEntries.map((entry) => (
        <li key={entry}>
          <code>@panux-ui/react/{entry}</code>
        </li>
      ))}
    </ul>
  );
}
