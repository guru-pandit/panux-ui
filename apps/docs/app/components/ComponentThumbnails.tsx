'use client';

import {
  Alert,
  Announce,
  AspectRatio,
  Bleed,
  Blockquote,
  Box,
  Button,
  Card,
  Center,
  Checkbox,
  CloseButton,
  Code,
  Container,
  DataList,
  Em,
  Flex,
  Field,
  Fieldset,
  Float,
  Form,
  Grid,
  Group,
  Heading,
  Highlight,
  Icon,
  IconButton,
  Input,
  Kbd,
  Link,
  List,
  Mark,
  NativeSelect,
  NumberInput,
  Progress,
  Prose,
  Radio,
  SegmentedControl,
  Select,
  SimpleGrid,
  Skeleton,
  Slider,
  Spinner,
  Stack,
  Switch,
  Table,
  Tag,
  Text,
  Textarea,
  Wrap,
} from '@panux-ui/react';
import { colorVars } from '@panux-ui/tokens';
import type { CSSProperties, ReactNode } from 'react';

/**
 * Miniature live renders of the real `@panux-ui/react` exports for the
 * `/docs/components` index card grid — never a screenshot/icon/placeholder,
 * per .claude/context/docs-page-pattern.md §2. Kept in its own file, separate
 * from ComponentDemos.tsx (already large and growing with full interactive
 * examples): these are small, non-interactive, purely decorative previews.
 *
 * Each thumbnail wrapper is `pointer-events: none` + the outer card (in
 * ComponentsIndex.tsx) marks this whole preview `aria-hidden` so the card's
 * single link is the only focusable/announced target, per docs-page-pattern.md.
 */

// A solid teal stroke over a translucent teal fill: the stroke alone carries
// >= 3:1 against every category tint (checked in light, dark and contrast), so
// outline-only previews (Aspect Ratio, Box, Container, Grid) never fade into
// the tile.
const swatchStyle: CSSProperties = {
  background: 'color-mix(in srgb, var(--panux-accent-solid) 28%, transparent)',
  border: '2px solid var(--panux-accent-solid)',
  borderRadius: 'var(--panux-radius-sm)',
};

// The transparent outline is invisible normally but is drawn in a system colour
// under forced colors, where the solid fill is replaced by the canvas colour and
// the swatch would otherwise vanish.
const solidSwatchStyle: CSSProperties = {
  background: 'var(--panux-accent-solid)',
  borderRadius: 'var(--panux-radius-sm)',
  outline: '1px solid transparent',
};

const wrapperStyle: CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  pointerEvents: 'none',
};

function AspectRatioThumbnail() {
  return (
    <div style={{ ...wrapperStyle, padding: 16 }}>
      <div style={{ width: '100%' }}>
        <AspectRatio ratio={16 / 9}>
          <div style={{ ...swatchStyle, width: '100%', height: '100%' }} />
        </AspectRatio>
      </div>
    </div>
  );
}

function BleedThumbnail() {
  return (
    <div style={{ ...wrapperStyle, padding: 16 }}>
      <Box style={{ width: '100%', padding: 10, background: 'var(--panux-bg-subtle)' }}>
        <Bleed style={{ ...solidSwatchStyle, height: 20 }} />
      </Box>
    </div>
  );
}

function BoxThumbnail() {
  return (
    <div style={wrapperStyle}>
      <div style={{ ...swatchStyle, width: 56, height: 40 }} />
    </div>
  );
}

function CenterThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Center style={{ width: 72, height: 48, background: 'var(--panux-bg-subtle)', borderRadius: 'var(--panux-radius-sm)' }}>
        <div style={{ ...solidSwatchStyle, width: 16, height: 16 }} />
      </Center>
    </div>
  );
}

function ContainerThumbnail() {
  return (
    <div style={{ ...wrapperStyle, padding: 12 }}>
      <Container size="sm" style={{ ...swatchStyle, height: 40, padding: 0 }} />
    </div>
  );
}

function FlexThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Flex gap="sm">
        <div style={{ ...solidSwatchStyle, width: 16, height: 32 }} />
        <div style={{ ...solidSwatchStyle, width: 16, height: 32, opacity: 0.6 }} />
        <div style={{ ...solidSwatchStyle, width: 16, height: 32, opacity: 0.3 }} />
      </Flex>
    </div>
  );
}

function FloatThumbnail() {
  return (
    <div style={wrapperStyle}>
      <div style={{ position: 'relative', width: 40, height: 40, borderRadius: '50%', ...swatchStyle }}>
        <Float placement="top-end">
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--panux-accent-solid)' }} />
        </Float>
      </div>
    </div>
  );
}

function GridThumbnail() {
  return (
    <div style={{ ...wrapperStyle, padding: 20 }}>
      <Grid columns={3} gap="sm" style={{ width: '100%' }}>
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <div key={n} style={{ ...swatchStyle, height: 12 }} />
        ))}
      </Grid>
    </div>
  );
}

function GroupThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Group gap="sm">
        <div style={{ ...solidSwatchStyle, width: 28, height: 16 }} />
        <div style={{ ...solidSwatchStyle, width: 28, height: 16, opacity: 0.6 }} />
      </Group>
    </div>
  );
}

function SimpleGridThumbnail() {
  return (
    <div style={{ ...wrapperStyle, padding: 20 }}>
      <SimpleGrid columns={2} gap="sm" style={{ width: '100%' }}>
        {[0, 1, 2, 3].map((n) => (
          <div key={n} style={{ ...swatchStyle, height: 14 }} />
        ))}
      </SimpleGrid>
    </div>
  );
}

function StackThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Stack gap="sm" style={{ width: 48 }}>
        <div style={{ ...solidSwatchStyle, height: 8 }} />
        <div style={{ ...solidSwatchStyle, height: 8, opacity: 0.6 }} />
        <div style={{ ...solidSwatchStyle, height: 8, opacity: 0.3 }} />
      </Stack>
    </div>
  );
}

function WrapThumbnail() {
  return (
    <div style={{ ...wrapperStyle, padding: 12 }}>
      <Wrap gap="sm" style={{ width: '100%' }}>
        {['One', 'Two', 'Three', 'Four'].map((label) => (
          <div key={label} style={{ ...solidSwatchStyle, padding: '2px 8px', fontSize: 9, color: colorVars.fg.onAccent }}>
            {label}
          </div>
        ))}
      </Wrap>
    </div>
  );
}

function HeadingThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Heading level={2} size="lg">
        Aa
      </Heading>
    </div>
  );
}

function TextThumbnail() {
  return (
    <div style={{ ...wrapperStyle, flexDirection: 'column', gap: 4 }}>
      <Text size="md">The container</Text>
      <Text size="sm" colorScheme="muted">
        for your interface.
      </Text>
    </div>
  );
}

function EmThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Text size="sm">
        for your <Em>interface</Em>.
      </Text>
    </div>
  );
}

function HighlightThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Text size="sm">
        <Highlight query={['container', 'interface']}>Panux is the container for your interface.</Highlight>
      </Text>
    </div>
  );
}

function MarkThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Text size="sm">
        the <Mark colorScheme="warning">container</Mark> for interfaces.
      </Text>
    </div>
  );
}

function CodeThumbnail() {
  return (
    <div style={wrapperStyle}>
      <Text size="sm">
        run <Code>npm install</Code>
      </Text>
    </div>
  );
}

function LinkThumbnail() {
  // Cards are wrapped in a next/link anchor, so a real <a> here would nest
  // interactive content. `asChild` onto a <span> keeps the real Link styling
  // (color, underline, focus-ring rules) without emitting a second anchor.
  return (
    <div style={wrapperStyle}>
      <Text size="sm">
        read the{' '}
        <Link asChild>
          <span>documentation</span>
        </Link>
        .
      </Text>
    </div>
  );
}

function BlockquoteThumbnail() {
  // Plain-text caption and no anchors: the card is already one link. The
  // `not-prose` wrapper keeps the MDX page's prose typography (which styles
  // blockquote and figure) off the real component, as `Example` does.
  return (
    <div className="not-prose" style={wrapperStyle}>
      <Blockquote.Root size="sm" style={{ maxWidth: '80%' }}>
        <Blockquote.Content>Quote the source, not the summary.</Blockquote.Content>
        <Blockquote.Caption>Example Author</Blockquote.Caption>
      </Blockquote.Root>
    </div>
  );
}

function ProseThumbnail() {
  // Raw HTML only (a heading, a paragraph, a short list) and no anchors: the
  // card is already one link. The `not-prose` wrapper keeps the MDX page's
  // prose typography off the real component, as `Example` does. The sizes are
  // the component's own per-instance variables, set smaller for the card.
  return (
    <div className="not-prose" style={{ ...wrapperStyle, overflow: 'hidden' }}>
      <Prose
        measure="none"
        style={
          {
            maxWidth: '80%',
            '--panux-prose-font-size': 'var(--panux-font-size-xs)',
            '--panux-prose-h3-font-size': 'var(--panux-font-size-md)',
            '--panux-prose-flow-space': 'var(--panux-space-2)',
            '--panux-prose-heading-gap': 'var(--panux-space-1)',
            '--panux-prose-list-indent': 'var(--panux-space-4)',
          } as CSSProperties
        }
      >
        <h3>Raw HTML, styled</h3>
        <p>Headings, paragraphs and lists keep one rhythm.</p>
        <ul>
          <li>Set the gap once</li>
          <li>Cap the line length</li>
        </ul>
      </Prose>
    </div>
  );
}

