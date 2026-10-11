// Live demos for prose.mdx. This is deliberately a SERVER module (no
// "use client"): it is the BQ8-2 proof, inside a real Next build, that
// `@panux-ui/react/prose` (and `blockquote`, `code`, `container`, `em`,
// `heading`, `link`, `mark`, `stack`, `text`, which use `asChild` through
// `@panux-ui/core/slot`) can be imported into a Server Component and rendered
// there, `<Prose asChild>` included. `next build` (`pnpm build`) therefore
// proves both the import graph and the prerender: a hook import in a core
// subpath, or a non-null `ref` that `Slot` attaches on the server, fails the
// build. The pin test `serverDemos.test.ts` fails if a directive is added back,
// so the proof cannot be silenced by turning this file into a client module.
// Only `Example` (the preview chrome) is a client component, and only
// serialisable props cross to it. The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs). See .claude/PROGRESS.md (Prose, BQ8-2).
//
// Every gallery sits inside one full-width wrapper (`Stack` or `div`):
// `Prose` is a block-level element capped by `measure`, and `Example`'s preview
// pane is a flex-wrap container that centres its items, so without a full-width
// wrapper each Prose would shrink to its content width instead of filling the
// pane up to its measure.
//
// No demo renders a main landmark, a `figcaption` outside a `figure`, or a link
// inside `<mark>` (a contrast pairing nothing gates). Links never sit inside a
// `data-prose-ignore` island, whose typography is excluded.

import { Blockquote } from '@panux-ui/react/blockquote';
import { Code } from '@panux-ui/react/code';
import { Container } from '@panux-ui/react/container';
import { Em } from '@panux-ui/react/em';
import { Heading } from '@panux-ui/react/heading';
import { Link } from '@panux-ui/react/link';
import { Mark } from '@panux-ui/react/mark';
import { Prose } from '@panux-ui/react/prose';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import { Example } from './Example';
import proseClassNameStyles from './ProseClassNameDemo.module.css';

export function ProseUsageExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <h2>Notes from the migration</h2>
          <p>
            This markup is plain HTML. Prose sets the gap between the blocks, the line length and
            the style of each element.
          </p>
          <ul>
            <li>Paragraphs, headings and lists</li>
            <li>Links, code, quotations and tables</li>
          </ul>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseSizesExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        {(['md', 'lg'] as const).map((size) => (
          <Prose key={size} size={size} className={proseClassNameStyles.panel}>
            <h2>size=&quot;{size}&quot;</h2>
            <p>
              The same markup at both sizes. Body text, the gap between blocks and every heading
              level follow the size.
            </p>
            <ul>
              <li>A list item</li>
              <li>A second list item</li>
            </ul>
          </Prose>
        ))}
      </Stack>
    </Example>
  );
}

export function ProseMeasureExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        {(['narrow', 'default', 'wide', 'none'] as const).map((measure) => (
          <Prose key={measure} measure={measure} className={proseClassNameStyles.guide}>
            <p>
              <strong>measure=&quot;{measure}&quot;</strong>: the dashed outline is the container.
              The cap is a maximum width in characters, and it never centres the container. This
              paragraph is long enough to wrap at every cap, so the line length is easy to compare
              between the four rows, and the last row runs to the edge of the preview.
            </p>
          </Prose>
        ))}
      </Stack>
    </Example>
  );
}

