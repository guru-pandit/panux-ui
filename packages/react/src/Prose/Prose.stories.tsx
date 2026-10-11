import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties, ReactNode } from 'react';
import { Blockquote } from '../Blockquote/Blockquote';
import { Code } from '../Code/Code';
import { Heading } from '../Heading/Heading';
import { Link } from '../Link/Link';
import { Mark } from '../Mark/Mark';
import { Text } from '../Text/Text';
import { Prose } from './Prose';

/**
 * Storybook has no Tailwind preflight, so these stories are the reference
 * rendering of `Prose`: every property the browser would otherwise decide
 * (margins, list markers, table borders) is declared by `Prose` itself.
 */
const meta: Meta<typeof Prose> = {
  title: 'PanuxUI/Typography/Prose',
  component: Prose,
  argTypes: {
    size: { control: 'radio', options: ['md', 'lg'] },
    measure: { control: 'select', options: ['narrow', 'default', 'wide', 'none'] },
    as: { control: 'radio', options: ['div', 'article', 'section'] },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Prose>;

const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 32 };
const frame: CSSProperties = { outline: '1px dashed currentColor', padding: 12 };

const intro = (
  <p>
    Prose styles the raw HTML inside it: the markup that comes out of MDX, markdown or a CMS and
    that you do not render yourself. It sets the spacing between blocks and the line length, and
    leaves everything else alone.
  </p>
);

const everyElement = (
  <>
    <h1>Heading level one</h1>
    {intro}
    <h2>Heading level two</h2>
    <p>
      A paragraph with a <a href="#links">link</a>, <strong>strong text</strong>,{' '}
      <b>bold text</b>, <em>emphasis</em>, <mark>a marked phrase</mark>, <code>inline code</code>,{' '}
      <kbd>Ctrl</kbd> + <kbd>K</kbd>, <small>small print</small>, H<sub>2</sub>O and E = mc
      <sup>2</sup>.
    </p>
    <h3>Heading level three</h3>
    <ul>
      <li>An unordered item</li>
      <li>
        Another, with a nested list
        <ul>
          <li>Second level</li>
        </ul>
      </li>
    </ul>
    <h4>Heading level four</h4>
    <ol>
      <li>An ordered item</li>
      <li>Another one</li>
    </ol>
    <h5>Heading level five</h5>
    <blockquote>
      <p>A raw blockquote, with the shared muted rule.</p>
    </blockquote>
    <h6>Heading level six</h6>
    <pre tabIndex={0}>
      <code>{`const answer = 42;\nconsole.log(answer);`}</code>
    </pre>
    <figure>
      <img
        alt="A grey placeholder"
        width={640}
        height={160}
        src="data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='160'%3E%3Crect width='640' height='160' fill='%23d4d4d4'/%3E%3C/svg%3E"
      />
      <figcaption>A figure with a caption</figcaption>
    </figure>
    <dl>
      <dt>Term</dt>
      <dd>Its definition, indented like a list item.</dd>
      <dt>Another term</dt>
      <dd>Another definition.</dd>
    </dl>
    <hr />
    <table>
      <caption>A minimal table</caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Role</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Prose</th>
          <td>Container</td>
        </tr>
      </tbody>
    </table>
  </>
);

export const Default: Story = {
  render: (args) => <Prose {...args}>{everyElement}</Prose>,
};

/** Every element the component styles, in one document. */
export const EveryElement: Story = {
  name: 'Every Element',
  render: () => <Prose>{everyElement}</Prose>,
};

/** Both sizes side by side. The lg size raises the body text, the spacing and every heading level one step. */
export const Sizes: Story = {
  render: () => (
    <div style={column}>
      {(['md', 'lg'] as const).map((size) => (
        <div key={size} style={frame}>
          <Prose size={size} measure="none">
            <h2>size {size}</h2>
            {intro}
            <h3>A subheading</h3>
            <p>
              Body text and a <a href="#x">link</a>, then a list.
            </p>
            <ul>
              <li>First</li>
              <li>Second</li>
            </ul>
          </Prose>
        </div>
      ))}
    </div>
  ),
};

/** The four measures on the same long paragraph, each frame shown with its own cap. */
export const Measure: Story = {
  render: () => (
    <div style={column}>
      {(['narrow', 'default', 'wide', 'none'] as const).map((measure) => (
        <div key={measure} style={frame}>
          <Prose measure={measure}>
            <h3>measure {measure}</h3>
            <p>
              The quick brown fox jumps over the lazy dog and keeps on running through the
              meadow, past the river and the old mill, until the line has to wrap somewhere.
              The quick brown fox jumps over the lazy dog and keeps on running through the
              meadow, past the river and the old mill, until the line has to wrap somewhere.
            </p>
          </Prose>
        </div>
      ))}
    </div>
  ),
};

/** Three levels of nested unordered and ordered lists, with paragraphs inside items. */
export const NestedLists: Story = {
  name: 'Nested Lists',
  render: () => (
    <Prose>
      <ul>
        <li>
          Level one
          <ul>
            <li>
              Level two
              <ul>
                <li>Level three</li>
                <li>Level three again</li>
              </ul>
            </li>
          </ul>
        </li>
        <li>
          <p>An item with two paragraphs.</p>
          <p>The second paragraph.</p>
        </li>
      </ul>
      <ol>
        <li>
          Ordered
          <ol>
            <li>Nested ordered</li>
          </ol>
        </li>
      </ol>
      <ol type="a">
        <li>Lettered with type="a"</li>
        <li>Second</li>
      </ol>
      <ol type="I">
        <li>Roman with type="I"</li>
        <li>Second</li>
      </ol>
    </Prose>
  ),
};

/** A scrolling code block (tabindex 0 so a keyboard user can scroll it), next to inline code. */
export const CodeBlocks: Story = {
  name: 'Code Blocks',
  render: () => (
    <Prose>
      <p>
        Inline <code>code</code> sits in a paragraph; a block scrolls sideways rather than
        wrapping.
      </p>
      <pre tabIndex={0}>
        <code>{`export function reallyLongFunctionName(argumentNumberOne, argumentNumberTwo, argumentNumberThree) { return argumentNumberOne + argumentNumberTwo + argumentNumberThree; }`}</code>
      </pre>
      <p>Text after the block.</p>
    </Prose>
  ),
};

/** The minimal table: collapsed borders, a rule under each row, a caption at the bottom. */
export const Tables: Story = {
  render: () => (
    <Prose>
      <table>
        <caption>Release dates</caption>
        <thead>
          <tr>
            <th scope="col">Version</th>
            <th scope="col">Date</th>
            <th scope="col">Notes</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">1.0</th>
            <td>2026-01-12</td>
            <td>First release</td>
          </tr>
          <tr>
            <th scope="row">1.1</th>
            <td>2026-03-02</td>
            <td>Bug fixes</td>
          </tr>
        </tbody>
      </table>
    </Prose>
  ),
};

/** A raw blockquote (Prose styles it) beside Blockquote.Root (a Panux component, which keeps its own look). */
export const Quotes: Story = {
  render: () => (
    <Prose>
      <blockquote>
        <p>A raw blockquote inside Prose.</p>
        <p>It can hold more than one paragraph.</p>
      </blockquote>
      <Blockquote.Root colorScheme="accent">
        <Blockquote.Content>A Panux Blockquote keeps its own styling.</Blockquote.Content>
        <Blockquote.Caption>Panux UI</Blockquote.Caption>
      </Blockquote.Root>
    </Prose>
  ),
};

/** Panux components as direct children: they keep their own styling and take part in the rhythm. */
export const WithPanuxComponents: Story = {
  name: 'With Panux Components',
  render: () => (
    <Prose>
      <Heading level={2}>A Heading component</Heading>
      <Text as="p">
        A Text paragraph with a <Link href="#x">Link</Link>, <Mark>Mark</Mark> and{' '}
        <Code>Code</Code>.
      </Text>
      <p>A raw paragraph in between.</p>
      <Blockquote.Root variant="subtle">
        <Blockquote.Content>A subtle Blockquote.</Blockquote.Content>
      </Blockquote.Root>
      <p>A raw paragraph after it.</p>
    </Prose>
  ),
};

/** data-prose-ignore opts an element and everything inside it out of the styling; it keeps its place in the rhythm. */
export const OptingOut: Story = {
  name: 'Opting Out',
  render: () => (
    <Prose>
      <h2>Styled heading</h2>
      <p>
        Styled paragraph with a <a href="#x">styled link</a>.
      </p>
      <div data-prose-ignore="">
        <h2>Unstyled heading</h2>
        <p>
          Unstyled paragraph with an <a href="#x">unstyled link</a>, inside an island.
        </p>
      </div>
      <p>Styled paragraph after the island.</p>
    </Prose>
  ),
};

/** Pinned rows with an explicit dir, so the story shows both directions regardless of the toolbar. */
export const RightToLeft: Story = {
  name: 'Right-to-Left',
  render: () => (
    <div style={column}>
      <div dir="ltr" style={frame}>
        <Prose measure="none">
          <h3>dir=ltr</h3>
          <ul>
            <li>Item</li>
          </ul>
          <blockquote>
            <p>Quotation with its rule on the inline-start side.</p>
          </blockquote>
          <dl>
            <dt>Term</dt>
            <dd>Definition</dd>
          </dl>
        </Prose>
      </div>
      <div dir="rtl" style={frame}>
        <Prose measure="none">
          <h3>dir=rtl</h3>
          <ul>
            <li>عنصر</li>
          </ul>
          <blockquote>
            <p>اقتباس مع خط على جانب بداية السطر.</p>
          </blockquote>
          <dl>
            <dt>مصطلح</dt>
            <dd>تعريف</dd>
          </dl>
        </Prose>
      </div>
    </div>
  ),
};

/** asChild renders onto the child element instead of a div, with no wrapper. */
export const AsChild: Story = {
  name: 'As Child',
  render: () => (
    <Prose asChild>
      <article aria-label="Article body">
        <h2>Rendered as an article</h2>
        <p>The article element carries the Prose classes; nothing wraps it.</p>
      </article>
    </Prose>
  ),
};

/** A Prose nested directly in another Prose re-seeds every variable, so md inside lg stays md. */
export const NestedProse: Story = {
  name: 'Nested Prose',
  render: () => (
    <Prose size="lg" measure="none">
      <h2>Outer (lg)</h2>
      <p>Outer paragraph.</p>
      <div style={frame}>
        <Prose size="md" measure="none">
          <h2>Inner (md)</h2>
          <p>Inner paragraph.</p>
        </Prose>
      </div>
    </Prose>
  ),
};

function Caption({ children }: { children: ReactNode }) {
  return <p style={{ margin: 0 }}>{children}</p>;
}

/**
 * The documented v1 limit: a Prose nested INSIDE a data-prose-ignore island
 * renders unstyled, because the outer exclusion also covers the inner root's
 * descendants. Pinned by the real-build test titled
 * "the compiled exclusion skips an island and everything inside it, including a Prose nested inside the island (documented v1 limit) (G-P6b)"
 * in scripts/verify-css-scoping.test.ts.
 */
export const NestedInOptOutLimit: Story = {
  name: 'Nested In Opt-Out Limit',
  render: () => (
    <Prose>
      <h2>Styled heading</h2>
      <div data-prose-ignore="" style={frame}>
        <Caption>This island holds a Prose, which is not supported in v1.</Caption>
        <Prose>
          <h2>Unstyled heading inside the nested Prose</h2>
          <p>This paragraph is unstyled too.</p>
        </Prose>
      </div>
    </Prose>
  ),
};