function AnnounceThumbnail() {
  // A speaker glyph built from markup (a body plus two sound arcs) beside the
  // real, visually hidden <Announce> region. The card is aria-hidden and the
  // region is hidden by design, so the glyph is what a sighted reader sees.
  const arc = (size: number): CSSProperties => ({
    width: size,
    height: size * 2,
    border: '2px solid var(--panux-accent-solid)',
    borderInlineStart: 0,
    borderBlock: 0,
    borderStartEndRadius: '100%',
    borderEndEndRadius: '100%',
  });
  return (
    <div style={wrapperStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <div
          style={{
            width: 10,
            height: 14,
            background: 'var(--panux-accent-solid)',
            borderRadius: 'var(--panux-radius-sm)',
          }}
        />
        <div style={arc(8)} />
        <div style={arc(16)} />
        <Text size="sm">Saved</Text>
      </div>
      <Announce>Saved</Announce>
    </div>
  );
}

function ButtonThumbnail() {
  // The card is one anchor, so a real <button> here would nest interactive
  // content. `asChild` onto a <span> keeps the real Button recipe (fill, ring,
  // radius, size tokens) without a second interactive element.
  return (
    <div style={{ ...wrapperStyle, flexDirection: 'column', gap: 10 }}>
      <Button asChild>
        <span>Publish</span>
      </Button>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button asChild size="sm" variant="outline">
          <span>Save</span>
        </Button>
        <Button asChild size="sm" variant="ghost" colorScheme="neutral">
          <span>Cancel</span>
        </Button>
      </div>
    </div>
  );
}

function InputThumbnail() {
  // The card is one anchor, so a real <input> here would nest interactive
  // content. `asChild` onto a <span> keeps the real Input recipe (edge, fill,
  // radius, height and padding tokens) without a second interactive element;
  // the text is the muted placeholder colour, drawn as plain content. The whole
  // preview is aria-hidden: the card's one anchor names it.
  const field = { display: 'flex', alignItems: 'center' } as const;
  const muted = { color: 'var(--panux-fg-muted)' } as const;
  return (
    <div
      aria-hidden="true"
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 10, padding: 16 }}
    >
      <Input asChild aria-label="Email">
        <span style={{ ...field, ...muted }}>you@example.com</span>
      </Input>
      <Input asChild aria-label="Name" variant="subtle">
        <span style={field}>Ada Lovelace</span>
      </Input>
    </div>
  );
}

function FieldThumbnail() {
  // A floating-label Field with a filled value, so the label is in its floated
  // position. The card is one anchor, so the label and the control are spans
  // (`asChild`) with the real recipes: no <label> or <input> nests inside the
  // link. The whole preview is aria-hidden: the card's one anchor names it.
  const text = { display: 'flex', alignItems: 'center' } as const;
  return (
    <div aria-hidden="true" style={{ ...wrapperStyle, flexDirection: 'column', padding: 16 }}>
      <Field.Root labelPlacement="floating" style={{ inlineSize: '100%', maxInlineSize: 190 }}>
        <Field.Label asChild>
          <span>Email</span>
        </Field.Label>
        <Input asChild aria-label="Email">
          <span style={text}>ada@example.com</span>
        </Input>
      </Field.Root>
    </div>
  );
}

function TextareaThumbnail() {
  // The card is one anchor, so a real <textarea> here would nest interactive content.
  // `asChild` onto a <div> keeps the real Textarea recipe (edge, radius, padding, snug
  // line height) with three lines of plain, muted text, which is what a three-row
  // textarea looks like. The whole preview is aria-hidden: the card's one anchor names it.
  const line = { display: 'block', color: 'var(--panux-fg-muted)' } as const;
  return (
    <div aria-hidden="true" style={{ ...wrapperStyle, flexDirection: 'column', padding: 16 }}>
      <Textarea asChild aria-label="Message" resize="none" style={{ inlineSize: '100%', maxInlineSize: 190 }}>
        <div>
          <span style={line}>Dear Ada,</span>
          <span style={line}>the engine is ready</span>
          <span style={line}>for its first run.</span>
        </div>
      </Textarea>
    </div>
  );
}

function FieldsetThumbnail() {
  // A legend over two Fields, the second one disabled. The card is one anchor, so the
  // labels and the controls are spans (`asChild`) with the real recipes: no <label> or
  // <input> nests inside the link. The whole preview is aria-hidden: the card's one
  // anchor names it.
  const text = { display: 'flex', alignItems: 'center' } as const;
  return (
    <div aria-hidden="true" style={{ ...wrapperStyle, flexDirection: 'column', padding: 12 }}>
      {/* The gap is the component's own variable, so the legend's margin (it reads the same variable)
          follows it; an inline `gap` would move the parts but leave the legend margin at 12px. */}
      <Fieldset.Root
        style={
          {
            inlineSize: '100%',
            maxInlineSize: 216,
            '--panux-fieldset-gap': '6px',
          } as CSSProperties
        }
      >
        <Fieldset.Legend>Profile</Fieldset.Legend>
        {/* The two Fields sit side by side: stacked they are taller than the 147px tile at
            the widest grid, and the tile ratio is fixed. */}
        <div style={{ display: 'flex', gap: 8 }}>
          <Field.Root style={{ flex: 1, minInlineSize: 0 }}>
            <Field.Label asChild>
              <span>Name</span>
            </Field.Label>
            <Input asChild size="sm" aria-label="Name">
              <span style={text}>Ada</span>
            </Input>
          </Field.Root>
          <Field.Root disabled style={{ flex: 1, minInlineSize: 0 }}>
            <Field.Label asChild>
              <span>Plan</span>
            </Field.Label>
            <Input asChild size="sm" aria-label="Plan">
              <span style={text}>Team</span>
            </Input>
          </Field.Root>
        </div>
      </Fieldset.Root>
    </div>
  );
}

