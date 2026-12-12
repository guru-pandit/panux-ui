// Tests for verify-search-index.mjs (docs search backend post-build assertion).
//
// Like verify-barrel-server-import.test.mjs, each case copies the script into a
// throw-away `<tmp>/scripts/` directory beside a fake `content/docs` tree and a
// fake prerendered body at `.next/server/app/api/search.body`, then runs it as a
// child process. The body mimics Orama's "advanced" export just far enough for
// the script's reads (`type`, `docs.docs`, each document's `type`/`url`/`content`).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const scriptSource = join(here, 'verify-search-index.mjs');
const scriptText = readFileSync(scriptSource, 'utf8');
const roots = [];

const FILES = ['index.mdx', 'components/index.mdx', 'components/text.mdx', 'get-started/index.mdx'];

/** Documents that satisfy every expectation for the FILES tree above. */
function goodDocs() {
  return [
    { type: 'page', url: '/docs', content: 'Docs' },
    { type: 'page', url: '/docs/components', content: 'Components' },
    { type: 'page', url: '/docs/components/text', content: 'Text' },
    { type: 'page', url: '/docs/get-started', content: 'Get started' },
    { type: 'heading', url: '/docs/components/text#sizes', content: 'Sizes' },
    { type: 'heading', url: '/docs/components/text#props', content: 'Props' },
    { type: 'text', url: '/docs/components/text#props', content: 'size lineClamp colorScheme as' },
  ];
}

function bodyFor(docs, { type = 'advanced', pad = '' } = {}) {
  const map = {};
  docs.forEach((d, i) => {
    map[String(i)] = d;
  });
  return JSON.stringify({ type, docs: { docs: map }, pad });
}

/** Runs the script against a fixture; returns { status, output }. */
const GOOD_CSS =
  '@media (prefers-reduced-motion:reduce){[data-docs-search]{transition:none;animation:none}}' +
  '[data-docs-search=list] [role=option][aria-selected=true] .text-fd-muted-foreground{color:red}' +
  '@media (forced-colors:active){[data-docs-search=list] [role=option][aria-selected=true]{outline:2px solid Highlight}}';

