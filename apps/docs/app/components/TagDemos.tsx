'use client';

// Live demos for tag.mdx that hold state or handlers: removal, focus return, truncation and the
// filter bar. A client module. The demos that render with no state (every style axis, a link
// tag, the form that removes with no JavaScript) are in TagServerDemos.tsx, a server module.
// The demo-source generator globs `app/components/*Demos.tsx`, so this file needs no extra
// registration (see scripts/generate-demo-source.mjs).
//
// Each demo keeps its own state and declares its own data, so its Code tab pastes into a
// consumer project with the imports from the page.

import { Announce, Button, Group, Stack, Tag, Text } from '@panux-ui/react';
import { useRef, useState, type CSSProperties } from 'react';
import { Example } from './Example';

export function TagRemovableExample() {
  const all = ['solid', 'subtle', 'outline'] as const;
  const [shown, setShown] = useState<readonly (typeof all)[number][]>(all);
  const resetRef = useRef<HTMLButtonElement>(null);
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="md" wrap>
          {shown.map((variant) => (
            <Tag.Root key={variant} variant={variant} colorScheme="accent">
              <Tag.Label>{variant}</Tag.Label>
              <Tag.RemoveButton
                label={`Remove ${variant}`}
                onRemove={() => {
                  setShown((current) => current.filter((item) => item !== variant));
                  // Outside a Tag.Group focus is yours: here the last removal lands on Reset.
                  if (shown.length === 1) resetRef.current?.focus();
                }}
              />
            </Tag.Root>
          ))}
          <Button ref={resetRef} size="sm" variant="outline" onClick={() => setShown(all)}>
            Reset
          </Button>
        </Group>
        <Text as="p" size="sm" colorScheme="muted">
          These tags are not in a Tag.Group, so the library moves no focus: after a removal focus is
          lost unless your code places it, as the last removal does here.
        </Text>
      </Stack>
    </Example>
  );
}

export function TagGroupedExample() {
  const all = ['Design', 'Research', 'Engineering', 'Support'];
  const [topics, setTopics] = useState(all);
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Tag.Group aria-label="Selected topics">
          {topics.map((topic) => (
            <Tag.Root key={topic} colorScheme="accent">
              <Tag.Label>{topic}</Tag.Label>
              <Tag.RemoveButton
                label={`Remove ${topic}`}
                onRemove={() => setTopics((current) => current.filter((item) => item !== topic))}
              />
            </Tag.Root>
          ))}
          {topics.length === 0 ? (
            <Text as="span" size="sm" colorScheme="muted">
              No topics selected
            </Text>
          ) : null}
        </Tag.Group>
        <Group>
          <Button size="sm" variant="outline" onClick={() => setTopics(all)}>
            Reset
          </Button>
          <Text as="span" size="sm" colorScheme="muted">
            Remove one with Enter or Space: focus moves to the next tag, then the previous, then the
            group.
          </Text>
        </Group>
      </Stack>
    </Example>
  );
}

export function TagTruncationExample() {
  const [removed, setRemoved] = useState<string[]>([]);
  const long = 'A very long category name that does not fit';
  const limited = { '--panux-tag-max-inline-size': '9rem' } as CSSProperties;
  const remove = (id: string) => setRemoved((current) => [...current, id]);
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="md" wrap>
          {!removed.includes('limited') ? (
            <Tag.Root style={limited}>
              <Tag.Label title={long}>{long}</Tag.Label>
              <Tag.RemoveButton label={`Remove ${long} (limited)`} onRemove={() => remove('limited')} />
            </Tag.Root>
          ) : null}
          {!removed.includes('plain') ? (
            <div style={{ width: '10rem' }}>
              <Tag.Root>
                <Tag.Label title={long}>{long}</Tag.Label>
                <Tag.RemoveButton label={`Remove ${long} (unlimited)`} onRemove={() => remove('plain')} />
              </Tag.Root>
            </div>
          ) : null}
          <Button size="sm" variant="outline" onClick={() => setRemoved([])}>
            Reset
          </Button>
        </Group>
        <Text as="p" size="sm" colorScheme="muted">
          First tag: --panux-tag-max-inline-size is 9rem. Second tag: the default (100%) inside a
          10rem box. The remove button keeps its size and the label gives way.
        </Text>
      </Stack>
    </Example>
  );
}

export function TagCompositionExample() {
  const all = ['Design', 'Research', 'Engineering', 'Support'];
  const [filters, setFilters] = useState(all);
  const [message, setMessage] = useState('');
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Tag.Group aria-label="Active filters">
          {filters.map((filter) => (
            <Tag.Root key={filter} variant="outline" colorScheme="accent">
              <Tag.Label>{filter}</Tag.Label>
              <Tag.RemoveButton
                label={`Remove filter ${filter}`}
                onRemove={() => {
                  const next = filters.filter((item) => item !== filter);
                  setFilters(next);
                  setMessage(
                    `Removed filter ${filter}. ${next.length} of ${all.length} filters left.`,
                  );
                }}
              />
            </Tag.Root>
          ))}
        </Tag.Group>
        <Group>
          <Text as="p">
            Showing results for {filters.length} of {all.length} topics.
          </Text>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setFilters(all);
              setMessage(`Filters restored. ${all.length} of ${all.length} filters.`);
            }}
          >
            Restore filters
          </Button>
        </Group>
        <Announce>{message}</Announce>
      </Stack>
    </Example>
  );
}
