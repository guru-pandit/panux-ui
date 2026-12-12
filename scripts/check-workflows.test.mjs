// Proves the workflow policy checks can fail: each case mutates the real release.yml / ci.yml text and expects a finding.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { URL } from 'node:url';
import { checkAll, checkText } from './check-workflows.mjs';

const read = (f) => readFileSync(new URL(`../.github/workflows/${f}`, import.meta.url), 'utf8');
const findings = (file, text) => checkText(file, text);

test('the committed workflows pass', () => {
  assert.deepEqual(checkAll(), []);
});

test('an unpinned action is reported', () => {
  const text = read('ci.yml').replace(/actions\/checkout@[0-9a-f]{40}/, 'actions/checkout@v4');
  assert.match((findings('ci.yml', text)).join('\n'), /not pinned/);
});

test('release.yml with a push trigger is reported', () => {
  const text = read('release.yml').replace('on:\n  workflow_dispatch:', 'on:\n  push:\n    branches: [develop]\n  workflow_dispatch:');
  assert.match((findings('release.yml', text)).join('\n'), /only trigger/);
});

test('release.yml with a pull_request trigger is reported', () => {
  const text = read('release.yml').replace('on:\n  workflow_dispatch:', 'on:\n  pull_request:\n  workflow_dispatch:');
  assert.match((findings('release.yml', text)).join('\n'), /only trigger/);
});

test('id-token at the top level or on the verify job is reported', () => {
  const top = read('release.yml').replace('permissions:\n  contents: read\n', 'permissions:\n  contents: read\n  id-token: write\n');
  assert.match((findings('release.yml', top)).join('\n'), /id-token/);
  const verify = read('release.yml').replace('    timeout-minutes: 30\n    steps:', '    timeout-minutes: 30\n    permissions:\n      id-token: write\n    steps:');
  assert.match((findings('release.yml', verify)).join('\n'), /must not have id-token/);
});

test('a literal token value is reported, a secrets reference is not', () => {
  const bad = read('release.yml').replace('${{ secrets.NPM_TOKEN }}', 'abc123');
  assert.match((findings('release.yml', bad)).join('\n'), /NODE_AUTH_TOKEN must reference/);
  const literal = read('release.yml').replace('NPM_CONFIG_PROVENANCE', 'X: npm_' + 'a'.repeat(36) + '\n          NPM_CONFIG_PROVENANCE');
  assert.match((findings('release.yml', literal)).join('\n'), /literal token/);
});

test('a missing branch guard or a git push is reported', () => {
  const noGuard = read('release.yml').replace(" && startsWith(github.ref, 'refs/heads/release/')", '');
  assert.match((findings('release.yml', noGuard)).join('\n'), /branch guard/);
  const push = read('release.yml').replace('pnpm changeset publish', 'git push origin HEAD\n          pnpm changeset publish');
  assert.match((findings('release.yml', push)).join('\n'), /push, tag or merge/);
});

