// Tests for verify-spec.mjs (post-build assertion for /llms.txt, /panux.spec.json
// and /panux.spec.schema.json). `checkBodies` is exercised directly against the
// real generated files with one mutation per case; the script's missing-body
// behaviour is checked by running a copy of it from a throw-away directory
// inside apps/docs (so `zod` and `typescript` resolve).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { SITE_URL } from './lib/site.mjs';
import {
  LEAK_PATTERN,
  MAX_LLMS_BYTES,
  MAX_SCHEMA_BYTES,
  VALIDATION_ADAPTER_CONVENTION,
  VALIDATION_CONVENTION,
  MAX_SPEC_GZIP_BYTES,
  MAX_SPEC_RAW_BYTES,
  checkBodies,
  urlForFile,
} from './verify-spec.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(here, '..');
const repoRoot = resolve(docsRoot, '..', '..');
const scriptText = readFileSync(join(here, 'verify-spec.mjs'), 'utf8');
const roots = [];
after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

const generated = (file) => readFileSync(join(docsRoot, '.generated', file), 'utf8');
const registry = JSON.parse(readFileSync(join(docsRoot, 'lib', 'component-registry.json'), 'utf8'));
const specText = generated('panux.spec.json');
const llmsText = generated('llms.txt');
const schemaText = generated('panux.spec.schema.json');
const spec = JSON.parse(specText);

const docsUrls = new Set([
  '/docs',
  '/docs/theming',
  ...registry.map((c) => `/docs/components/${c.slug}`),
]);
const cssFor = (subpath) => {
  try {
    return readFileSync(join(repoRoot, 'packages', 'react', 'dist', `${subpath}.css`), 'utf8');
  } catch {
    return null;
  }
};

const check = (overrides = {}) =>
  checkBodies({ specText, llmsText, schemaText, registry, docsUrls, cssFor, ...overrides });

const mutated = (change) => {
  const copy = JSON.parse(JSON.stringify(spec));
  change(copy);
  return JSON.stringify(copy);
};

