import type { ReactNode } from 'react';
import propsTables from '../../.generated/props-tables.json';
import { DocsTable } from './mdxElements';

interface PropEntry {
  type: string;
  required: boolean;
  defaultValue: string | null;
  description: string | null;
}

interface ComponentDoc {
  props: Record<string, PropEntry>;
  description: string | null;
  extendsDomProps?: boolean;
}

const table = propsTables as Record<string, ComponentDoc>;

/**
 * Turns markdown-style inline code spans (a run of text between single
 * backticks) in a description into `<code>` elements. A small parser that
 * returns React nodes, so no HTML string is ever injected; an unmatched
 * backtick stays literal text.
 */
function renderDescription(text: string): ReactNode[] {
  return text
    .split(/(`[^`]+`)/)
    .map((part, index) =>
      part.length > 2 && part.startsWith('`') && part.endsWith('`') ? (
        <code key={index}>{part.slice(1, -1)}</code>
      ) : (
        part
      ),
    );
}

/**
 * Renders a component's props table from apps/docs/.generated/props-tables.json
 * — CLAUDE.md's hard rule "Props tables in docs are auto-generated from
 * TypeScript — never hand-written". Regenerate that file via
 * `node scripts/generate-props-tables.mjs` (wired into `predev`/`prebuild`);
 * never hand-edit it. Columns follow docs-page-pattern.md §3.6: Prop, Default,
 * Type, then the description beside the type. The default cell shows the
 * generator's already-quoted text (JSDoc `@default` first, initializer as the
 * fallback) and an em dash when there is none. The table sits in `DocsTable`'s
 * keyboard-focusable, labelled horizontal scroller (the same wrapper the MDX
 * tables use), so a wide table scrolls inside it instead of being clipped by
 * the page's `overflow-x: clip` at narrow widths.
 */
export function PropsTable({ component }: { component: string }) {
  const doc = table[component];

  if (!doc) {
    return (
      <p role="alert">
        No generated props found for <code>{component}</code>. Run{' '}
        <code>node scripts/generate-props-tables.mjs</code> from <code>apps/docs</code>.
      </p>
    );
  }

  const entries = Object.entries(doc.props);

  return (
    <div>
      <DocsTable>
        <thead>
          <tr>
            <th>Prop</th>
            <th>Default</th>
            <th>Type</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([name, prop]) => (
            <tr key={name}>
              <td>
                <code>
                  {name}
                  {prop.required ? '' : '?'}
                </code>
              </td>
              <td>{prop.defaultValue ? <code>{prop.defaultValue}</code> : '—'}</td>
              <td>
                <code>{prop.type}</code>
              </td>
              <td>{prop.description ? renderDescription(prop.description) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </DocsTable>
      {doc.extendsDomProps ? (
        <p>
          <em>
            Also forwards all standard DOM element props (<code>className</code>, <code>style</code>
            , event handlers, <code>aria-*</code>, <code>data-*</code>, ...) for whichever element
            it renders.
          </em>
        </p>
      ) : null}
    </div>
  );
}