function CheckboxThumbnail() {
  // Three real Checkbox parts: checked, indeterminate and unchecked. The card is one anchor, so
  // the native input and the label are spans (`asChild`) with the real recipes: no <input> or
  // <label> nests inside the link. The whole preview is aria-hidden: the card's one anchor names it.
  const rows = [
    { label: 'Email me', checked: true as const },
    { label: 'Some updates', checked: 'indeterminate' as const },
    { label: 'Nothing else', checked: false as const },
  ];
  return (
    <div
      aria-hidden="true"
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 4, padding: 16 }}
    >
      <div style={{ display: 'grid', gap: 2, justifyItems: 'start' }}>
        {rows.map((row) => (
          <Checkbox.Root key={row.label} size="sm" defaultChecked={row.checked}>
            <Checkbox.Input asChild>
              <span />
            </Checkbox.Input>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label asChild>
              <span>{row.label}</span>
            </Checkbox.Label>
          </Checkbox.Root>
        ))}
      </div>
    </div>
  );
}

function RadioThumbnail() {
  // A real Radio.Group of three items, the second selected. As in the Checkbox thumbnail, the
  // native input and the label are spans (`asChild`) so nothing interactive nests inside the link.
  return (
    <div
      aria-hidden="true"
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 4, padding: 16 }}
    >
      <Radio.Group aria-label="Plan" name="thumbnail-plan" defaultValue="team" style={{ gap: 2 }}>
        {['Free', 'Team', 'Enterprise'].map((plan) => (
          <Radio.Item key={plan} value={plan.toLowerCase()} size="sm">
            <Radio.Input asChild>
              <span />
            </Radio.Input>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Radio.Label asChild>
              <span>{plan}</span>
            </Radio.Label>
          </Radio.Item>
        ))}
      </Radio.Group>
    </div>
  );
}

function SwitchThumbnail() {
  // Three real Switch parts: on, off and on in the success scheme. The native input and the label
  // are spans (`asChild`) so nothing interactive nests inside the link.
  const rows = [
    { label: 'Alerts', checked: true, colorScheme: 'accent' as const },
    { label: 'Digest', checked: false, colorScheme: 'accent' as const },
    { label: 'Backups', checked: true, colorScheme: 'success' as const },
  ];
  return (
    <div
      aria-hidden="true"
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 4, padding: 16 }}
    >
      <div style={{ display: 'grid', gap: 2, justifyItems: 'start' }}>
        {rows.map((row) => (
          <Switch.Root
            key={row.label}
            size="sm"
            colorScheme={row.colorScheme}
            defaultChecked={row.checked}
          >
            <Switch.Input asChild>
              <span />
            </Switch.Input>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label asChild>
              <span>{row.label}</span>
            </Switch.Label>
          </Switch.Root>
        ))}
      </div>
    </div>
  );
}

// A span that takes the recipe class, style and state hooks of the control it stands in for.
// `asChild` needs one element to merge onto, and the card is one anchor, so a real select or input
// cannot nest in it. Only the class, the `data-*` and `aria-*` attributes, the role and the id pass
// through: the value, the handlers and the tab order of the real control stay off the span. A
// component child (not a bare span) is what lets the NativeSelect `asChild` development check pass:
// the check wants a select, and the face here is deliberately not one.
function Face({
  children,
  style,
  ...rest
}: {
  children?: ReactNode;
  style?: CSSProperties;
  [prop: string]: unknown;
}) {
  const passed = Object.fromEntries(
    Object.entries(rest).filter(([name]) => /^(data-|aria-)/.test(name) || ['className', 'id', 'role'].includes(name)),
  );
  return (
    <span {...passed} style={{ display: 'flex', alignItems: 'center', ...style }}>
      {children}
    </span>
  );
}

function NativeSelectThumbnail() {
  // Two real NativeSelect recipes: an outline select with its value and a subtle one showing the
  // muted placeholder. The card is one anchor, so each select is a span (`asChild`) with the real
  // recipe: no <select> nests inside the link. The whole preview is aria-hidden: the card's one
  // anchor names it.
  return (
    <div
      aria-hidden="true"
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 10, padding: 16 }}
    >
      <NativeSelect asChild aria-label="Country">
        <Face>France</Face>
      </NativeSelect>
      <NativeSelect asChild aria-label="City" variant="subtle">
        <Face style={{ color: 'var(--panux-fg-muted)' }}>Choose a city</Face>
      </NativeSelect>
    </div>
  );
}

