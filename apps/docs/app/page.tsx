import { Button, Heading } from '@panux-ui/react';
import Link from 'next/link';
import { SUBLINE, TAGLINE } from '../scripts/lib/site.mjs';
import { highlightCode } from '../lib/highlight';
import { CopyButton } from './_landing/CopyButton';
import { formatKilobytes, loadFacts, SAMPLE_VARIABLES } from './_landing/facts';
import { FormStateMiniature } from './_landing/FormStateMiniature';
import { LifecycleDemo } from './_landing/LifecycleDemo';
import { SiteFooter } from './_landing/SiteFooter';
import { SiteHeader } from './_landing/SiteHeader';
import styles from './_landing/landing.module.css';

// This page stays a directive-free Server Component that imports from the
// `@panux-ui/react` barrel: it is the fixture for
// `scripts/verify-barrel-server-import.mjs`. Client islands live in
// `app/_landing/` and import react subpaths only, never the barrel.

const INSTALL_COMMAND = 'pnpm add @panux-ui/react @panux-ui/tokens';

const USAGE_SOURCE = `'use client';

import '@panux-ui/tokens/styles.css';
import '@panux-ui/react/styles.css';
import { Button } from '@panux-ui/react/button';

export function SaveButton({ save }: { save: () => Promise<void> }) {
  return (
    <Button
      onAction={save}
      pendingLabel="Saving…"
      successLabel="Saved"
      errorLabel="Save failed"
    >
      Save changes
    </Button>
  );
}`;

/** The four lifecycle states as real Buttons forced through the `state` prop. Inert: they illustrate, they are not controls. */
function LifecycleVisual({ states }: { states: readonly string[] }) {
  return (
    <>
      <ul className={styles.stateList} aria-label="The four lifecycle states">
        {states.map((state) => (
          <li key={state} className={styles.stateItem}>
            <div inert>
              <Button
                size="sm"
                state={state as 'idle' | 'pending' | 'success' | 'error'}
                pendingLabel="Saving…"
                successLabel="Saved"
                errorLabel="Save failed"
              >
                Save
              </Button>
            </div>
            <span className={styles.visualCaption}>{state}</span>
          </li>
        ))}
      </ul>
      <FormStateMiniature />
    </>
  );
}

function ContractVisual({ entryCount }: { entryCount: number }) {
  return (
    <ul className={styles.variableList} aria-label="Generated files">
      <li>
        <code className={styles.variableName}>panux.spec.json</code>
      </li>
      <li>
        <code className={styles.variableName}>llms.txt</code>
      </li>
      <li className={styles.visualCaption}>{entryCount} spec entries, generated at build</li>
    </ul>
  );
}

function StylingVisual() {
  return (
    <ul className={styles.variableList} aria-label="Sample documented CSS variables">
      {SAMPLE_VARIABLES.map((name) => (
        <li key={name}>
          <code className={styles.variableName}>{name}</code>
        </li>
      ))}
    </ul>
  );
}

const DENSITIES = ['compact', 'comfortable'] as const;

/** The same Button under two real `data-density` values: the height follows the density token. */
function ContextVisual() {
  return (
    <ul className={styles.stateList} aria-label="The same button at two densities">
      {DENSITIES.map((density) => (
        <li key={density} className={styles.stateItem}>
          <div data-density={density} inert>
            <Button>Save</Button>
          </div>
          <span className={styles.visualCaption}>{density}</span>
        </li>
      ))}
    </ul>
  );
}

