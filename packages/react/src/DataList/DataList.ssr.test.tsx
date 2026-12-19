// @vitest-environment node
//
// The other DataList tests run under jsdom, where `window` and `document` exist, so a
// module-scope browser-global access in DataList.tsx (or its recipes) could not fail
// them. This file runs under the real Node environment with no DOM, the way a React
// Server Component render does. It does NOT cover Server Component loading or refs:
// react-dom/server (Fizz) runs hooks and ignores refs. That is pinned by the RSC guard
// family (packages/react/scripts/verify-rsc-import-graph.test.ts and the docs
// `next build`).
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DataList } from './DataList';

describe('DataList server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders every part with its data attributes to a string', () => {
    const html = renderToString(
      <DataList.Root orientation="horizontal" stackBelow="sm" variant="divided" size="lg">
        <DataList.Item>
          <DataList.Label>Name</DataList.Label>
          <DataList.Value>Ada</DataList.Value>
        </DataList.Item>
      </DataList.Root>,
    );
    expect(html).toMatch(
      /^<dl data-orientation="horizontal" data-stack-below="sm" class="[^"]+"><div class="[^"]+"><dt class="[^"]+">Name<\/dt><dd class="[^"]+">Ada<\/dd><\/div><\/dl>$/,
    );
  });

  it('renders the default root without a stack attribute', () => {
    const html = renderToString(<DataList.Root />);
    expect(html).toMatch(/^<dl data-orientation="vertical" class="[^"]+"><\/dl>$/);
  });

  it('renders with asChild on every part without a DOM', () => {
    const html = renderToString(
      <DataList.Root asChild>
        <dl>
          <DataList.Item asChild>
            <div>
              <DataList.Label asChild>
                <dt>L</dt>
              </DataList.Label>
              <DataList.Value asChild>
                <dd>V</dd>
              </DataList.Value>
            </div>
          </DataList.Item>
        </dl>
      </DataList.Root>,
    );
    expect(html).toMatch(
      /^<dl data-orientation="vertical" class="[^"]+"><div class="[^"]+"><dt class="[^"]+">L<\/dt><dd class="[^"]+">V<\/dd><\/div><\/dl>$/,
    );
  });
});