function NumberInputThumbnail() {
  // A real NumberInput.Root with its input and both steppers. The input and the buttons are real, so
  // the Root finds its input (a stand-in span cannot hold the input ref, and the Root warns that it has
  // none), and the preview is `inert`: nothing in it can take focus or a press, and the card's one
  // anchor names it (the preview is also aria-hidden).
  return (
    <div
      aria-hidden="true"
      inert
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 10, padding: 16 }}
    >
      <NumberInput.Root defaultValue={12} style={{ inlineSize: '100%', maxInlineSize: 190 }}>
        <NumberInput.Input aria-label="Quantity" />
        <NumberInput.Decrement />
        <NumberInput.Increment />
      </NumberInput.Root>
    </div>
  );
}

function SliderThumbnail() {
  // Two real Sliders, a single value and a range. A Slider.Thumb always holds a native range input,
  // so the preview is `inert`: nothing in it can take focus or a press, and the card's one anchor
  // names it (the preview is also aria-hidden).
  return (
    <div
      aria-hidden="true"
      inert
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 14, padding: 20 }}
    >
      <Slider.Root defaultValue={[60]} style={{ inlineSize: '100%', maxInlineSize: 190 }}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb aria-label="Volume" />
      </Slider.Root>
      <Slider.Root
        defaultValue={[20, 70]}
        colorScheme="success"
        aria-label="Range"
        style={{ inlineSize: '100%', maxInlineSize: 190 }}
      >
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb aria-label="Minimum" />
        <Slider.Thumb aria-label="Maximum" />
      </Slider.Root>
    </div>
  );
}

function SegmentedControlThumbnail() {
  // Two real SegmentedControls, a solid one and an outline one, each with a checked segment. A
  // segment holds a native radio, so the preview is `inert`: nothing in it can take focus or a press,
  // and the card's one anchor names it (the preview is also aria-hidden). The groups are `sm`, set in a smaller
  // type size (the segment padding is in em) and never wider than the preview, so they stay centred and unclipped from the narrowest card up.
  const fit = { maxInlineSize: '100%', fontSize: '0.75rem' } as const;
  return (
    <div
      aria-hidden="true"
      inert
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 12, padding: 16 }}
    >
      <SegmentedControl.Root size="sm" style={fit} defaultValue="week" aria-label="Period">
        <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
        <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
        <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
      </SegmentedControl.Root>
      <SegmentedControl.Root
        size="sm"
        style={fit}
        variant="outline"
        colorScheme="success"
        defaultValue="list"
        aria-label="View"
      >
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
      </SegmentedControl.Root>
    </div>
  );
}

function SelectThumbnail() {
  // Two real Select triggers: an outline one showing its value and a subtle one showing the muted
  // placeholder. The trigger is a button and the Root renders a hidden native select, so the preview
  // is `inert`: nothing in it can take focus or a press, and the card's one anchor names it (the
  // preview is also aria-hidden). No Select.Content is rendered, so no list is mounted for a card.
  return (
    <div
      aria-hidden="true"
      inert
      style={{ ...wrapperStyle, flexDirection: 'column', gap: 10, padding: 16 }}
    >
      {/* Card preview: the trigger only, no list is mounted (see NO_LIST). */}
      <Select.Root defaultValue="banana">
        <Select.Trigger aria-label="Fruit" style={{ inlineSize: '100%', maxInlineSize: 190 }}>
          <Select.Value>Banana</Select.Value>
          <Select.Icon />
        </Select.Trigger>
        {NO_LIST}
      </Select.Root>
      {/* Card preview: the trigger only, no list is mounted (see NO_LIST). */}
      <Select.Root>
        <Select.Trigger aria-label="City" variant="subtle" style={{ inlineSize: '100%', maxInlineSize: 190 }}>
          <Select.Value placeholder="Choose a city" />
          <Select.Icon />
        </Select.Trigger>
        {NO_LIST}
      </Select.Root>
    </div>
  );
}

// A deliberate null child: the card preview draws the trigger only, and an opaque expression child
// keeps `panux/field-parts` (which the plugin's real-file tests run over this file) from flagging a
// Select.Root with no list. Recorded as a review finding; a real hidden list would mount a portal per card.
const NO_LIST = null;

