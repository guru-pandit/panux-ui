// Tests for generate-warnings.mjs. The real-repo cases are drift guards: they fail when
// a warnOnce id emitted in packages/core/src or packages/react/src is missing from the
// page data, when the page lists an id the code no longer emits, when an id has no
// curated text, and when a group link points at a page that does not exist.
// `pnpm test` runs generate-warnings.mjs first, so warnings.json is current.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildWarnings, buildWarningsData, collectIds, listSourceFiles, scanText } from './generate-warnings.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(here, '..');
const repoRoot = resolve(docsRoot, '..', '..');
const curated = JSON.parse(readFileSync(join(here, 'warnings-curated.json'), 'utf8'));
const generated = () => JSON.parse(readFileSync(join(docsRoot, '.generated', 'warnings.json'), 'utf8'));
const pageIds = (data) => data.groups.flatMap((g) => g.warnings.flatMap((w) => (w.variants ? w.variants : [w.id])));

describe('scanText', () => {
  it('reads literal and template ids and ignores calls quoted in comments', () => {
    const text = [
      '/**',
      " * `warnOnce('Doc:comment', ...)` is not a call",
      ' */',
      "warnOnce('A:b', 'm');",
      'warnOnce(',
      '  `C:${name}`,',
      '  `m`,',
      ');',
      'export function warnOnce(key: string) {}',
    ].join('\n');
    const { calls, openings } = scanText(text);
    assert.deepEqual(calls.map((c) => c.raw), ['A:b', 'C:${name}']);
    assert.equal(openings, 2, 'the definition is not an opening');
  });

  it('counts an opening whose id is not a literal, so it can be reported', () => {
    const { calls, openings } = scanText('warnOnce(someKey, "m");');
    assert.equal(calls.length, 0);
    assert.equal(openings, 1);
  });
});

describe('buildWarnings problems', () => {
  const entries = [{ id: 'A:one', files: ['packages/core/src/A.ts'] }];
  const text = { group: 'G', when: 'w', why: 'y', fix: 'f' };
  const base = { groups: [{ name: 'G', links: [] }], ids: { 'A:one': text } };

  it('passes when the ids and the curated map match', () => {
    const problems = [];
    const data = buildWarnings({ entries, callSites: 1 }, base, problems);
    assert.deepEqual(problems, []);
    assert.equal(data.groups[0].warnings[0].id, 'A:one');
  });

  it('fails when the code emits an id with no curated text', () => {
    const problems = [];
    buildWarnings({ entries: [...entries, { id: 'B:two', files: ['x.ts'] }], callSites: 2 }, base, problems);
    assert.ok(problems.some((p) => p.includes('B:two') && p.includes('no entry')), problems.join('\n'));
  });

  it('fails when the curated map names an id the code no longer emits', () => {
    const problems = [];
    buildWarnings({ entries, callSites: 1 }, { ...base, ids: { ...base.ids, 'Gone:id': text } }, problems);
    assert.ok(problems.some((p) => p.includes('Gone:id') && p.includes('no warnOnce call')), problems.join('\n'));
  });

  it('fails on an undeclared group, an empty sentence and an empty group', () => {
    const problems = [];
    buildWarnings(
      { entries, callSites: 1 },
      { groups: [{ name: 'G', links: [] }, { name: 'Empty', links: [] }], ids: { 'A:one': { ...text, group: 'Nope', fix: ' ' } } },
      problems,
    );
    assert.ok(problems.some((p) => p.includes('"Nope" is not declared')));
    assert.ok(problems.some((p) => p.includes('"fix" is empty')));
    assert.ok(problems.some((p) => p.includes('"Empty" has no warning')));
  });
});

describe('collectIds problems', () => {
  it('fails on a template id with no resolver and on an unreadable id', () => {
    const problems = [];
    const file = join(repoRoot, 'packages/core/src/Fake/Fake.tsx');
    collectIds(new Map([[file, 'warnOnce(`X:${whatever}`, `m`);\nwarnOnce(key, "m");']]), repoRoot, problems);
    assert.ok(problems.some((p) => p.includes('no resolver')), problems.join('\n'));
    assert.ok(problems.some((p) => p.includes('readable id')), problems.join('\n'));
  });
});