export function ProseEveryElementExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <h1>Heading level 1</h1>
          <h2>Heading level 2</h2>
          <h3>Heading level 3</h3>
          <h4>Heading level 4</h4>
          <h5>Heading level 5</h5>
          <h6>Heading level 6</h6>
          <p>
            A paragraph with a <a href="https://example.com/notes">link</a>,{' '}
            <strong>strong text</strong>, <em>emphasis</em>, <mark>a highlight</mark>, inline{' '}
            <code>code</code>, <kbd>Ctrl</kbd> + <kbd>K</kbd>, H<sub>2</sub>O, x<sup>2</sup> and{' '}
            <small>small print</small>.
          </p>
          <pre tabIndex={0}>
            <code>{`const answer = 42;\nconsole.log(answer);`}</code>
          </pre>
          <blockquote>
            <p>A quotation is set off by a rule along its inline-start edge.</p>
          </blockquote>
          <figure>
            <img
              src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='120' viewBox='0 0 320 120'%3E%3Crect width='320' height='120' fill='%23c7d2fe'/%3E%3Ccircle cx='60' cy='60' r='30' fill='%236366f1'/%3E%3C/svg%3E"
              width={320}
              height={120}
              alt="A pale blue panel with one dark blue circle"
            />
            <figcaption>A figure caption, below its image.</figcaption>
          </figure>
          <ul>
            <li>An unordered list item</li>
            <li>A second unordered list item</li>
          </ul>
          <ol>
            <li>An ordered list item</li>
            <li>A second ordered list item</li>
          </ol>
          <dl>
            <dt>A term</dt>
            <dd>Its description.</dd>
            <dt>Another term</dt>
            <dd>Its description.</dd>
          </dl>
          <hr />
          <table>
            <caption>A table with a caption, below it</caption>
            <thead>
              <tr>
                <th scope="col">Element</th>
                <th scope="col">Styled</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>table</td>
                <td>Yes</td>
              </tr>
              <tr>
                <td>caption</td>
                <td>Yes</td>
              </tr>
            </tbody>
          </table>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseNestedListsExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <ul>
            <li>
              Level one
              <ul>
                <li>
                  Level two
                  <ul>
                    <li>Level three</li>
                  </ul>
                </li>
              </ul>
            </li>
            <li>A second item at level one</li>
          </ul>
          <ol>
            <li>
              Step one
              <ol>
                <li>
                  Step one, part one
                  <ol>
                    <li>Step one, part one, detail</li>
                  </ol>
                </li>
              </ol>
            </li>
            <li>Step two</li>
          </ol>
          <ul>
            <li>
              A bullet with numbered steps
              <ol>
                <li>First step</li>
                <li>Second step</li>
              </ol>
            </li>
          </ul>
          <ol type="A" style={{ listStyleType: 'upper-alpha' }}>
            <li>A typed list with type=&quot;A&quot;</li>
            <li>Its second item</li>
          </ol>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseCodeBlocksExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <p>
            Inline code, <code>npm run build</code>, sits inside a sentence and inherits its size.
          </p>
          <pre>
            <code>{`function greet(name) {\n  return 'Hello, ' + name;\n}`}</code>
          </pre>
          <pre tabIndex={0}>
            <code>
              {`const longLine = 'A line this long does not wrap; the block scrolls sideways instead, and it takes tabindex 0 so a keyboard can scroll it.';`}
            </code>
          </pre>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseTablesExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <table>
            <caption>Sizes and their body text</caption>
            <thead>
              <tr>
                <th scope="col">Size</th>
                <th scope="col">Body text</th>
                <th scope="col">Heading 1</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>md</td>
                <td>md step</td>
                <td>4xl step</td>
              </tr>
              <tr>
                <td>lg</td>
                <td>lg step</td>
                <td>5xl step</td>
              </tr>
            </tbody>
          </table>
          <table>
            <tbody>
              <tr>
                <th scope="row">Row header</th>
                <td>A table without a caption or a header row.</td>
              </tr>
            </tbody>
          </table>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseQuotesExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <blockquote>
            <p>A raw blockquote, styled by Prose.</p>
          </blockquote>
          <Blockquote.Root>
            <Blockquote.Content>
              <p>A Blockquote.Root, which keeps its own styling and its caption.</p>
            </Blockquote.Content>
            <Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>
          </Blockquote.Root>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseWithPanuxComponentsExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <Heading level={2} size="lg">
            A Heading component
          </Heading>
          <h2>A raw h2</h2>
          <Text as="p">
            A Text paragraph with a <Link href="https://example.com/notes">Link</Link>,{' '}
            <Code>Code</Code>, <Mark>Mark</Mark> and <Em>Em</Em>.
          </Text>
          <p>
            A raw paragraph with a <a href="https://example.com/notes">link</a>, <code>code</code>,{' '}
            <mark>mark</mark> and <em>em</em>.
          </p>
          <Blockquote.Root variant="subtle">
            <Blockquote.Content>
              <p>A Blockquote component between raw elements.</p>
            </Blockquote.Content>
            <Blockquote.Caption>Example Author</Blockquote.Caption>
          </Blockquote.Root>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseOptingOutExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <h2>Styled by Prose</h2>
          <p>This paragraph is styled. The dashed box below is an island.</p>
          <div
            data-prose-ignore
            style={{
              border: '1px dashed var(--panux-border-default)',
              padding: 'var(--panux-space-3)',
            }}
          >
            <h3>Excluded from Prose</h3>
            <p>Nothing inside this element receives Prose typography.</p>
            <ul>
              <li>Not a Prose list</li>
            </ul>
          </div>
          <p>This paragraph is styled again, and the island still sits in the spacing.</p>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseRightToLeftExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        <div dir="ltr">
          <Prose dir="ltr" lang="en" className={proseClassNameStyles.panel}>
            <h2>Pinned left to right</h2>
            <p>The list indent, the quotation rule and table cells start on the left.</p>
            <ul>
              <li>A list item</li>
            </ul>
            <blockquote>
              <p>A quotation.</p>
            </blockquote>
            <pre dir="ltr">
              <code>{`const dir = 'ltr';`}</code>
            </pre>
          </Prose>
        </div>
        <div dir="rtl">
          <Prose dir="rtl" lang="ar" className={proseClassNameStyles.panel}>
            <h2>من اليمين إلى اليسار</h2>
            <p>يبدأ تباعد القائمة وخط الاقتباس وخلايا الجدول من اليمين.</p>
            <ul>
              <li>عنصر في قائمة</li>
            </ul>
            <blockquote>
              <p>اقتباس.</p>
            </blockquote>
            <pre dir="ltr">
              <code>{`const dir = 'rtl';`}</code>
            </pre>
          </Prose>
        </div>
        <Prose className={proseClassNameStyles.panel}>
          <h2>Follows the RTL preview toggle</h2>
          <p>No dir is set here, so this block flips with the toggle in the sidebar.</p>
          <ul>
            <li>A list item</li>
          </ul>
          <blockquote>
            <p>A quotation.</p>
          </blockquote>
        </Prose>
      </Stack>
    </Example>
  );
}

