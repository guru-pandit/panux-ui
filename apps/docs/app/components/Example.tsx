'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { highlightCode, type HighlightLang } from '../../lib/highlight';
import { usePreviewDirection } from '../previewDirection';
import { useDemoSource } from './DemoSourceProvider';
import styles from './Example.module.css';

const tabButtonStyle = (active: boolean): CSSProperties => ({
  padding: '8px 14px',
  fontSize: 13,
  fontWeight: 500,
  border: 'none',
  borderBottom: active ? '2px solid var(--panux-accent-solid)' : '2px solid transparent',
  background: 'transparent',
  color: active ? 'var(--panux-fg-default)' : 'var(--panux-fg-muted)',
  cursor: 'pointer',
});

/**
 * Chakra-UI-style Preview/Code example block: live rendered output by
 * default, a Code tab showing the exact source, and a copy button — the
 * house standard for every component doc page's examples, not just a
 * one-off. See .claude/context/architecture.md §Every Component Page Must
 * Contain and design-system.md.
 *
 * Takes no `code` prop — the Code tab's source is machine-extracted from the
 * demo's own real JSX at build time (`scripts/generate-demo-source.mjs`) and
 * delivered via `DemoSourceProvider`/`useDemoSource()`, so it is
 * structurally impossible for the Code tab to drift from what the Preview
 * tab renders. See `.claude/context/docs-page-pattern.md` §4.
 *
 * The preview pane follows the docs "RTL preview" toggle (`dir` from
 * `usePreviewDirection()`, plus `data-docs-preview-pane` for the pre-hydration
 * CSS bridge). The toolbar and the Code panel are SIBLINGS of the pane, never
 * descendants, and carry an explicit `dir="ltr"`: source code and the tab
 * controls never flip. The root sets the Panux foreground so previews inherit
 * a colour that is contrast-proven against `--panux-bg-canvas`.
 */
export function Example({
  lang = 'tsx',
  children,
}: {
  /** Language for syntax highlighting. @default 'tsx' */
  lang?: HighlightLang;
  children: ReactNode;
}) {
  const source = useDemoSource();
  const direction = usePreviewDirection();
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const [copied, setCopied] = useState(false);
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    if (source === null) return;
    let cancelled = false;
    setHtml(null);
    highlightCode(source, lang).then((result) => {
      if (!cancelled) setHtml(result);
    });
    return () => {
      cancelled = true;
    };
  }, [source, lang]);

  const handleCopy = async () => {
    if (source === null) return;
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard API unavailable (e.g. insecure context) — no-op, not worth surfacing an error for
    }
  };

  return (
    <div
      // `not-prose` (Fumadocs/Tailwind Typography's own escape hatch — see
      // the "shiki ... not-prose ..." class Fumadocs puts on its own code
      // blocks) opts the whole example out of the MDX article's prose
      // typography reset. Without it, `.prose h1/h2/.../p` rules override
      // every Heading/Text recipe variant (size/weight/color) rendered
      // inside a doc page's live preview — every value looked identical
      // regardless of which variant was passed.
      className={`not-prose ${styles.root}`}
      style={{
        border: '1px solid var(--panux-border-default)',
        borderRadius: 'var(--panux-radius-md)',
        overflow: 'hidden',
        margin: '16px 0',
        background: 'var(--panux-bg-canvas)',
      }}
    >
      <div
        dir="ltr"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--panux-border-default)',
          background: 'var(--panux-bg-subtle)',
        }}
      >
        <div style={{ display: 'flex' }}>
          <button type="button" onClick={() => setTab('preview')} aria-pressed={tab === 'preview'} style={tabButtonStyle(tab === 'preview')}>
            Preview
          </button>
          <button type="button" onClick={() => setTab('code')} aria-pressed={tab === 'code'} style={tabButtonStyle(tab === 'code')}>
            Code
          </button>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          disabled={source === null}
          style={{
            marginRight: 8,
            padding: '4px 10px',
            fontSize: 12,
            borderRadius: 'var(--panux-radius-sm)',
            border: '1px solid var(--panux-border-default)',
            background: 'var(--panux-bg-canvas)',
            color: 'var(--panux-fg-muted)',
            cursor: source === null ? 'not-allowed' : 'pointer',
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {tab === 'preview' ? (
        <div
          dir={direction}
          data-docs-preview-pane=""
          style={{
            padding: 24,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 16,
            alignItems: 'center',
          }}
        >
          {children}
        </div>
      ) : source === null ? (
        // No `DemoSourceProvider` in the tree, or it was wired with an empty
        // string — a visible failure, never a silently empty Code tab. This
        // should only happen if a demo's build-time extraction was skipped
        // (see scripts/generate-demo-source.mjs), which the generator itself
        // treats as a hard build error — this is the runtime backstop.
        <p role="alert" dir="ltr" style={{ margin: 0, padding: 16, fontSize: 13, color: 'var(--panux-danger-text)' }}>
          No source available for this example. Run{' '}
          <code>node scripts/generate-demo-source.mjs</code> from <code>apps/docs</code>.
        </p>
      ) : html ? (
        // `html` is Shiki's own sanitized output for a build-time-extracted
        // source string (see scripts/generate-demo-source.mjs) — never
        // consumer/user input. See .claude/context/security-baseline.md.
        // Scrollable, so it must be keyboard-reachable (axe
        // `scrollable-region-focusable`); a labelled group, not a landmark,
        // since every Example on a page would otherwise need a unique name.
        <div
          dir="ltr"
          tabIndex={0}
          role="group"
          aria-label="Source code"
          className={styles.code}
          style={{ margin: 0, padding: 16, overflow: 'auto', fontSize: 13 }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre
          dir="ltr"
          tabIndex={0}
          role="group"
          aria-label="Source code"
          className={styles.code}
          style={{
            margin: 0,
            padding: 16,
            overflow: 'auto',
            background: 'var(--panux-bg-subtle)',
            fontSize: 13,
            fontFamily: 'var(--panux-font-family-mono)',
          }}
        >
          <code>{source}</code>
        </pre>
      )}
    </div>
  );
}
