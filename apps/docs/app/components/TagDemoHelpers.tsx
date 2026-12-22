'use client';

// Docs scaffolding for TagServerDemos.tsx. It is not named `*Demos.tsx`, so the demo-source
// generator does not glob it, and nothing here is shown in a Code tab except the name of the
// component a demo calls. It is a client module on purpose: the server demo it serves must stay
// free of hooks, and the form it reports on works with no JavaScript at all (a plain GET form
// whose remove buttons are submit buttons). This readout only reports the query string that
// the browser put in the address bar after such a submit, so a reader can see it arrive.

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const read = () => window.location.search;
const readOnServer = () => '';

export function FormRemovalReadout() {
  const search = useSyncExternalStore(subscribe, read, readOnServer);
  const removed = new URLSearchParams(search).getAll('remove');
  return (
    <p style={{ margin: 0, fontSize: 'var(--panux-font-size-sm)' }}>
      {removed.length === 0
        ? 'Nothing submitted yet. Activate a remove button: the browser sends remove=<topic> and reloads this page.'
        : `Submitted by the last remove button: remove=${removed.join(', ')}. Your server would drop it and render the rest.`}{' '}
      <a href="/docs/components/tag#form-removal">Clear the query string</a>
    </p>
  );
}