describe('verify-spec checkBodies', () => {
  it('accepts the generated bodies', () => {
    assert.deepEqual(check(), []);
  });

  it('requires the validation convention line in llms.txt while Field is in the spec, and forbids it without Field', () => {
    assert.ok(spec.components.some((c) => c.slug === 'field'), 'fixture assumes Field is built');
    assert.ok(llmsText.includes(VALIDATION_CONVENTION));
    const without = llmsText.replace(`- ${VALIDATION_CONVENTION}\n`, '');
    assert.notEqual(without, llmsText);
    assert.match(
      check({ llmsText: without }).join('\n'),
      /llms\.txt must state the validation convention/,
    );
    const noField = mutated((s) => {
      s.components = s.components.filter((c) => c.slug !== 'field');
    });
    assert.match(
      check({ specText: noField }).join('\n'),
      /llms\.txt states the validation convention but Field is not in the spec/,
    );
  });

  it('requires the schemaValidator convention line exactly once while the Validation entry exists, and forbids it without', () => {
    assert.ok(llmsText.includes(VALIDATION_ADAPTER_CONVENTION), 'fixture assumes the line is built');
    assert.deepEqual(check({ validationEntry: true }), []);
    const missing = llmsText.replace(`- ${VALIDATION_ADAPTER_CONVENTION}\n`, '');
    assert.notEqual(missing, llmsText);
    assert.match(
      check({ llmsText: missing, validationEntry: true }).join('\n'),
      /schemaValidator convention exactly once while the Validation entry exists \(found 0\)/,
    );
    const stale = llmsText.replace(VALIDATION_ADAPTER_CONVENTION, 'A stale line.');
    assert.match(check({ llmsText: stale, validationEntry: true }).join('\n'), /found 0/);
    const twice = llmsText.replace(
      `- ${VALIDATION_ADAPTER_CONVENTION}\n`,
      `- ${VALIDATION_ADAPTER_CONVENTION}\n- ${VALIDATION_ADAPTER_CONVENTION}\n`,
    );
    assert.match(check({ llmsText: twice, validationEntry: true }).join('\n'), /found 2/);
    assert.match(
      check({ validationEntry: false }).join('\n'),
      /states the schemaValidator convention but the Validation entry does not exist/,
    );
  });

  it('rejects a body that is not JSON', () => {
    assert.match(check({ specText: 'nope' }).join('\n'), /not JSON/);
  });

  it('rejects a spec that breaks the schema (an unknown key, a missing required field)', () => {
    const extra = mutated((s) => {
      s.components[0].surprise = 1;
    });
    assert.match(check({ specText: extra }).join('\n'), /spec schema/);
    const missing = mutated((s) => {
      delete s.components[0].parts;
    });
    assert.match(check({ specText: missing }).join('\n'), /spec schema/);
  });

  it('rejects a registry component missing from the spec', () => {
    const text = mutated((s) => {
      s.components = s.components.filter((c) => c.slug !== 'text');
    });
    assert.match(
      check({ specText: text }).join('\n'),
      /registry component text is missing from the spec/,
    );
  });

  it('accepts a valid composes (a slug that is a spec component, no cycle)', () => {
    const text = mutated((s) => {
      s.components.find((c) => c.slug === 'heading').composes = ['text'];
    });
    assert.deepEqual(check({ specText: text }), []);
  });

  it('rejects a composes slug that is not a component in the spec', () => {
    const text = mutated((s) => {
      s.components.find((c) => c.slug === 'heading').composes = ['ghost-button'];
    });
    assert.match(
      check({ specText: text }).join('\n'),
      /spec component heading composes ghost-button, which is not in the spec/,
    );
  });

  it('rejects a composition cycle, naming it', () => {
    const text = mutated((s) => {
      s.components.find((c) => c.slug === 'heading').composes = ['text'];
      s.components.find((c) => c.slug === 'text').composes = ['heading'];
    });
    assert.match(
      check({ specText: text }).join('\n'),
      /spec composes cycle: heading -> text -> heading/,
    );
  });

  it('rejects a composes value the schema forbids (an invalid slug, an empty list)', () => {
    for (const bad of [['Text'], [], 'text']) {
      const text = mutated((s) => {
        s.components.find((c) => c.slug === 'heading').composes = bad;
      });
      assert.match(check({ specText: text }).join('\n'), /spec schema/, JSON.stringify(bad));
    }
  });

  it('rejects a cssVariables entry the built CSS does not declare, or declares differently', () => {
    const unknown = mutated((s) => {
      s.components.find((c) => c.slug === 'blockquote').cssVariables[0].name =
        '--panux-blockquote-made-up';
    });
    assert.match(
      check({ specText: unknown }).join('\n'),
      /--panux-blockquote-made-up is not declared/,
    );
    const other = mutated((s) => {
      s.components.find((c) => c.slug === 'blockquote').cssVariables[0].default = '9px';
    });
    assert.match(check({ specText: other }).join('\n'), /differs from the built CSS/);
  });

  it('rejects a string value of undefined, NaN or [object Object]', () => {
    for (const bad of ['undefined', 'NaN', '[object Object]']) {
      const text = mutated((s) => {
        const props = s.components[0].parts[0].props;
        props[Object.keys(props)[0]].default = bad;
      });
      assert.match(check({ specText: text }).join('\n'), /string value/);
    }
  });

  it('allows the word undefined inside prose', () => {
    assert.ok(
      specText.includes('undefined'),
      'fixture assumption: real descriptions mention undefined',
    );
    assert.deepEqual(check(), []);
  });

  it('rejects local paths and node_modules in any body', () => {
    for (const leak of ['D:\\PROJECTS\\x', 'C:\\Users\\a', '/Users/me/x', 'node_modules/foo']) {
      const text = mutated((s) => {
        s.components[0].description = `see ${leak}`;
      });
      assert.match(check({ specText: text }).join('\n'), /local path/);
    }
    assert.match(check({ llmsText: `${llmsText}\nD:\\x\n` }).join('\n'), /local path/);
  });

  it('rejects a spec over the raw size ceiling', () => {
    const text = mutated((s) => {
      s.components[0].description = 'x'.repeat(MAX_SPEC_RAW_BYTES);
    });
    assert.match(check({ specText: text }).join('\n'), /raw size/);
  });

  it('rejects a schema that differs from the zod schema', () => {
    const broken = JSON.parse(schemaText);
    broken.required = [];
    assert.match(check({ schemaText: JSON.stringify(broken) }).join('\n'), /JSON Schema differs/);
  });

  it('rejects an llms.txt without the H1, with a registry component missing or duplicated, or with a dead link', () => {
    assert.match(
      check({ llmsText: llmsText.replace('# Panux UI', '# Other') }).join('\n'),
      /must start with the H1/,
    );
    const without = llmsText
      .split('\n')
      .filter((l) => !l.startsWith(`- [Text](${SITE_URL}/docs/components/text)`))
      .join('\n');
    assert.match(check({ llmsText: without }).join('\n'), /links text 0 time/);
    const twice = `${llmsText}\n- [Text](${SITE_URL}/docs/components/text): again\n`;
    assert.match(check({ llmsText: twice }).join('\n'), /links text 2 time/);
    const dead = llmsText.replace('/docs/components/em)', '/docs/components/nope)');
    assert.match(check({ llmsText: dead }).join('\n'), /is not a docs page url or a spec url/);
  });

  it('rejects an llms.txt over its size ceiling', () => {
    assert.match(
      check({ llmsText: `${llmsText}${'x'.repeat(MAX_LLMS_BYTES)}` }).join('\n'),
      /llms\.txt size/,
    );
  });

  it('keeps the real bodies inside the ceilings', () => {
    assert.ok(Buffer.byteLength(specText) < MAX_SPEC_RAW_BYTES);
    assert.ok(Buffer.byteLength(llmsText) < MAX_LLMS_BYTES);
    assert.ok(spec.components.length >= 23);
  });
});