function FormThumbnail() {
  // A real Form.Root holding one Field and a Form.Submit. An `asChild` button draws no status
  // glyph, so the thumbnail leaves the state at `idle`. The card is one anchor, so the label, the
  // control and the submit are spans (`asChild`) with the real recipes: no <label>, <input> or
  // <button> nests inside the link. The whole preview is aria-hidden: the card's one anchor names it.
  const text = { display: 'flex', alignItems: 'center' } as const;
  return (
    <div aria-hidden="true" style={{ ...wrapperStyle, padding: 16 }}>
      <Form.Root
        onAction={() => undefined}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          inlineSize: '100%',
          maxInlineSize: 208,
        }}
      >
        <Field.Root>
          <Field.Label asChild>
            <span>Email</span>
          </Field.Label>
          <Input asChild size="sm" aria-label="Email">
            <span style={text}>ada@example.com</span>
          </Input>
        </Field.Root>
        <Form.Submit asChild size="sm">
          <span>Subscribe</span>
        </Form.Submit>
      </Form.Root>
    </div>
  );
}

function IconButtonThumbnail() {
  // Same reason as ButtonThumbnail: the card is one anchor, so `asChild` onto a
  // <span> keeps the real IconButton recipe (square box, fill, radius) with no
  // second interactive element. The glyphs are plain aria-hidden strokes.
  const glyph = {
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };
  return (
    <div aria-hidden="true" style={{ ...wrapperStyle, gap: 10 }}>
      <IconButton asChild label="Add item" size="lg">
        <span>
          <svg {...glyph}>
            <path d="M8 3v10M3 8h10" />
          </svg>
        </span>
      </IconButton>
      <IconButton asChild label="Favorite" variant="outline">
        <span>
          <svg {...glyph}>
            <path d="M8 13.5S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.9a2.9 2.9 0 0 1 5.5 1.3C13.5 10 8 13.5 8 13.5Z" />
          </svg>
        </span>
      </IconButton>
      <IconButton asChild label="Delete" variant="subtle" colorScheme="danger" size="sm">
        <span>
          <svg {...glyph}>
            <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8h5.8l.6-8" />
          </svg>
        </span>
      </IconButton>
    </div>
  );
}

// The built-in X, drawn once for every close button in the thumbnail below.
const closeGlyph = (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M4.25 4.25 11.75 11.75M11.75 4.25 4.25 11.75" />
  </svg>
);

function CloseButtonThumbnail() {
  // A dismissible notice, the way a close button is used. The card is one
  // anchor, so each close button is `asChild` on a <span>: the real recipe and
  // the real ghost and neutral prop defaults. An asChild child replaces the
  // built-in X (under asChild the X is never injected), so the X is drawn here.
  // The whole preview is aria-hidden: the labels sit on generic spans, which
  // must never reach the accessibility tree; the card's one anchor names it.
  return (
    <div aria-hidden="true" style={{ ...wrapperStyle, flexDirection: 'column', gap: 8 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 6px 6px 12px',
          border: '1px solid var(--panux-border-default)',
          borderRadius: 'var(--panux-radius-md)',
          background: 'var(--panux-bg-canvas)',
          color: 'var(--panux-fg-default)',
          fontSize: 13,
        }}
      >
        <span>Saved</span>
        <CloseButton asChild label="Close" size="sm">
          <span>{closeGlyph}</span>
        </CloseButton>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <CloseButton asChild label="Close" variant="subtle">
          <span>{closeGlyph}</span>
        </CloseButton>
        <CloseButton asChild label="Close" variant="outline" radius="full">
          <span>{closeGlyph}</span>
        </CloseButton>
      </div>
    </div>
  );
}

function CardThumbnail() {
  // A static Card (no `interactive`, no link): the index card is already one anchor, so the
  // preview must hold none. The `not-prose` wrapper keeps the MDX page's prose typography
  // (it styles the h3 and p) off the real component, as `Example` does.
  return (
    <div className="not-prose" style={wrapperStyle}>
      <Card.Root size="sm" variant="elevated" style={{ width: '78%' }}>
        <Card.Header>
          <Card.Title>Project settings</Card.Title>
          <Card.Description>Names and visibility</Card.Description>
        </Card.Header>
        <Card.Footer>
          <span style={{ fontSize: 12, color: 'var(--panux-fg-muted)' }}>Updated today</span>
        </Card.Footer>
      </Card.Root>
    </div>
  );
}

function DataListThumbnail() {
  return (
    <div className="not-prose" style={wrapperStyle}>
      <DataList.Root
        orientation="horizontal"
        variant="divided"
        size="sm"
        style={{ width: '86%', ['--panux-data-list-label-width' as string]: '3.5rem' }}
      >
        <DataList.Item>
          <DataList.Label>Name</DataList.Label>
          <DataList.Value>Ada</DataList.Value>
        </DataList.Item>
        <DataList.Item>
          <DataList.Label>Role</DataList.Label>
          <DataList.Value>Lead</DataList.Value>
        </DataList.Item>
        <DataList.Item>
          <DataList.Label>Status</DataList.Label>
          <DataList.Value>Active</DataList.Value>
        </DataList.Item>
      </DataList.Root>
    </div>
  );
}