describe('the real repository', () => {
  const files = listSourceFiles(repoRoot);

  it('scans core and react source and no test, story or recipe file', () => {
    assert.ok(files.length > 50);
    assert.ok(files.every((f) => !/\.(test|stories)\.|\.css\.ts$/.test(f)));
    assert.ok(files.some((f) => f.replace(/\\/g, '/').endsWith('packages/core/src/Field/Field.tsx')));
    assert.ok(files.some((f) => f.replace(/\\/g, '/').endsWith('packages/react/src/NativeSelect/NativeSelect.tsx')));
  });

  it('builds without a problem (every emitted id has curated text, every curated id is emitted)', () => {
    const data = buildWarningsData({ repoRoot });
    assert.ok(data.counts.ids >= 55);
  });

  it('counts call sites independently: every non-comment warnOnce( line in the source is accounted for', () => {
    let lines = 0;
    for (const file of files) {
      for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
        if (/^\s*(\/\/|\/\*|\*)/.test(line)) continue;
        if (/\bwarnOnce\(/.test(line) && !/function warnOnce\(/.test(line)) lines += 1;
      }
    }
    assert.equal(generated().counts.callSites, lines, 'a warnOnce call the generator cannot see (or one it counts twice)');
  });

  it('the page data lists every id found in the source, and nothing else', () => {
    const emitted = new Set();
    for (const file of files) {
      for (const match of readFileSync(file, 'utf8').matchAll(/warnOnce\(\s*(['"`])([A-Za-z][\w.:-]*)\1/g)) emitted.add(match[2]);
    }
    const listed = new Set(pageIds(generated()));
    const missing = [...emitted].filter((id) => !listed.has(id));
    assert.deepEqual(missing, [], 'emitted in source but missing from the page data');
    const extra = [...listed].filter((id) => !emitted.has(id) && !/^(FieldControl:own-|useControllableState:|\w+:version$)/.test(id));
    assert.deepEqual(extra, [], 'listed on the page but not emitted by the code');
  });

  it('the page data names the template ids that the code builds', () => {
    const listed = new Set(pageIds(generated()));
    for (const id of ['FieldControl:own-disabled', 'FieldControl:own-required', 'FieldControl:own-readOnly', 'schemaValidator:version', 'schemaFormValidator:version', 'useControllableState:Slider', 'useControllableState:NumberInput']) {
      assert.ok(listed.has(id), id);
    }
  });

  it('names the ids the brief calls out', () => {
    const listed = new Set(pageIds(generated()));
    for (const id of ['Field:multiple-controls', 'FieldControl:value-without-handler', 'FieldControl:select-multiple', 'FieldControl:no-name', 'NumberInput:step-not-positive', 'NumberInput:no-input', 'Slider:thumb-count-mismatch', 'Slider:step-invalid', 'Slider:thumb-asChild-void']) {
      assert.ok(listed.has(id), id);
    }
  });

  it('every id has a non-empty when, why and fix, and every group link points at a real page', () => {
    for (const group of generated().groups) {
      for (const w of group.warnings) for (const key of ['when', 'why', 'fix']) assert.ok(w[key].trim().length > 0, `${w.id} ${key}`);
      for (const link of group.links) {
        const rel = link.href.replace(/^\/docs\/?/, '');
        const found = existsSync(join(docsRoot, 'content/docs', `${rel}.mdx`)) || existsSync(join(docsRoot, 'content/docs', rel, 'index.mdx'));
        assert.ok(found, `${group.name} links ${link.href}, which is not a page`);
      }
    }
  });

  it('the curated file has exactly one entry per id and no stray keys', () => {
    const keys = Object.keys(curated.ids);
    assert.equal(new Set(keys).size, keys.length);
    assert.deepEqual(keys.slice().sort(), generated().groups.flatMap((g) => g.warnings.map((w) => w.id)).sort());
  });

  it('content folder still contains the Warnings page', () => {
    assert.ok(readdirSync(join(docsRoot, 'content/docs/contract')).includes('warnings.mdx'));
  });
});
