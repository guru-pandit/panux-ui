'use client';

// Live demo for skeleton.mdx that holds state: a profile card whose `loading` flips when the data
// arrives. A client module. The demos that render with no state (every variant and radius, sizing,
// `loading={false}`, `asChild`, the table rows, styling) are in SkeletonServerDemos.tsx, a server module.
// The demo-source generator globs `app/components/*Demos.tsx`, so this file needs no extra registration
// (see scripts/generate-demo-source.mjs).
//
// Each demo keeps its own state and declares its own data, so its Code tab pastes into a consumer
// project with the imports from the page.

import { Button, Group, Skeleton, Stack, Text } from '@panux-ui/react';
import { useEffect, useState, type CSSProperties } from 'react';
import { Example } from './Example';

export function SkeletonProfileExample() {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(timer);
  }, [loading]);
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }} aria-busy={loading}>
        <Group gap="md" align="center">
          <Skeleton
            variant="circle"
            loading={loading}
            style={{ '--panux-skeleton-inline-size': '3rem' } as CSSProperties}
          >
            <Text as="span" size="lg">
              AL
            </Text>
          </Skeleton>
          <Stack gap="sm" style={{ minInlineSize: '12rem' }}>
            <Skeleton
              variant="text"
              loading={loading}
              style={{ '--panux-skeleton-inline-size': '10rem' } as CSSProperties}
            >
              <Text as="span">Ada Lovelace</Text>
            </Skeleton>
            <Skeleton
              variant="text"
              loading={loading}
              style={{ '--panux-skeleton-inline-size': '14rem' } as CSSProperties}
            >
              <Text as="span" size="sm" colorScheme="muted">
                Analyst, Analytical Engine team
              </Text>
            </Skeleton>
          </Stack>
        </Group>
        <Group>
          <Button size="sm" variant="outline" disabled={loading} onClick={() => setLoading(true)}>
            Reload profile
          </Button>
          <Text as="span" size="sm" colorScheme="muted">
            {loading ? 'Loading (aria-busy on the region).' : 'Loaded.'}
          </Text>
        </Group>
      </Stack>
    </Example>
  );
}