export function ProseAsAnotherElementExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        <Prose as="article" className={proseClassNameStyles.panel}>
          <h2>as=&quot;article&quot;</h2>
          <p>A self-contained piece, rendered as an article element.</p>
        </Prose>
        <Prose as="section" className={proseClassNameStyles.panel}>
          <h2>as=&quot;section&quot;</h2>
          <p>A thematic section, rendered as a section element.</p>
        </Prose>
        <Prose asChild>
          <article className={proseClassNameStyles.panel}>
            <h2>asChild on an article</h2>
            <p>Prose renders onto this article and merges its class with the child&apos;s own.</p>
          </article>
        </Prose>
      </Stack>
    </Example>
  );
}

export function ProseContainerCompositionExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Container size="md">
          <Prose measure="none">
            <h2>Prose in a Container</h2>
            <p>
              Container sets the page width and the gutters. Prose sets the rhythm and the line
              length inside it. Use measure=&quot;none&quot; when the Container already caps the
              width.
            </p>
            <ul>
              <li>Container places the content</li>
              <li>Prose styles it</li>
            </ul>
          </Prose>
        </Container>
      </div>
    </Example>
  );
}

export function ProseArticleCompositionExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose as="article">
          <Heading level={2} size="xl">
            Release notes
          </Heading>
          <Text as="p" colorScheme="muted">
            A Heading and a Text paragraph, rendered by React, followed by markup that came from
            elsewhere.
          </Text>
          <h3>What changed</h3>
          <p>
            The migration took an afternoon. Read the <a href="https://example.com/notes">notes</a>{' '}
            for the details.
          </p>
          <ul>
            <li>Raw list item one</li>
            <li>Raw list item two</li>
          </ul>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseClassNameStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose className={proseClassNameStyles.panel}>
          <h2>A className on Prose</h2>
          <p>This panel is a consumer class on the Prose root.</p>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseVariablesStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose
          style={
            {
              '--panux-prose-color': 'var(--panux-fg-muted)',
              '--panux-prose-flow-space': 'var(--panux-space-6)',
              '--panux-prose-heading-space': 'var(--panux-space-10)',
              '--panux-prose-list-indent': 'var(--panux-space-10)',
              '--panux-prose-h2-font-size': 'var(--panux-font-size-xl)',
            } as CSSProperties
          }
        >
          <h2>Variables on one instance</h2>
          <p>The colour, the gaps, the list indent and the h2 size are set in a style object.</p>
          <ul>
            <li>A list item</li>
          </ul>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseChildSpacingStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <p>The first paragraph.</p>
          <p>The second paragraph, at the usual gap.</p>
          <p style={{ '--panux-prose-flow-space': 'var(--panux-space-10)' } as CSSProperties}>
            The third paragraph, with a larger gap above it.
          </p>
        </Prose>
      </div>
    </Example>
  );
}

export function ProseNotProseStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose className="not-prose">
          <h2>not-prose on the Prose root</h2>
          <p>This page&apos;s Tailwind Typography rules skip the whole subtree.</p>
        </Prose>
      </div>
    </Example>
  );
}