describe('verify-spec script', () => {
  it('reads the prerendered bodies from .next/server/app/<route>.body', () => {
    const libText = readFileSync(join(here, 'lib', 'next-output.mjs'), 'utf8');
    assert.match(libText, /join\(root, '\.next', 'server', 'app', `\$\{route\}\.body`\)/);
    for (const route of ['panux.spec.json', 'panux.spec.schema.json', 'llms.txt']) {
      assert.ok(scriptText.includes(`'${route}'`), `${route} is not read`);
    }
  });

  it('fails with a "run next build" message when a body does not exist', () => {
    const root = mkdtempSync(join(docsRoot, '.tmp-verify-spec-'));
    roots.push(root);
    const scripts = join(root, 'scripts');
    mkdirSync(scripts, { recursive: true });
    for (const file of ['verify-spec.mjs', 'spec-schema.mjs']) {
      copyFileSync(join(here, file), join(scripts, file));
    }
    mkdirSync(join(scripts, 'lib'), { recursive: true });
    for (const file of readdirSync(join(here, 'lib')))
      copyFileSync(join(here, 'lib', file), join(scripts, 'lib', file));
    const result = spawnSync(process.execPath, [join(scripts, 'verify-spec.mjs')], {
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /does not exist .*run `next build` first/);
    // Repo-relative on purpose: a build log must not carry the checkout path.
    assert.match(result.stderr, /\.next\/server\/app\/panux\.spec\.json\.body does not exist/);
    assert.doesNotMatch(result.stderr, /[A-Za-z]:[\\/]|\/Users\/|\/tmp\//);
  });
});

// ===========================================================================
// FD0 M1c test review (S10). Cases that began as `todo` pins of a confirmed gap are
// ordinary tests now that the verifier is fixed (review-fix pass B).
// ===========================================================================

/** The spec text with component 0's description padded so the whole body is exactly `target` bytes. */
const specOfSize = (target) => {
  const probe = mutated((s) => {
    s.components[0].description = 'x';
  });
  const n = target - Buffer.byteLength(probe) + 1;
  const text = mutated((s) => {
    s.components[0].description = 'x'.repeat(n);
  });
  assert.equal(Buffer.byteLength(text), target);
  return text;
};

describe('verify-spec size ceilings', () => {
  it('pins the documented ceilings', () => {
    assert.equal(MAX_SPEC_RAW_BYTES, 320_000);
    assert.equal(MAX_SPEC_GZIP_BYTES, 45_000);
    assert.equal(MAX_LLMS_BYTES, 20_000);
    assert.equal(MAX_SCHEMA_BYTES, 30_000);
  });

  it('accepts a spec of exactly the raw ceiling and rejects one byte more', () => {
    const atLimit = check({ specText: specOfSize(MAX_SPEC_RAW_BYTES) });
    assert.deepEqual(
      atLimit.filter((m) => /size/.test(m)),
      [],
    );
    const over = check({ specText: specOfSize(MAX_SPEC_RAW_BYTES + 1) });
    assert.match(over.join('\n'), /spec raw size 320001 B exceeds 320000 B/);
  });

  it('rejects a spec over the gzip ceiling even when it is under the raw ceiling', () => {
    // Random bytes do not compress: 40 kB of them (about 53 kB of base64) add about 40 kB of gzip,
    // which lifts the real spec (about 35 kB gzip once minified in FB-0) over the 45 kB ceiling while the raw size
    // (about 204 kB plus 53 kB) stays under the 320 kB one. Resize this if the real spec grows by a third.
    const noise = randomBytes(40_000).toString('base64');
    const text = mutated((s) => {
      s.components[0].description = noise;
    });
    assert.ok(Buffer.byteLength(text) < MAX_SPEC_RAW_BYTES);
    const failures = check({ specText: text }).join('\n');
    assert.match(failures, /spec gzip size \d+ B exceeds 45000 B/);
    assert.doesNotMatch(failures, /raw size/);
  });

  it('accepts a schema body of exactly the ceiling and rejects one byte more (trailing whitespace keeps it valid JSON)', () => {
    const padded = (bytes) => schemaText + ' '.repeat(bytes - Buffer.byteLength(schemaText));
    assert.deepEqual(
      check({ schemaText: padded(MAX_SCHEMA_BYTES) }).filter((m) => /size/.test(m)),
      [],
    );
    assert.match(
      check({ schemaText: padded(MAX_SCHEMA_BYTES + 1) }).join('\n'),
      /schema size 30001 B exceeds 30000 B/,
    );
  });

  it('accepts an llms.txt of exactly the ceiling and rejects one byte more', () => {
    const padded = (bytes) => llmsText + 'x'.repeat(bytes - Buffer.byteLength(llmsText));
    assert.deepEqual(
      check({ llmsText: padded(MAX_LLMS_BYTES) }).filter((m) => /size/.test(m)),
      [],
    );
    assert.match(
      check({ llmsText: padded(MAX_LLMS_BYTES + 1) }).join('\n'),
      /llms\.txt size 20001 B exceeds 20000 B/,
    );
  });
});

describe('verify-spec leak and value patterns', () => {
  const specWith = (leak) =>
    mutated((s) => {
      s.components[0].description = `see ${leak}`;
    });

  it('flags the string value "null" (a JSON null is fine)', () => {
    assert.match(
      check({ specText: specWith('x').replace('"see x"', '"null"') }).join('\n'),
      /string value "null"/,
    );
    assert.deepEqual(check(), [], 'the real spec has JSON nulls and must stay clean');
  });

  it('allows the text "null" as a prop default (a real TypeScript default), and nowhere else', () => {
    const asDefault = mutated((s) => {
      const props = s.components[0].parts[0].props;
      props[Object.keys(props)[0]].default = 'null';
    });
    assert.deepEqual(check({ specText: asDefault }), []);
    const asType = mutated((s) => {
      const props = s.components[0].parts[0].props;
      props[Object.keys(props)[0]].type = 'null';
    });
    assert.match(check({ specText: asType }).join('\n'), /string value "null"/);
  });

  it('flags a Windows path, a mac and a Linux home path, and node_modules, in the spec, the schema and llms.txt', () => {
    for (const leak of [
      'C:\\Windows\\x',
      '/Users/me/x',
      '/home/runner/work/x',
      'a/node_modules/b',
      'D:\\x',
    ]) {
      assert.match(check({ specText: specWith(leak) }).join('\n'), /local path/, `spec ${leak}`);
      assert.match(
        check({ schemaText: schemaText.replace(/\}\s*$/, `,"x":${JSON.stringify(leak)}}`) }).join(
          '\n',
        ),
        /schema contains a local path/,
        `schema ${leak}`,
      );
      assert.match(
        check({ llmsText: `${llmsText}\n${leak}\n` }).join('\n'),
        /llms\.txt contains a local path/,
        `llms ${leak}`,
      );
    }
  });

  it('does not flag prose that merely ends a word with a colon and a newline escape (overflow:\\nhidden)', () => {
    const text = mutated((s) => {
      s.components[0].description = 'sets overflow:\nhidden on the box';
    });
    assert.ok(text.includes('overflow:\\nhidden'));
    assert.deepEqual(check({ specText: text }), []);
  });

  it('does not flag lowercase drive-like words or URLs with a scheme and a colon (https://, a:b)', () => {
    const text = mutated((s) => {
      s.components[0].description = 'ratio a:b, see https://example.com/x';
    });
    assert.deepEqual(check({ specText: text }), []);
  });

  const EXTENDED_LEAKS = [
    'import("D:/PROJECTS/vessel/packages/react/src/X").Y',
    "import('./local').Y",
    'D:/PROJECTS/x',
    'c:/Users/me/x',
    'file:///D:/x/y',
    'file:/x',
    '\\\\server\\share\\x',
    '\\\\fileserver.corp\\public',
    '/root/.cache/x',
    '/tmp/build-123/x',
    '/var/folders/zz/x',
    '/private/var/x',
    '/home/Alice/x',
    '/HOME/alice/x',
    '/vercel/path0/apps/docs',
    '/github/workspace/apps',
    '/home/runner/work/x',
    '/runner/_work/x',
  ];

  it('flags a forward-slash drive path, import() type strings, file: and UNC urls, and CI/home/tmp roots, in all three bodies', () => {
    for (const leak of EXTENDED_LEAKS) {
      assert.match(check({ specText: specWith(leak) }).join('\n'), /local path/, `spec ${leak}`);
      assert.match(
        check({
          schemaText: schemaText.replace(/\}\s*$/, `,"x":${JSON.stringify(leak)}}`),
        }).join('\n'),
        /schema contains a local path/,
        `schema ${leak}`,
      );
      assert.match(
        check({ llmsText: `${llmsText}\n${leak}\n` }).join('\n'),
        /llms\.txt contains a local path/,
        `llms ${leak}`,
      );
    }
  });

  it('does not flag legitimate content: the https $schema, token-driven, JSON newline escapes, a docs path with "home", regex patterns in the schema', () => {
    for (const fine of [
      'https://panux-ui.vercel.app/docs/components/text',
      'https://json-schema.org/draft/2020-12/schema',
      'a token-driven design system',
      'sets overflow:\nhidden',
      '{"d":"overflow:\\nhidden"}',
      '/docs/home/intro',
      '^\\\\d+\\\\.\\\\d+\\\\.\\\\d+$',
      'ratio a:b and 4:3/2',
      'the profile: and the file: separator',
      'filename: x',
    ]) {
      assert.equal(LEAK_PATTERN.test(fine), false, JSON.stringify(fine));
    }
  });

  it('the real generated bodies contain none of the extended leak patterns', () => {
    for (const [name, text] of [
      ['spec', specText],
      ['schema', schemaText],
      ['llms', llmsText],
    ]) {
      assert.equal(LEAK_PATTERN.test(text), false, name);
    }
    assert.ok(specText.includes(SITE_URL), 'the real spec carries the absolute docs urls');
  });
});

