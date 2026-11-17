// Live demos for button.mdx that render in a SERVER module (no "use client"):
// the G5 proof, inside a real Next build, that `Button` without `onAction` or
// `state` can be imported into a Server Component and rendered there,
// including with `asChild` (which attaches the shared Slot on the server).
// `next build` therefore proves the import graph and the prerender; the pin
// test `serverDemos.test.ts` fails if a directive, a hook or a handler is added
// here, so the proof cannot be silenced by turning this file into a client
// module. Only `Example` (the preview chrome) is a client component, and only
// serialisable props cross to it. The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).

import { Button } from '@panux-ui/react/button';
import { Group } from '@panux-ui/react/group';
import { Example } from './Example';

export function ButtonServerRenderedExample() {
  return (
    <Example>
      <Group wrap>
        <Button>Plain button</Button>
        <Button variant="outline" size="sm" type="submit" disabled>
          Disabled submit
        </Button>
        <Button asChild variant="subtle">
          <a href="/docs/components/button">Link child</a>
        </Button>
      </Group>
    </Example>
  );
}