/** "A, B and C" (or "A, B or C") from a list of names. */
function joinNames(names: readonly string[], word: 'and' | 'or' = 'and'): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}`;
}

function CodeBlock({ label, code, html }: { label: string; code: string; html: string }) {
  return (
    <div className={styles.codeBlock}>
      <div className={styles.codeLabel}>
        <span>{label}</span>
        <CopyButton text={code} label={`Copy ${label}`} />
      </div>
      {/* Developer-authored source highlighted at build time by lib/highlight.ts. */}
      <div className={styles.codeBody} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

export default async function HomePage() {
  const facts = loadFacts();
  const [installHtml, usageHtml] = await Promise.all([
    highlightCode(INSTALL_COMMAND, 'bash'),
    highlightCode(USAGE_SOURCE, 'tsx'),
  ]);
  const largest = facts.size.largestBudget;
  const largestSubpath = largest ? largest.file.replace(/^dist\//, '').replace(/\.js$/, '') : null;
  const lintRules = facts.lintRuleNames.join(', ');
  const lifecycleNames = joinNames(facts.lifecycle.components.map((component) => component.name));
  const lifecycleStates = joinNames(facts.lifecycle.states, 'or');
  const lifecycleHasForm = facts.lifecycle.components.some((component) => component.slug === 'form');
  const validationNames = joinNames(facts.validation.components.map((component) => component.name));

  const pillars = [
    {
      number: '01',
      title: 'Lifecycle',
      claim:
        'Async work is a lifecycle, not a boolean. A handler named onAction may return a promise, and its outcome drives one data-state value, aria-busy and a polite announcement.',
      evidence:
        `${lifecycleNames}: onAction sets data-state to ${lifecycleStates}.` +
        (validationNames
          ? ` Validity is data-invalid on ${validationNames}, and a Field owns it for its control.`
          : '') +
        (lifecycleHasForm
          ? " A Form runs its fields' validation before onAction, and its Form.Submit button shows the same lifecycle."
          : ''),
      visual: <LifecycleVisual states={facts.lifecycle.states} />,
    },
    {
      number: '02',
      title: 'Contract',
      claim:
        'Props, parts, data attributes, CSS variables and keyboard maps are generated into one machine-readable spec that tools can read.',
      evidence: `panux.spec.json and llms.txt are generated at build: ${facts.specEntryCount} entries. The ESLint plugin (${lintRules}) ships in the repo, not yet published.`,
      visual: <ContractVisual entryCount={facts.specEntryCount} />,
    },
    {
      number: '03',
      title: 'Styling',
      claim:
        'Styling is documented CSS variables and data attributes. There is no style-prop surface and no runtime CSS.',
      evidence: `${facts.cssVariableCount} CSS variables and ${facts.dataAttributeCount} data attributes, listed on the component and theming pages.`,
      visual: <StylingVisual />,
    },
    {
      number: '04',
      title: 'Context',
      claim: 'Defaults adapt to where a component is used, without a prop for each case.',
      evidence:
        'Density, a 44 px minimum target on coarse pointers, container size tokens, container queries (an inline Field label stacks in a narrow container), forced colors, a contrast theme and reduced motion.',
      visual: <ContextVisual />,
    },
  ];

  const stats = [
    { label: 'Components documented', value: facts.componentCount },
    { label: 'CSS variables listed', value: facts.cssVariableCount },
    { label: 'Data attributes listed', value: facts.dataAttributeCount },
    { label: 'Files with a size budget', value: facts.size.budgetedFileCount },
  ];

  return (
    <div className={styles.page}>
      <SiteHeader />
      <main className={styles.main}>
        <div className={styles.wrap}>
          <section className={styles.hero} aria-labelledby="hero-title">
            <div className={styles.heroCopy}>
              <Heading level={1} id="hero-title" className={styles.h1}>
                {TAGLINE}
              </Heading>
              <p className={styles.subline}>{SUBLINE}</p>
              <div className={styles.actions}>
                <Button asChild size="lg">
                  <Link href="/docs/get-started">Get started</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/docs/components">Browse components</Link>
                </Button>
              </div>
            </div>
            <div className={styles.heroStage}>
              <span className={styles.blob} aria-hidden="true" />
              <LifecycleDemo />
            </div>
          </section>
        </div>

        <section className={styles.section} aria-labelledby="pillars-title">
          <div className={styles.wrap}>
            <Heading level={2} id="pillars-title" className={styles.sectionTitle}>
              Four things the components agree on
            </Heading>
            <ol className={styles.pillars}>
              {pillars.map((pillar) => (
                <li key={pillar.number} className={styles.pillar}>
                  <div className={styles.pillarCopy}>
                    <span className={styles.pillarNumber}>{pillar.number}</span>
                    <Heading level={3} className={styles.pillarTitle}>
                      {pillar.title}
                    </Heading>
                    <p className={styles.pillarClaim}>{pillar.claim}</p>
                    <p className={styles.pillarEvidence}>{pillar.evidence}</p>
                  </div>
                  <div className={styles.pillarVisual}>{pillar.visual}</div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="inventory-title">
          <div className={styles.wrap}>
            <Heading level={2} id="inventory-title" className={styles.sectionTitle}>
              What ships today
            </Heading>
            <p className={styles.sectionLead}>
              {facts.componentCount} components in {facts.categories.length} categories. Each has a
              docs page with live examples and a props table generated from its TypeScript types.
            </p>
            <dl className={styles.stats}>
              {stats.map((stat) => (
                <div key={stat.label} className={styles.stat}>
                  <dt className={styles.statLabel}>{stat.label}</dt>
                  <dd className={styles.statNumber}>{stat.value}</dd>
                </div>
              ))}
            </dl>
            <div className={styles.tiles}>
              {facts.categories.map((category) => (
                <div
                  key={category.name}
                  className={category.count > 8 ? `${styles.tile} ${styles.tileWide}` : styles.tile}
                >
                  <Heading level={3} className={styles.tileTitle}>
                    {category.name}{' '}
                    <span className={styles.tileCount}>{category.count}</span>
                  </Heading>
                  <ul className={styles.chipList}>
                    {category.components.map((component) => (
                      <li key={component.slug}>
                        <Link className={styles.chip} href={component.href}>
                          {component.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            {largest && largestSubpath ? (
              <p className={styles.sizeNote}>
                Every built file has a size budget that <code>pnpm size</code> enforces. The largest
                budget on a component entry is <code>@panux-ui/react/{largestSubpath}</code>, at{' '}
                {formatKilobytes(largest.bytes)} (brotli).
              </p>
            ) : null}
          </div>
        </section>

        <section className={styles.installSection} aria-labelledby="install-title">
          <div className={styles.wrap}>
            <div className={styles.install}>
              <div className={styles.installCopy}>
                <Heading level={2} id="install-title" className={styles.installTitle}>
                  Install and render a button
                </Heading>
                <p className={styles.preRelease}>Pre-release: not on npm yet</p>
                <p className={styles.installText}>
                  The packages are built in the repository and have not been published, so the
                  install command below does not resolve yet. Load both stylesheets, then import a
                  component from its own subpath.
                </p>
                <p className={styles.installText}>
                  <Link className={styles.installLink} href="/docs/get-started">
                    Read the get started guide
                  </Link>
                </p>
              </div>
              <div className={styles.installCode}>
                <CodeBlock label="install command" code={INSTALL_COMMAND} html={installHtml} />
                <CodeBlock label="Button usage" code={USAGE_SOURCE} html={usageHtml} />
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