function run({ body = bodyFor(goodDocs()), omitBody = false, bodyAt, meta, css = GOOD_CSS, cssAt, fakeNext } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'panux-verify-search-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'), { recursive: true });
  copyFileSync(scriptSource, join(root, 'scripts', 'verify-search-index.mjs'));
  mkdirSync(join(root, 'scripts', 'lib'), { recursive: true });
  for (const file of readdirSync(join(here, 'lib')))
    copyFileSync(join(here, 'lib', file), join(root, 'scripts', 'lib', file));
  for (const file of FILES) {
    const target = join(root, 'content', 'docs', file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, '---\ntitle: x\n---\n');
  }
  writeFileSync(
    join(root, 'content', 'docs', 'components', 'meta.json'),
    JSON.stringify(meta ?? { pages: ['index', '---Typography---', 'text'] }),
  );
  mkdirSync(join(root, '.next', 'server', 'app', 'api'), { recursive: true });
  if (!omitBody) {
    const target = join(root, ...(bodyAt ?? '.next/server/app/api/search.body').split('/'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, body);
  }
  if (fakeNext) {
    // A stand-in for `next start -p <port>` that serves `fakeNext` for /api/search.
    writeFileSync(join(root, '.next', 'BUILD_ID'), 'test');
    writeFileSync(join(root, 'package.json'), '{"name":"fixture"}');
    const bin = join(root, 'node_modules', 'next', 'dist', 'bin');
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(root, 'node_modules', 'next', 'package.json'), '{"name":"next","version":"0.0.0"}');
    writeFileSync(
      join(bin, 'next'),
      `const http = require('node:http');
const port = Number(process.argv[process.argv.indexOf('-p') + 1]);
http.createServer((req, res) => {
  if (req.url === '/api/search') { res.end(${JSON.stringify(fakeNext)}); return; }
  res.statusCode = 404; res.end('no');
}).listen(port, '127.0.0.1');
`,
    );
  }
  if (css !== null) {
    const cssFile = join(root, ...(cssAt ?? '.next/static/chunks/app.css').split('/'));
    mkdirSync(dirname(cssFile), { recursive: true });
    writeFileSync(cssFile, css);
  }
  const result = spawnSync(process.execPath, [join(root, 'scripts', 'verify-search-index.mjs')], {
    encoding: 'utf8',
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe('verify-search-index', () => {
  it('reads the prerendered body from .next/server/app/api/search.body', () => {
    // Pinned from a real Next 16.4.3 `next build` of this app.
    const libText = readFileSync(join(here, 'lib', 'next-output.mjs'), 'utf8');
    assert.match(scriptText, /const ROUTE = 'api\/search'/);
    assert.match(libText, /join\(root, '\.next', 'server', 'app', `\$\{route\}\.body`\)/);
    const missing = run({ omitBody: true });
    assert.equal(missing.status, 1);
    assert.match(missing.output, /search\.body does not exist/);
  });

  describe('lookup locations', () => {
    it('finds a body relocated under .next/server/app/api/search/', () => {
      const wrong = run({ bodyAt: '.next/server/app/api/search/body' });
      assert.equal(wrong.status, 1, 'a file named only "body" is not a route body');
      assert.match(wrong.output, /does not exist/);
      const ok = run({ bodyAt: '.next/server/app/api/search/index' });
      assert.equal(ok.status, 0, ok.output);
      assert.match(ok.output, /relocated build output/);
    });

    it('finds a body in the Vercel Build Output API static layout (.vercel/output/static/api/search)', () => {
      const { status, output } = run({ bodyAt: '.vercel/output/static/api/search' });
      assert.equal(status, 0, output);
      assert.match(output, /\.vercel\/output\/static\/api\/search/);
    });

    it('finds a body saved as .vercel/output/static/api/search.json or search.prerender-fallback.body', () => {
      for (const bodyAt of ['.vercel/output/static/api/search.json', '.vercel/output/functions/api/search.prerender-fallback.body']) {
        const { status, output } = run({ bodyAt });
        assert.equal(status, 0, `${bodyAt}: ${output}`);
      }
    });

    it('finds a body relocated to a different folder under .next/server', () => {
      const { status, output } = run({ bodyAt: '.next/server/prerender/api/search.body' });
      assert.equal(status, 0, output);
    });

    it('does not accept a relocated file that is not an Orama export (an html 404 page)', () => {
      const { status, output } = run({ bodyAt: '.vercel/output/static/api/search', body: '<!doctype html><title>404</title>' });
      assert.equal(status, 1);
      assert.match(output, /does not exist/);
    });

    it('still verifies the content of a relocated body (a malformed export fails)', () => {
      const docs = goodDocs().filter((d) => d.url !== '/docs/components/text#sizes');
      const { status, output } = run({ bodyAt: '.vercel/output/static/api/search', body: bodyFor(docs) });
      assert.equal(status, 1);
      assert.match(output, /known heading \/docs\/components\/text#sizes is not indexed/);
    });

    it('falls back to the response of `next start` when no file on disk has the body', () => {
      const { status, output } = run({ omitBody: true, fakeNext: bodyFor(goodDocs()) });
      assert.equal(status, 0, output);
      assert.match(output, /fetched from `next start`/);
    });

    it('still fails on a `next start` response that is empty or oversize (never a silent pass)', () => {
      const empty = run({ omitBody: true, fakeNext: '' });
      assert.equal(empty.status, 1, empty.output);
      assert.match(empty.output, /does not exist/);
      const huge = run({ omitBody: true, fakeNext: bodyFor(goodDocs(), { pad: 'x'.repeat(2_600_000) }) });
      assert.equal(huge.status, 1);
      assert.match(huge.output, /raw size/);
    });

    it('fails loudly when the body is found nowhere', () => {
      const { status, output } = run({ omitBody: true });
      assert.equal(status, 1);
      assert.match(output, /verify-search-index: FAIL: .*search\.body does not exist/);
    });

    it('finds the built CSS wherever the host relocated it (the 2026-12 Vercel build)', () => {
      for (const cssAt of [
        '.vercel/output/static/_next/static/css/app.css',
        '.next/server/app/relocated/app.css',
        '.vercel/output/static/other/place/app.css',
      ]) {
        const { status, output } = run({ cssAt });
        assert.equal(status, 0, `${cssAt}: ${output}`);
      }
    });

    it('still fails when the CSS exists but lacks the rules', () => {
      const { status, output } = run({ css: 'a{color:red}', cssAt: '.vercel/output/static/other/app.css' });
      assert.equal(status, 1);
      assert.match(output, /no prefers-reduced-motion rule/);
    });

    it('reads the built CSS from the Vercel static layout too', () => {
      // run() writes css under .next; an absent .next css with the .vercel copy must pass
      const { status, output } = run({ css: null });
      assert.equal(status, 1);
      assert.match(output, /no prefers-reduced-motion rule/);
    });
  });

  it('passes on a body that satisfies every expectation', () => {
    const { status, output } = run();
    assert.equal(status, 0, output);
    assert.match(output, /verify-search-index: OK \(4 pages/);
  });

  it('fails when the export is not an advanced Orama export', () => {
    const { status, output } = run({ body: bodyFor(goodDocs(), { type: 'simple' }) });
    assert.equal(status, 1);
    assert.match(output, /expected "advanced"/);
  });

  it('fails when an MDX page has no page document', () => {
    const docs = goodDocs().filter((d) => !(d.type === 'page' && d.url === '/docs/get-started'));
    const { status, output } = run({ body: bodyFor(docs) });
    assert.equal(status, 1);
    assert.match(output, /no page document for \/docs\/get-started/);
  });

  it('fails when meta.json lists a component whose page is not indexed', () => {
    const { status, output } = run({ meta: { pages: ['index', 'text', 'ghost'] } });
    assert.equal(status, 1);
    assert.match(output, /no page document for \/docs\/components\/ghost/);
  });

  it('fails when a known heading is missing', () => {
    const docs = goodDocs().filter((d) => d.url !== '/docs/components/text#sizes');
    const { status, output } = run({ body: bodyFor(docs) });
    assert.equal(status, 1);
    assert.match(output, /known heading \/docs\/components\/text#sizes is not indexed/);
  });

  it('fails when code-fence text leaked into the index', () => {
    const leak = { type: 'text', url: '/docs/components/text', content: 'import { Text } from "@panux-ui/react";' };
    const { status, output } = run({ body: bodyFor([...goodDocs(), leak]) });
    assert.equal(status, 1);
    assert.match(output, /code-fence text leaked into the index/);
  });

  it('fails when the sample component prop names are not indexed', () => {
    const docs = goodDocs().map((d) =>
      d.type === 'text' && d.url.endsWith('#props') ? { ...d, content: 'size as' } : d,
    );
    const { status, output } = run({ body: bodyFor(docs) });
    assert.equal(status, 1);
    assert.match(output, /prop name lineClamp is not indexed/);
    assert.match(output, /prop name colorScheme is not indexed/);
  });

  it('fails when the raw body exceeds the raw ceiling', () => {
    const { status, output } = run({ body: bodyFor(goodDocs(), { pad: 'x'.repeat(2_600_000) }) });
    assert.equal(status, 1);
    assert.match(output, /raw size \d+ B exceeds 2500000 B/);
  });

  it('accepts a raw body above the old 2.0 MB ceiling and under the raised 2.5 MB one (the raise is real)', () => {
    for (const size of [2_100_000, 2_450_000]) {
      const { status, output } = run({ body: bodyFor(goodDocs(), { pad: 'x'.repeat(size) }) });
      assert.equal(status, 0, output);
      assert.doesNotMatch(output, /raw size/);
    }
  });

  it('fails when the gzipped body exceeds the gzip ceiling', () => {
    // Pseudo-random base-36 text gzips to well over 400 KB at this length.
    let pad = '';
    let seed = 1;
    while (pad.length < 1_900_000) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      pad += seed.toString(36);
    }
    const { status, output } = run({ body: bodyFor(goodDocs(), { pad }) });
    assert.equal(status, 1);
    assert.match(output, /gzip size \d+ B exceeds 409600 B/);
  });

  it('fails when the body is not JSON, or JSON that is not an object', () => {
    for (const body of ['<!doctype html><title>404</title>', '{"type":"advanced"', 'null', '42']) {
      const { status, output } = run({ body });
      assert.equal(status, 1, body);
      assert.match(output, /body is not JSON|body is not a JSON object/);
      assert.doesNotMatch(output, /TypeError/);
    }
  });

  it('fails when a stale page document has no MDX file', () => {
    const docs = [...goodDocs(), { type: 'page', url: '/docs/components/removed', content: 'Removed' }];
    const { status, output } = run({ body: bodyFor(docs) });
    assert.equal(status, 1);
    assert.match(output, /stale page document for \/docs\/components\/removed/);
  });

  it('fails when the built CSS has no reduced-motion rule for the search dialog', () => {
    for (const css of [
      '[data-docs-search=list] [role=option][aria-selected=true] .x{color:red}',
      '@media (prefers-reduced-motion:reduce){.other{animation:none}}[data-docs-search=list] [role=option][aria-selected=true] .x{color:red}',
      null,
    ]) {
      const { status, output } = run({ css });
      assert.equal(status, 1, String(css));
      assert.match(output, /no prefers-reduced-motion rule for \[data-docs-search\]/);
    }
  });

  it('fails when the built CSS has no active-result contrast rule', () => {
    const { status, output } = run({
      css: '@media (prefers-reduced-motion:reduce){[data-docs-search]{animation:none}}',
    });
    assert.equal(status, 1);
    assert.match(output, /no active-result contrast rule/);
  });

  it('fails when the built CSS has no forced-colors outline rule for the active result', () => {
    const { status, output } = run({
      css:
        '@media (prefers-reduced-motion:reduce){[data-docs-search]{animation:none}}' +
        '[data-docs-search=list] [role=option][aria-selected=true] .x{color:red}',
    });
    assert.equal(status, 1);
    assert.match(output, /no forced-colors outline rule/);
  });

  it('accepts the same rules written unminified with quoted attribute values', () => {
    const css =
      '@media (prefers-reduced-motion: reduce) {\n  [data-docs-search] {\n    animation: none;\n  }\n}\n' +
      "[data-docs-search='list'] [role='option'][aria-selected='true'] .x { color: red; }" +
      "\n@media (forced-colors: active) {\n  [data-docs-search='list'] [role='option'][aria-selected='true'] {\n    outline: 2px solid Highlight;\n  }\n}";
    const { status, output } = run({ css });
    assert.equal(status, 0, output);
  });
});

describe('verify-search-index markup and url rules', () => {
  const withDoc = (doc) => ({ body: bodyFor([...goodDocs(), doc]) });

  it('passes prose that documents tags only inside inline-code spans', () => {
    const { status, output } = run(
      withDoc({ type: 'text', url: '/docs/components/text', content: 'Render `<Text>` and `a < b` here' }),
    );
    assert.equal(status, 0, output);
  });

  for (const [name, content] of [
    ['an html tag', 'before <img src=x onerror=alert(1)> after'],
    ['a closing tag', 'oops </div> here'],
    ['a comment or doctype opener', 'text <!-- hidden -->'],
    ['an escaped angle bracket entity', 'shown as &lt;b&gt; text'],
    ['a backslash-escaped angle bracket', 'escaped \\<b> text'],
  ]) {
    it('fails on markup-looking text outside inline code: ' + name, () => {
      const { status, output } = run(withDoc({ type: 'text', url: '/docs/components/text', content }));
      assert.equal(status, 1);
      assert.match(output, /markup-looking text outside inline code/);
    });
  }

  it('passes a heading url and a page url in the same-site docs shape', () => {
    const { status, output } = run(withDoc({ type: 'heading', url: '/docs/styling#css-variables', content: 'CSS' }));
    assert.equal(status, 0, output);
  });

  for (const [name, doc] of [
    ['an absolute external url', { type: 'text', url: 'https://evil.example/x', content: 'x' }],
    ['a protocol-relative url', { type: 'text', url: '//evil.example/x', content: 'x' }],
    ['a javascript url', { type: 'text', url: 'javascript:alert(1)', content: 'x' }],
    ['a non-docs path', { type: 'text', url: '/api/search', content: 'x' }],
    ['an upper-case fragment', { type: 'text', url: '/docs/components/text#Sizes', content: 'x' }],
    ['an external flag', { type: 'text', url: '/docs/components/text', content: 'x', external: true }],
  ]) {
    it('fails on a document with ' + name, () => {
      const { status, output } = run(withDoc(doc));
      assert.equal(status, 1);
      assert.match(output, /outside the same-site docs paths or an external flag/);
    });
  }
});