describe('verify-spec structure checks', () => {
  it('rejects a spec component with a category that is not in the registry, and a docsUrl that is not a page', () => {
    const stray = mutated((s) => {
      s.components.push({ ...s.components[0], slug: 'stray', subpath: 'text' });
    });
    assert.match(
      check({ specText: stray }).join('\n'),
      /stray has a category but is not in the registry/,
    );
    const dead = mutated((s) => {
      s.components[0].docsPath = '/docs/components/nope';
    });
    assert.match(
      check({ specText: dead }).join('\n'),
      /links to \/docs\/components\/nope, which is not a docs page/,
    );
  });

  it('reports a cssVariables entry when the stylesheet is missing entirely', () => {
    const failures = check({ cssFor: () => null }).join('\n');
    assert.match(failures, /blockquote: cssVariables --panux-blockquote-[a-z-]+ is not declared/);
  });

  it('rejects an llms.txt with the sections in the wrong order, a missing blockquote or a missing spec link', () => {
    const swapped = llmsText
      .replace('## Machine-readable', '## Conventions2')
      .replace('## Conventions\n', '## Machine-readable\n')
      .replace('## Conventions2', '## Conventions');
    assert.match(check({ llmsText: swapped }).join('\n'), /H2 sections are/);
    const noQuote = llmsText
      .split('\n')
      .filter((l) => !l.startsWith('> '))
      .join('\n');
    assert.match(check({ llmsText: noQuote }).join('\n'), /no blockquote summary/);
    const noSchemaLink = llmsText.replace('/panux.spec.schema.json)', '/elsewhere)');
    assert.match(
      check({ llmsText: noSchemaLink }).join('\n'),
      /does not link https:\/\/panux-ui\.vercel\.app\/panux\.spec\.schema\.json/,
    );
    assert.match(
      check({ llmsText: llmsText.replace('undefined', 'x') + '\nundefined\n' }).join('\n'),
      /undefined, NaN or \[object Object\]/,
    );
  });

  it('rejects a schema body that is not JSON', () => {
    assert.match(check({ schemaText: '{' }).join('\n'), /schema.json body is not JSON/);
  });

  const withTextLine = (suffix) =>
    llmsText.replace(
      new RegExp(
        `^(- \\[Text\\]\\(${SITE_URL.replace(/\./g, '\\.')}/docs/components/text\\): .*)$`,
        'm',
      ),
      `$1${suffix}`,
    );

  it('rejects a second, off-site Markdown link inside a component line of llms.txt (every link is checked, not the first)', () => {
    const evil = withTextLine(' See [x](https://evil.example).');
    assert.notEqual(evil, llmsText);
    assert.match(
      check({ llmsText: evil }).join('\n'),
      /link https:\/\/evil\.example is not a docs page url or a spec url/,
    );
  });

  it('rejects a relative link, a link to a docs page that does not exist, and a link on another origin', () => {
    for (const target of [
      '/docs/components/text',
      'http://panux-ui.vercel.app/docs',
      'https://panux-ui.vercel.app.evil.example/docs',
    ]) {
      const failures = check({ llmsText: withTextLine(` [y](${target})`) }).join('\n');
      assert.match(failures, /is not a docs page url or a spec url/, target);
    }
  });

  it('rejects a "](" that is not part of a well-formed link, and accepts an escaped one', () => {
    assert.match(
      check({ llmsText: withTextLine(' broken ](https://evil.example') }).join('\n'),
      /link openers/,
    );
    assert.deepEqual(check({ llmsText: withTextLine(' note \\](not a link') }), []);
  });

  it('accepts a component line whose name carries escaped brackets and parentheses', () => {
    const escaped = llmsText.replace('- [Text](', '- [Te\\]x\\(t\\)](');
    assert.notEqual(escaped, llmsText);
    assert.deepEqual(check({ llmsText: escaped }), []);
  });
});

