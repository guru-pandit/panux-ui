import Link from 'fumadocs-core/link';
import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc';
import type { ReactNode } from 'react';
import spec from '../../.generated/panux.spec.json';
import { panuxShikiDark, panuxShikiLight } from '../../lib/shiki-theme';
import { referenceData, type LintRule, type SizeBudget } from '../../lib/referenceData';
import { Inline } from './ReferenceLists';
import { DocsTable } from './mdxElements';
import styles from './Reference.module.css';

/*
 * Server components for the Contract section's reference pages: the spec
 * explorer, the lint rules and the size budgets. No client JavaScript: the
 * explorer and the rule documents are native `<details>` elements, so they open
 * and close with the keyboard and need no script.
 */

// ---------------------------------------------------------------- Spec explorer

interface SpecProp {
  type: string;
  default: string | null;
  required: boolean;
  description: string | null;
}

interface SpecPart {
  name: string;
  exportName: string;
  element: string | null;
  props: Record<string, SpecProp>;
}

export interface SpecComponent {
  name: string;
  slug: string;
  category: string | null;
  subpath: string;
  status: string | null;
  docsPath: string;
  description: string;
  parts: SpecPart[];
  dataAttributes?: Array<{ name: string }>;
  cssVariables?: Array<{ name: string }>;
  keyboard?: Array<{ keys: string }>;
  lintRules?: string[];
  composes?: string[];
}

const specComponents = (spec as unknown as { components: SpecComponent[] }).components;

/** The number of props a component's parts declare, counted across parts. */
function propCount(component: SpecComponent): number {
  return component.parts.reduce((total, part) => total + Object.keys(part.props).length, 0);
}

