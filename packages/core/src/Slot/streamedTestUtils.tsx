import { act } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

/**
 * What React's Flight client gives a client component for an element that a
 * Server Component streamed and that has not arrived yet (a client navigation):
 * a lazy node whose `_payload` is a thenable for the element. `arrive` settles
 * it with the real element.
 */
export function streamed(): { node: ReactNode; arrive: (element: ReactElement) => Promise<void> } {
  let settle!: (element: ReactElement) => void;
  const payload = new Promise<ReactElement>((resolve) => {
    settle = resolve;
  });
  const node = { $$typeof: Symbol.for('react.lazy'), _payload: payload, _init: () => undefined };
  return {
    node: node as unknown as ReactNode,
    arrive: (element) =>
      act(async () => {
        settle(element);
        await payload;
      }),
  };
}