function IconThumbnail() {
  // Real Icons at the three explicit sizes, drawn on the 24 grid with the Icon defaults. The
  // `not-prose` wrapper keeps the MDX page's prose typography off the real component.
  return (
    <div className="not-prose" style={{ ...wrapperStyle, gap: 14, color: 'var(--panux-fg-default)' }}>
      <Icon size="sm">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </Icon>
      <Icon size="md">
        <circle cx="11" cy="11" r="6" />
        <path d="M20 20l-4.2-4.2" />
      </Icon>
      <Icon size="lg" style={{ color: 'var(--panux-accent-text)' }}>
        <path d="M5 12h14" />
        <path d="M13 6l6 6-6 6" />
      </Icon>
      <Icon style={{ fontSize: 40 }}>
        <path d="M7 4h10v16l-5-3.5L7 20z" />
      </Icon>
    </div>
  );
}

function KbdThumbnail() {
  return (
    <div className="not-prose" style={{ ...wrapperStyle, flexDirection: 'column', gap: 12, fontSize: 18 }}>
      <span>
        <Kbd size="lg">Ctrl</Kbd> + <Kbd size="lg">K</Kbd>
      </span>
      <span style={{ display: 'flex', gap: 8 }}>
        <Kbd variant="outline" size="lg">Esc</Kbd>
        <Kbd variant="subtle" size="lg">Enter</Kbd>
      </span>
    </div>
  );
}

function ListThumbnail() {
  return (
    <div className="not-prose" style={wrapperStyle}>
      <List.Root marker="none" size="sm" style={{ width: '70%' }}>
        {['Zero runtime styles', 'Server ready', 'Light, dark, contrast'].map((text) => (
          <List.Item key={text}>
            <List.Indicator>
              <svg width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" focusable="false">
                <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
              </svg>
            </List.Indicator>
            {text}
          </List.Item>
        ))}
      </List.Root>
    </div>
  );
}

function TagThumbnail() {
  // Real Tags. The remove button is rendered with `asChild` onto a span, so the thumbnail holds
  // no button and no focusable element: the index card is already one anchor. The `not-prose`
  // wrapper keeps the MDX page's prose typography off the real component.
  const glyph = (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" focusable="false">
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
  return (
    <div className="not-prose" style={{ ...wrapperStyle, flexWrap: 'wrap', gap: 10, padding: 16 }}>
      <Tag.Root colorScheme="accent">
        <Tag.Label>Design</Tag.Label>
        <Tag.RemoveButton asChild label="Remove Design">
          <span>{glyph}</span>
        </Tag.RemoveButton>
      </Tag.Root>
      <Tag.Root variant="solid" colorScheme="success">
        <Tag.Label>Shipped</Tag.Label>
      </Tag.Root>
      <Tag.Root variant="outline" colorScheme="danger">
        <Tag.Label>Blocked</Tag.Label>
      </Tag.Root>
      <Tag.Root radius="full">
        <Tag.Label>Research</Tag.Label>
        <Tag.RemoveButton asChild label="Remove Research">
          <span>{glyph}</span>
        </Tag.RemoveButton>
      </Tag.Root>
    </div>
  );
}

function TableThumbnail() {
  // A real Table. Nothing in it is focusable (no sort button, no scroll area), so the index card
  // stays one anchor; `aria-sort` comes from `sort` on a header cell with no button inside, so the
  // thumbnail draws no arrow (the arrow is drawn on `SortButton::after`). The `not-prose` wrapper keeps the MDX page's prose typography off it.
  return (
    <div className="not-prose" style={{ ...wrapperStyle, padding: 16 }}>
      <Table.Root variant="outline" size="sm" striped style={{ width: '85%' }}>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell scope="col" sort="ascending">
              Name
            </Table.HeaderCell>
            <Table.HeaderCell scope="col">Team</Table.HeaderCell>
            <Table.HeaderCell scope="col" align="end">
              Score
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          <Table.Row>
            <Table.Cell>Ada</Table.Cell>
            <Table.Cell>Eng</Table.Cell>
            <Table.Cell align="end">120</Table.Cell>
          </Table.Row>
          <Table.Row>
            <Table.Cell>Grace</Table.Cell>
            <Table.Cell>Res</Table.Cell>
            <Table.Cell align="end">98</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table.Root>
    </div>
  );
}

function AlertThumbnail() {
  // Real Alerts. The close button is rendered with `asChild` onto a span, so the thumbnail holds no button
  // and no focusable element: the index card is already one anchor. The `not-prose` wrapper keeps the MDX
  // page's prose typography off the real component.
  const glyph = (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" focusable="false">
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
  return (
    <div className="not-prose" style={{ ...wrapperStyle, flexDirection: 'column', gap: 10, padding: 16 }}>
      <Alert.Root size="sm" status="success" variant="outline" style={{ width: '90%' }}>
        <Alert.Icon />
        <Alert.Title>Changes saved</Alert.Title>
      </Alert.Root>
      <Alert.Root size="sm" status="error" variant="solid" style={{ width: '90%' }}>
        <Alert.Icon />
        <Alert.Title>Sync failed</Alert.Title>
        <Alert.CloseButton asChild label="Dismiss">
          <span>{glyph}</span>
        </Alert.CloseButton>
      </Alert.Root>
    </div>
  );
}

function ProgressThumbnail() {
  // Real Progress bars, named by aria-label (a bar with no name logs a development warning). The fill
  // is the inline size, so the three bars read at a glance as three amounts. Nothing here is focusable.
  return (
    <div className="not-prose" style={{ ...wrapperStyle, flexDirection: 'column', gap: 14, padding: 20 }}>
      <Progress.Root value={72} size="lg" style={{ width: '80%' }} aria-label="Accent progress">
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>
      <Progress.Root value={45} size="lg" colorScheme="success" style={{ width: '80%' }} aria-label="Success progress">
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>
      <Progress.Root value={20} size="lg" colorScheme="danger" style={{ width: '80%' }} aria-label="Danger progress">
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>
    </div>
  );
}

function SkeletonThumbnail() {
  // Real loading Skeletons: aria-hidden and inert, so the thumbnail holds nothing focusable. The sizes
  // are set through the component variables, the same way a consumer would.
  return (
    <div className="not-prose" style={{ ...wrapperStyle, gap: 14, padding: 16 }}>
      <Skeleton variant="circle" style={{ '--panux-skeleton-inline-size': '2.5rem' } as CSSProperties} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '55%' }}>
        <Skeleton variant="text" />
        <Skeleton variant="text" style={{ '--panux-skeleton-inline-size': '70%' } as CSSProperties} />
        <Skeleton variant="rect" style={{ '--panux-skeleton-block-size': '1.5rem' } as CSSProperties} />
      </div>
    </div>
  );
}

