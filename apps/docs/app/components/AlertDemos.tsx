'use client';

// Live demos for alert.mdx that hold state: dismissal and the Announce composition for an urgent message. A
// client module. The demos that render with no state (every status, variant, size and radius, the parts,
// the icon, the live roles, `asChild`, styling) are in AlertServerDemos.tsx, a server module. The
// demo-source generator globs `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).
//
// Each demo keeps its own state and declares its own data, so its Code tab pastes into a consumer
// project with the imports from the page.

import { Alert, Announce, Button, Group, Stack, Text } from '@panux-ui/react';
import { useRef, useState } from 'react';
import { Example } from './Example';

export function AlertDismissibleExample() {
  const all = ['info', 'success', 'warning'] as const;
  const [shown, setShown] = useState<readonly (typeof all)[number][]>(all);
  const resetRef = useRef<HTMLButtonElement>(null);
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {shown.map((status) => (
          <Alert.Root key={status} status={status}>
            <Alert.Icon />
            <Alert.Title>This {status} message can be dismissed</Alert.Title>
            <Alert.CloseButton
              label={`Dismiss the ${status} message`}
              onDismiss={() => {
                setShown((current) => current.filter((item) => item !== status));
                // The Alert is stateless and moves no focus: without this, focus would drop to the
                // page body when the Alert unmounts. Every dismissal moves it to Reset.
                resetRef.current?.focus();
              }}
            />
          </Alert.Root>
        ))}
        <Group>
          <Button ref={resetRef} size="sm" variant="outline" onClick={() => setShown(all)}>
            Reset
          </Button>
        </Group>
      </Stack>
    </Example>
  );
}

export function AlertAnnounceExample() {
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('');
  const saveRef = useRef<HTMLButtonElement>(null);
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group>
          <Button
            ref={saveRef}
            size="sm"
            onClick={() => {
              setFailed(true);
              setMessage('Your changes could not be saved. The connection was lost.');
            }}
          >
            Save changes
          </Button>
          <Text as="span" size="sm" colorScheme="muted">
            Saving always fails here, so the alert appears after the page has loaded.
          </Text>
        </Group>
        {failed ? (
          <Alert.Root status="error" variant="outline">
            <Alert.Icon />
            <Alert.Title>Your changes could not be saved</Alert.Title>
            <Alert.Description>The connection was lost. Check it and try again.</Alert.Description>
            <Alert.CloseButton
              label="Dismiss the error"
              onDismiss={() => {
                setFailed(false);
                setMessage('');
                saveRef.current?.focus();
              }}
            />
          </Alert.Root>
        ) : null}
        <Announce politeness="assertive">{message}</Announce>
      </Stack>
    </Example>
  );
}