describe('verify-spec: schema policy, urls and the independent CSS oracle', () => {
  it('rejects a category that is neither null nor a registry category (the schema itself treats it as an open string)', () => {
    const text = mutated((s) => {
      s.components[0].category = 'Overlays';
    });
    assert.match(
      check({ specText: text }).join('\n'),
      /components\.0\.category: "Overlays" is not a registry category/,
    );
  });

  it('rejects a docsUrl that is not SITE_URL plus its docsPath', () => {
    const text = mutated((s) => {
      s.components[0].docsUrl = `${SITE_URL}/docs/components/text`;
    });
    assert.match(
      check({ specText: text }).join('\n'),
      /docsUrl .* is not https:\/\/panux-ui\.vercel\.app plus its docsPath/,
    );
  });

  it('accepts an extra key in the spec for the served schema but still fails the strict check', () => {
    const text = mutated((s) => {
      s.components[0].futureKey = 1;
    });
    const failures = check({ specText: text }).join('\n');
    assert.match(failures, /spec schema/);
    assert.doesNotMatch(failures, /served \(permissive\) schema/);
  });

  it('rejects a served schema that forbids unknown keys, or has no $id, or a wrong one', () => {
    const strict = JSON.parse(schemaText);
    strict.additionalProperties = false;
    assert.match(check({ schemaText: JSON.stringify(strict) }).join('\n'), /forbids unknown keys/);
    const noId = JSON.parse(schemaText);
    delete noId.$id;
    assert.match(check({ schemaText: JSON.stringify(noId) }).join('\n'), /\$id is undefined/);
  });

  const css = (body) => (subpath) => (subpath === 'blockquote' ? body : cssFor(subpath));
  const blockquote = () => spec.components.find((c) => c.slug === 'blockquote');

  it("flags a variable the CSS declares in the component's own namespace that the spec does not list", () => {
    const real = cssFor('blockquote');
    const extra = css(`${real}\n.x{--panux-blockquote-brand-new:1px}`);
    assert.match(
      check({ cssFor: extra }).join('\n'),
      /blockquote: dist\/blockquote\.css declares --panux-blockquote-brand-new but the spec does not list it/,
    );
  });

  it("flags a --panux- declaration in no component namespace, and ignores another component's (composed) one", () => {
    const real = cssFor('blockquote');
    assert.match(
      check({ cssFor: css(`${real}\n.x{--panux-space-4:1rem}`) }).join('\n'),
      /declares --panux-space-4, in no component's namespace/,
    );
    assert.deepEqual(check({ cssFor: css(`${real}\n.x{--panux-text-size:1px}`) }), []);
  });

  it("checks a declared value that contains a semicolon, without the generator's parser", () => {
    const url = 'url("data:image/svg+xml;utf8,<svg/>")';
    const name = blockquote().cssVariables[0].name;
    const withUrl = mutated((s) => {
      s.components.find((c) => c.slug === 'blockquote').cssVariables[0].default = url;
    });
    const sheet = `.a{${name}:${url};${name}:9px}`; // the first declaration is the documented one
    const rest = blockquote()
      .cssVariables.slice(1)
      .map((v) => `${v.name}:${v.default}`)
      .join(';');
    assert.deepEqual(check({ specText: withUrl, cssFor: css(`${sheet}.b{${rest}}`) }), []);
    // The default is the base rule's first declaration, so a later rule that declares the url does not satisfy it ...
    const later = `.a{${name}:9px}.b{${name}:${url};${rest}}`;
    assert.match(
      check({ specText: withUrl, cssFor: css(later) }).join('\n'),
      /differs from the built CSS/,
    );
    // ... and neither does a value the CSS never declares for that name.
    const never = `.a{${name}:9px}.b{${rest}}`;
    assert.match(
      check({ specText: withUrl, cssFor: css(never) }).join('\n'),
      /differs from the built CSS/,
    );
  });

  it('picks the default by rule: a wrong-variant default (the first colour scheme class) is rejected', () => {
    const tag = spec.components.find((c) => c.slug === 'tag');
    const variable = tag.cssVariables.find((v) => v.name === '--panux-tag-scheme-solid');
    assert.equal(variable.default, 'var(--panux-neutral-solid)', 'fixture assumes the neutral default');
    const wrong = mutated((s) => {
      s.components
        .find((c) => c.slug === 'tag')
        .cssVariables.find((v) => v.name === '--panux-tag-scheme-solid').default =
        'var(--panux-accent-solid)';
    });
    assert.match(check({ specText: wrong }).join('\n'), /tag: --panux-tag-scheme-solid default .* differs from the built CSS/);
  });

  it('a variable only a non-default variant declares has no default to match (the null case is rejected)', () => {
    const sheet = '.panux-x-1abcdef0{--panux-tag-bg:1}.panux-tag-colorscheme-danger-1abcdef1{--panux-tag-only:red}';
    const withVar = mutated((s) => {
      s.components.find((c) => c.slug === 'tag').cssVariables.push({
        name: '--panux-tag-only',
        part: 'Root',
        default: 'red',
      });
    });
    const realTagCss = cssFor('tag');
    const mixed = (subpath) => (subpath === 'tag' ? `${realTagCss}\n${sheet}` : cssFor(subpath));
    assert.match(
      check({ specText: withVar, cssFor: mixed }).join('\n'),
      /--panux-tag-only default "red" differs from the built CSS \(declared only by non-default variants\)/,
    );
  });

  it('accepts a listed variable the CSS only reads, when its default is the read fallback, and rejects the rest', () => {
    const withRead = (value) =>
      mutated((s) => {
        s.components
          .find((c) => c.slug === 'blockquote')
          .cssVariables.push({ name: '--panux-blockquote-written-inline', part: 'Root', default: value });
      });
    const real = cssFor('blockquote');
    const reads = css(`${real}\n.x{inline-size:calc(var(--panux-blockquote-written-inline, 0) * 100%)}`);
    assert.deepEqual(check({ specText: withRead('0'), cssFor: reads }), []);
    assert.match(
      check({ specText: withRead('1'), cssFor: reads }).join('\n'),
      /--panux-blockquote-written-inline default "1" differs from the read fallback "0"/,
    );
    const bare = css(`${real}\n.x{inline-size:var(--panux-blockquote-written-inline)}`);
    assert.match(
      check({ specText: withRead('0'), cssFor: bare }).join('\n'),
      /--panux-blockquote-written-inline is not declared in dist\/blockquote\.css/,
    );
  });

  it("the verifier does not import the generator's CSS parser (independent oracle)", () => {
    assert.doesNotMatch(scriptText, /from '\.\/generate-spec\.mjs'/);
    assert.doesNotMatch(scriptText, /parseCssVariables/);
  });
});

describe('urlForFile', () => {
  it('maps component pages, directory index pages and the root index to docs urls', () => {
    const contentDir = join('a', 'content', 'docs');
    assert.equal(
      urlForFile(contentDir, join(contentDir, 'components', 'text.mdx')),
      '/docs/components/text',
    );
    assert.equal(urlForFile(contentDir, join(contentDir, 'theming', 'index.mdx')), '/docs/theming');
    assert.equal(urlForFile(contentDir, join(contentDir, 'index.mdx')), '/docs');
  });
});