function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function SpecComponentDetails({ component }: { component: SpecComponent }) {
  const dataAttributes = component.dataAttributes?.length ?? 0;
  const cssVariables = component.cssVariables?.length ?? 0;
  const keyboard = component.keyboard?.length ?? 0;
  return (
    <details id={`spec-${component.slug}`} className={styles.disclosure}>
      <summary>
        <h3 className={styles.summaryName}>{component.name}</h3>
        <span className={styles.summaryMeta}>
          {plural(component.parts.length, 'part')}, {plural(propCount(component), 'prop')},{' '}
          {plural(dataAttributes, 'data attribute')}, {plural(cssVariables, 'CSS variable')}
        </span>
      </summary>
      <div className={styles.disclosureBody}>
        <p>
          <Inline text={component.description} />
        </p>
        <dl className={styles.facts}>
          <dt>Page</dt>
          <dd>
            <Link href={component.docsPath}>{component.name}</Link>
          </dd>
          <dt>Import</dt>
          <dd>
            <code>@panux-ui/react/{component.subpath}</code>
          </dd>
          <dt>Status</dt>
          <dd>{component.status ?? 'not set'}</dd>
          {component.composes && component.composes.length > 0 ? (
            <>
              <dt>Composes</dt>
              <dd>{component.composes.join(', ')}</dd>
            </>
          ) : null}
          <dt>Keyboard</dt>
          <dd>{keyboard > 0 ? plural(keyboard, 'entry', 'entries') : 'native behavior, none documented'}</dd>
          <dt>Lint rules</dt>
          <dd>
            {component.lintRules && component.lintRules.length > 0
              ? component.lintRules.map((id, index) => (
                  <span key={id}>
                    {index > 0 ? ', ' : ''}
                    <code>{id}</code>
                  </span>
                ))
              : 'none cover it'}
          </dd>
        </dl>
        {component.parts.map((part) => {
          const props = Object.entries(part.props);
          return (
            <div key={part.exportName}>
              <h4 className={styles.partHeading}>
                <code>{part.exportName}</code>
                {part.element ? <span className={styles.summaryMeta}> renders {`<${part.element}>`}</span> : null}
              </h4>
              {props.length === 0 ? (
                <p className={styles.empty}>No props of its own beyond the DOM props of its element.</p>
              ) : (
                <DocsTable label={`${component.name} ${part.name} props`}>
                  <thead>
                    <tr>
                      <th>Prop</th>
                      <th>Type</th>
                      <th>Default</th>
                    </tr>
                  </thead>
                  <tbody>
                    {props.map(([name, prop]) => (
                      <tr key={name}>
                        <td>
                          <code>
                            {name}
                            {prop.required ? '' : '?'}
                          </code>
                        </td>
                        <td>
                          <code className={styles.mono}>{prop.type}</code>
                        </td>
                        <td>{prop.default === null ? 'none' : <code>{prop.default}</code>}</td>
                      </tr>
                    ))}
                  </tbody>
                </DocsTable>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}

/**
 * Every component in the machine-readable spec as a native disclosure: its
 * parts, props, and counts of data attributes and CSS variables, read from the
 * same file `/panux.spec.json` serves.
 */
export function SpecExplorer() {
  return (
    <div>
      {specComponents.map((component) => (
        <SpecComponentDetails key={component.slug} component={component} />
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Lint rules

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'list'; items: string[] };

/**
 * Splits a rule document into blocks. The documents use only headings, paragraphs,
 * fenced code, flat bullet lists, inline code and links, so this is all it reads;
 * anything else would show as plain paragraph text rather than disappear.
 */
export function parseRuleMarkdown(markdown: string): Block[] {
  const blocks: Block[] = [];
  const lines = markdown.split(/\r?\n/);
  let i = 0;
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
    paragraph = [];
  };
  while (i < lines.length) {
    const line = lines[i]!;
    const fence = /^```(\S*)\s*$/.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i]!)) {
        code.push(lines[i]!);
        i += 1;
      }
      blocks.push({ type: 'code', lang: fence[1] || 'text', code: code.join('\n') });
      i += 1;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ type: 'heading', level: heading[1]!.length, text: heading[2]! });
    } else if (/^[-*]\s+/.test(line)) {
      flush();
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]!)) {
        items.push(lines[i]!.replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', items });
      continue;
    } else if (line.trim() === '') {
      flush();
    } else {
      paragraph.push(line.trim());
    }
    i += 1;
  }
  flush();
  return blocks;
}

/** The lowercase, hyphenated id a heading text gets (GitHub style: code ticks and punctuation dropped). */
export function headingSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^a-z0-9 _-]/g, '')
    .trim()
    .replace(/ /g, '-');
}

/**
 * The href a rule document's link may use, or `null` when the link must render as plain text.
 * Allowed: a `#anchor` (scoped to the rule so ids stay unique on the page), a site path that
 * starts with `/` but not `//` or `/\`, and an `https://` URL. Everything else, including
 * `javascript:`, `data:`, protocol-relative `//host` and relative paths, is not a link.
 */
export function ruleLinkHref(href: string, scope: string): string | null {
  if (!/^[!-~]+$/.test(href)) return null;
  if (/^#[A-Za-z0-9_-]*$/.test(href)) return `#${scope}-${href.slice(1)}`;
  if (/^\/(?![/\\])/.test(href)) return href;
  if (/^https:\/\/[^/]/.test(href)) return href;
  return null;
}

/** Inline markdown: double and single backtick code, and links (see `ruleLinkHref` for the ones that stay links). */
export function RuleInline({ text, scope }: { text: string; scope: string }): ReactNode {
  const out: ReactNode[] = [];
  const pattern = /``(.+?)``|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    if (match[1] !== undefined) out.push(<code key={key++}>{match[1].trim()}</code>);
    else if (match[2] !== undefined) out.push(<code key={key++}>{match[2]}</code>);
    else {
      const href = ruleLinkHref(match[4]!, scope);
      // Link text may carry its own code span. A link that is not allowed keeps its text, without the anchor.
      out.push(
        href === null ? (
          <span key={key++}>
            <RuleInline text={match[3]!} scope={scope} />
          </span>
        ) : (
          <a key={key++} href={href}>
            <RuleInline text={match[3]!} scope={scope} />
          </a>
        ),
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function RuleDocument({ rule }: { rule: LintRule }) {
  const scope = rule.name;
  const blocks = parseRuleMarkdown(rule.markdown).filter((block, index) => !(index === 0 && block.type === 'heading' && block.level === 1));
  let codeIndex = 0;
  return (
    <div className={styles.ruleDoc}>
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          // The document's `##` and `###` become `h4` and `h5` under the rule's own `###`.
          const Tag = (`h${Math.min(block.level + 2, 6)}` as 'h4' | 'h5' | 'h6');
          return (
            <Tag key={index} id={`${scope}-${headingSlug(block.text)}`}>
              <RuleInline text={block.text} scope={scope} />
            </Tag>
          );
        }
        if (block.type === 'paragraph') {
          return (
            <p key={index}>
              <RuleInline text={block.text} scope={scope} />
            </p>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={index}>
              {block.items.map((item, i) => (
                <li key={i}>
                  <RuleInline text={item} scope={scope} />
                </li>
              ))}
            </ul>
          );
        }
        codeIndex += 1;
        return (
          <ServerCodeBlock
            key={index}
            code={block.code}
            lang={block.lang}
            themes={{ light: panuxShikiLight, dark: panuxShikiDark }}
            codeblock={{ viewportProps: { 'aria-label': `${rule.id} example ${codeIndex}` } }}
          />
        );
      })}
    </div>
  );
}

const componentsBySlug = new Map(referenceData.components.map((c) => [c.slug, c]));

/**
 * The lint rules of the built `@panux-ui/eslint-plugin`, each with the rule's own
 * document below a disclosure. The plugin is built in this repository and is not
 * published yet.
 */
export function LintRulesReference() {
  return (
    <div>
      {referenceData.lintRules.map((rule) => (
        <div key={rule.id}>
          <h3 id={rule.name} className={styles.componentHeading}>
            <code>{rule.id}</code>
          </h3>
          <p>
            <Inline text={rule.description} />
          </p>
          <dl className={styles.facts}>
            <dt>Recommended</dt>
            <dd>
              <code>{rule.recommended}</code> in <code>panux.configs.recommended</code>
            </dd>
            <dt>Type</dt>
            <dd>{rule.type}</dd>
            <dt>Covers</dt>
            <dd>
              {rule.components.map((slug, index) => {
                const component = componentsBySlug.get(slug);
                return (
                  <span key={slug}>
                    {index > 0 ? ', ' : ''}
                    {component ? <Link href={component.docsPath}>{component.name}</Link> : slug}
                  </span>
                );
              })}
            </dd>
            <dt>Message ids</dt>
            <dd>
              {rule.messageIds.map((id, index) => (
                <span key={id}>
                  {index > 0 ? ', ' : ''}
                  <code>{id}</code>
                </span>
              ))}
            </dd>
          </dl>
          <details id={`${rule.name}-document`} className={styles.disclosure}>
            <summary>
              <span className={styles.summaryName}>Full documentation of {rule.id}</span>
              <span className={styles.summaryMeta}>examples that are reported and examples that are not</span>
            </summary>
            <div className={styles.disclosureBody}>
              <RuleDocument rule={rule} />
            </div>
          </details>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Size budgets

const BYTES = new Intl.NumberFormat('en-US');

function Budget({ value }: { value: number | null }) {
  return value === null ? <span className={styles.empty}>none</span> : <>{BYTES.format(value)} B</>;
}

/**
 * The size budget of every file in `@panux-ui/react`'s `dist`, from
 * `packages/react/size-budgets.json`. A budget is a ceiling the size check
 * enforces, not what a file weighs today: the page says so and shows no measured
 * size.
 */
export function SizeBudgetsReference() {
  const rows: SizeBudget[] = referenceData.sizeBudgets;
  return (
    <DocsTable label="Size budgets">
      <thead>
        <tr>
          <th>Entry</th>
          <th>JS budget (ESM)</th>
          <th>JS budget (CJS)</th>
          <th>CSS budget</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name}>
            <td>
              <code>{row.name}</code>
            </td>
            <td>
              <Budget value={row.js} />
            </td>
            <td>
              <Budget value={row.cjs} />
            </td>
            <td>
              <Budget value={row.css} />
            </td>
          </tr>
        ))}
      </tbody>
    </DocsTable>
  );
}
