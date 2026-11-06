// @vitest-environment node
//
// Real-build guard, same pattern and prerequisites as verify-barrel-identity.test.ts.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * The CSP hash documented on the Theming page must be the hash of the script a
 * CONSUMER gets, i.e. the compiled output, not only the source file (a bundler
 * or minifier change to the template literal would otherwise ship a script the
 * documented hash no longer allows). This builds the package's real
 * tsup.config.ts, renders `ThemeScript` from the built `theme-provider` entry
 * (CJS in-process, native ESM in a child process) and compares its sha256 with
 * the hash in apps/docs/content/docs/theming/index.mdx.
 */

const packageRoot = join(__dirname, '..');
const cacheDir = join(packageRoot, 'node_modules', '.cache');
const originalCwd = process.cwd();
let outDir = '';
let buildError: unknown;

beforeAll(async () => {
  mkdirSync(cacheDir, { recursive: true });
  outDir = mkdtempSync(join(cacheDir, 'panux-ui-react-script-hash-'));
  try {
    process.chdir(packageRoot);
    await build({
      config: join(packageRoot, 'tsup.config.ts'),
      format: ['esm', 'cjs'],
      dts: false,
      sourcemap: false,
      clean: true,
      outDir,
      silent: true,
    });
  } catch (error) {
    buildError = error;
  }
}, 120_000);

afterAll(() => {
  process.chdir(originalCwd);
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

const hashOf = (markup: string): string => {
  const text = /<script[^>]*>([\s\S]*)<\/script>/.exec(markup)![1]!;
  return `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;
};

const documentedHashes = (): string[] => {
  const mdx = readFileSync(
    join(packageRoot, '..', '..', 'apps', 'docs', 'content', 'docs', 'theming', 'index.mdx'),
    'utf8',
  );
  return [...mdx.matchAll(/sha256-[A-Za-z0-9+/]+=*/g)].map((match) => match[0]);
};

describe('@panux-ui/react dist: the built ThemeScript matches the documented CSP hash', () => {
  it('the build succeeded', () => {
    expect(buildError).toBeUndefined();
  });

  it('the built theme-provider.cjs renders a script whose sha256 is the documented one', () => {
    const require = createRequire(join(outDir, 'noop.cjs'));
    const { ThemeScript } = require(join(outDir, 'theme-provider.cjs')) as {
      ThemeScript: (props: Record<string, unknown>) => unknown;
    };
    const React = require('react') as typeof import('react');
    const server = require('react-dom/server') as typeof import('react-dom/server');
    const hashes = [
      hashOf(server.renderToStaticMarkup(React.createElement(ThemeScript as never))),
      hashOf(
        server.renderToStaticMarkup(
          React.createElement(ThemeScript as never, { storageKey: 'other', defaultTheme: 'dark', nonce: 'n' }),
        ),
      ),
    ];
    expect(new Set(documentedHashes())).toEqual(new Set([hashes[0]]));
    expect(hashes[1]).toBe(hashes[0]);
  });

  it('the built theme-provider.js (native ESM) renders the same script', () => {
    const url = JSON.stringify(pathToFileURL(join(outDir, 'theme-provider.js')).href);
    const script = [
      `import { createRequire } from 'node:module';`,
      `const require = createRequire(${JSON.stringify(pathToFileURL(join(outDir, 'noop.cjs')).href)});`,
      `const React = require('react'); const server = require('react-dom/server');`,
      `const { ThemeScript } = await import(${url});`,
      `console.log(server.renderToStaticMarkup(React.createElement(ThemeScript)));`,
    ].join('\n');
    const markup = execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
    expect(new Set(documentedHashes())).toEqual(new Set([hashOf(markup)]));
  });
});