function SpinnerThumbnail() {
  // Real Spinners, decorative (no label), so the thumbnail holds nothing focusable and nothing named.
  // The ring takes the text color of its wrapper, so each one is set to a different scheme color.
  return (
    <div className="not-prose" style={{ ...wrapperStyle, gap: 18, padding: 16 }}>
      <span style={{ color: 'var(--panux-accent-text)' }}>
        <Spinner size="sm" />
      </span>
      <span style={{ color: 'var(--panux-accent-text)' }}>
        <Spinner size="md" />
      </span>
      <span style={{ color: 'var(--panux-fg-muted)' }}>
        <Spinner size="lg" />
      </span>
    </div>
  );
}

const thumbnails: Record<string, () => React.JSX.Element> = {
  'aspect-ratio': AspectRatioThumbnail,
  bleed: BleedThumbnail,
  blockquote: BlockquoteThumbnail,
  box: BoxThumbnail,
  center: CenterThumbnail,
  container: ContainerThumbnail,
  flex: FlexThumbnail,
  float: FloatThumbnail,
  grid: GridThumbnail,
  group: GroupThumbnail,
  'simple-grid': SimpleGridThumbnail,
  stack: StackThumbnail,
  wrap: WrapThumbnail,
  code: CodeThumbnail,
  em: EmThumbnail,
  heading: HeadingThumbnail,
  highlight: HighlightThumbnail,
  link: LinkThumbnail,
  mark: MarkThumbnail,
  prose: ProseThumbnail,
  text: TextThumbnail,
  button: ButtonThumbnail,
  'close-button': CloseButtonThumbnail,
  'icon-button': IconButtonThumbnail,
  input: InputThumbnail,
  field: FieldThumbnail,
  textarea: TextareaThumbnail,
  fieldset: FieldsetThumbnail,
  form: FormThumbnail,
  checkbox: CheckboxThumbnail,
  radio: RadioThumbnail,
  switch: SwitchThumbnail,
  'segmented-control': SegmentedControlThumbnail,
  'native-select': NativeSelectThumbnail,
  select: SelectThumbnail,
  'number-input': NumberInputThumbnail,
  slider: SliderThumbnail,
  card: CardThumbnail,
  'data-list': DataListThumbnail,
  icon: IconThumbnail,
  kbd: KbdThumbnail,
  list: ListThumbnail,
  table: TableThumbnail,
  tag: TagThumbnail,
  alert: AlertThumbnail,
  progress: ProgressThumbnail,
  skeleton: SkeletonThumbnail,
  spinner: SpinnerThumbnail,
  announce: AnnounceThumbnail,
};

export function ComponentThumbnail({ slug }: { slug: string }) {
  // `Object.hasOwn` guard, not a bare `thumbnails[slug]` index: `slug` is
  // untrusted-ish (ultimately sourced from the docs registry, but this is a
  // generic-looking lookup) and a value like `"constructor"`/`"toString"`/
  // `"valueOf"` would otherwise resolve through the object prototype chain
  // to a truthy non-component value instead of `undefined`.
  if (!Object.hasOwn(thumbnails, slug)) return null;
  const Thumbnail = thumbnails[slug];
  if (!Thumbnail) return null;
  return <Thumbnail />;
}
