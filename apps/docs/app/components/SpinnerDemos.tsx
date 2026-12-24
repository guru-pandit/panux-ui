'use client';

// Live demo for spinner.mdx that holds state: a busy region that toggles. A client module. The demos that
// render with no state (every size, the label, a button, asChild, styling) are in SpinnerServerDemos.tsx,
// a server module. The demo-source generator globs `app/components/*Demos.tsx`, so this file needs no extra
// registration (see scripts/generate-demo-source.mjs).
//
// Each demo keeps its own state and declares its own data, so its Code tab pastes into a consumer
// project with the imports from the page.

import { Button, Group, Spinner, Stack, Text } from '@panux-ui/react';
import { useEffect, useState } from 'react';
import { Example } from './Example';

export function SpinnerBusyRegionExample() {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setBusy(false), 2000);
    return () => clearTimeout(timer);
  }, [busy]);
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }} aria-busy={busy}>
        <Group gap="md" wrap align="center">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => setBusy(true)}>
            Refresh messages
          </Button>
          {busy ? (
            <Text as="span" colorScheme="muted">
              <Spinner /> Loading messages
            </Text>
          ) : null}
        </Group>
        <Text as="p" size="sm" colorScheme="muted">
          {busy ? 'The region is busy.' : '3 new messages. Press Refresh to load them again.'}
        </Text>
      </Stack>
    </Example>
  );
}
