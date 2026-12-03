// Post-build assertion for R5 (see .claude/PROGRESS.md and
// .claude/context/testing-strategy.md G6): a Server Component that imports
// from the `@panux-ui/react` barrel must resolve to SERVER code, with only the
// client exports (the theme exports, `Announce` and the `Form` exports) as client references.
//
// Fixture: apps/docs/app/page.tsx. It has no directive and imports
// Container/Heading/Stack/Text from the barrel. Next records every module a
// route resolves to a client reference in that route's
// `.next/server/app/page_client-reference-manifest.js`. If the barrel opens
// with "use client", `packages/react/dist/index.js` appears there (the whole
// barrel became a client reference). With the fix, the barrel is server code
// and only the client entries it re-exports, `packages/react/dist/theme-provider.js`,
// `packages/react/dist/announce.js` and `packages/react/dist/form.js`, are client references.
//
// What the checks prove: the barrel module itself (`dist/index.js`) is not a
// client reference, and every react client reference the route resolves to is one
// of the three client entries (`dist/theme-provider.js`, `dist/announce.js`, `dist/form.js`). The "theme-provider.js is present" check only guards
// against a vacuous pass (an empty reference list); it proves resolution to
// that file, not that it came through the barrel (a page importing the subpath
// directly would satisfy it too). The barrel origin is shown by the page's own
// import, which this script verifies in the source.
//
// Coupling: this reads Next's internal client-reference-manifest format (the
// `__RSC_MANIFEST["/page"]` assignment and its `clientModules` keys), verified
// against the installed Next 16.2.11. It fails with a "format changed?" message
// rather than passing if that shape moves.
//
// Run after `next build` (the docs `build` script does). Exits non-zero with a
// message that names the offending manifest entries.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pageSource = join(root, 'app', 'page.tsx');
const manifestPath = join(root, '.next', 'server', 'app', 'page_client-reference-manifest.js');

function fail(message) {
  console.error(`verify-barrel-server-import: FAIL: ${message}`);
  process.exit(1);
}

if (!existsSync(manifestPath)) fail(`${manifestPath} does not exist; run \`next build\` first`);

const source = readFileSync(pageSource, 'utf8').trimStart();
if (/^['"]use (client|server)['"]/.test(source))
  fail('app/page.tsx must stay a directive-free Server Component');
if (!/from\s+['"]@panux-ui\/react['"]/.test(source))
  fail('app/page.tsx must import from the @panux-ui/react barrel');

const manifestText = readFileSync(manifestPath, 'utf8');
const match = manifestText.match(/__RSC_MANIFEST\["\/page"\]\s*=\s*(\{.*\})\s*;?\s*$/s);
if (!match) fail('could not find the "/page" manifest object (Next manifest format changed?)');
const manifest = JSON.parse(match[1]);
if (!manifest.clientModules || typeof manifest.clientModules !== 'object') {
  fail('manifest has no clientModules object (Next manifest format changed?)');
}

const reactDist = Object.keys(manifest.clientModules)
  .filter((id) => /packages\/react\/dist\//.test(id))
  .map((id) =>
    id.replace(/^.*packages\/react\/dist\//, 'dist/').replace(/ <module evaluation>$/, ''),
  );
const refs = [...new Set(reactDist)].sort();

if (refs.includes('dist/index.js')) {
  fail(
    `the barrel dist/index.js is a client reference (it opens with "use client"); client references: ${refs.join(', ')}`,
  );
}
// Every client entry the barrel re-exports; add one here when a new client entry ships.
const CLIENT_ENTRIES = ['dist/announce.js', 'dist/form.js', 'dist/theme-provider.js'];
if (!refs.includes('dist/theme-provider.js')) {
  fail(
    `expected dist/theme-provider.js as a client reference from @panux-ui/react; got: ${refs.join(', ') || '(none)'}`,
  );
}
const unexpected = refs.filter((ref) => !CLIENT_ENTRIES.includes(ref));
if (unexpected.length > 0)
  fail(`unexpected @panux-ui/react client references: ${unexpected.join(', ')}`);

process.stdout.write(
  `verify-barrel-server-import: OK; @panux-ui/react client references from app/page.tsx: ${refs.join(', ')}\n`,
);
