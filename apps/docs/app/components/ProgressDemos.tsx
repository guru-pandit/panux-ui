'use client';

// Live demos for progress.mdx that hold state: a controlled bar and a simulated upload. A client module.
// The demos that render with no state (every size, color scheme, radius and state, the value text, the
// naming, `asChild`, styling) are in ProgressServerDemos.tsx, a server module. The demo-source generator
// globs `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).
//
// Each demo keeps its own state and declares its own data, so its Code tab pastes into a consumer
// project with the imports from the page.

import { Announce, Button, Group, Progress, Stack, Text } from '@panux-ui/react';
import { useEffect, useState } from 'react';
import { Example } from './Example';

export function ProgressControlledExample() {
  const [value, setValue] = useState<number | null>(30);
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root value={value}>
          <Progress.Label>Import progress</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Group gap="sm" wrap>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setValue((current) => Math.max(0, (current ?? 0) - 10))}
          >
            Back 10
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setValue((current) => Math.min(100, (current ?? 0) + 10))}
          >
            Forward 10
          </Button>
          <Button size="sm" variant="outline" onClick={() => setValue(null)}>
            Unknown
          </Button>
          <Button size="sm" variant="outline" onClick={() => setValue(0)}>
            Reset
          </Button>
        </Group>
        <Text as="p" size="sm" colorScheme="muted">
          The value is yours: {value === null ? 'null (indeterminate)' : `${value} of 100`}.
        </Text>
      </Stack>
    </Example>
  );
}

export function ProgressUploadExample() {
  const [value, setValue] = useState<number | null>(0);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setValue((current) => Math.min(100, (current ?? 0) + 10)), 350);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => {
    if (running && value === 100) {
      setRunning(false);
      setMessage('Upload complete.');
    }
  }, [running, value]);
  const complete = value === 100;
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root value={value} colorScheme={complete ? 'success' : 'accent'}>
          <Progress.Label>report-q3.pdf</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Group>
          <Button
            size="sm"
            disabled={running}
            onClick={() => {
              setMessage('Upload started.');
              setValue(0);
              setRunning(true);
            }}
          >
            {complete ? 'Upload again' : 'Start upload'}
          </Button>
          <Text as="span" size="sm" colorScheme="muted">
            {running ? 'Uploading.' : complete ? 'Done.' : 'Waiting to start.'}
          </Text>
        </Group>
        <Announce>{message}</Announce>
      </Stack>
    </Example>
  );
}
