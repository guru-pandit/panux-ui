import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pkg from '../package.json';

/**
 * Real-build guard for the published shape of the plugin: builds with the
 * package's own tsup.config.ts into a temp directory (never touching `dist`),
 * then loads the output the way a consumer's Node does, once as ESM and once as
 * CJS, in a child process. Source tests cannot see CJS/ESM interop (the
 * README's `require('@panux-ui/eslint-plugin').default`) or that the plugin
 * object in `configs.recommended` is the very object that is exported. The
 * output directory is inside the package (gitignored `.tmp-*`) so that Node can
 * resolve `@typescript-eslint/utils` from it.
 */
const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const outDir = mkdtempSync(join(packageRoot, '.tmp-dist-interop-'));

function runNode(args: string[]): string {
  const result = spawnSync(process.execPath, args, { cwd: packageRoot, encoding: 'utf8' });
  expect(result.status, result.stderr).toBe(0);
  return result.stdout.trim();
}

beforeAll(async () => {
  await build({
    config: join(packageRoot, 'tsup.config.ts'),
    outDir,
    dts: false,
    sourcemap: false,
    silent: true,
  });
}, 120_000);

afterAll(() => {
  rmSync(outDir, { recursive: true, force: true });
});

const RECOMMENDED = {
  'panux/blockquote-parts': 'error',
  'panux/control-name': 'error',
  'panux/field-parts': 'error',
  'panux/icon-button-label': 'error',
};
const RULE_NAMES = ['blockquote-parts', 'control-name', 'field-parts', 'icon-button-label'];

const probe = `
  const plugin = NS.default ?? NS;
  const out = {
    keys: Object.keys(NS).sort(),
    ruleNames: Object.keys(plugin.rules),
    recommendedRules: plugin.configs.recommended.rules,
    sameObject: plugin.configs.recommended.plugins.panux === plugin,
    named: NS.rules === plugin.rules && NS.version === plugin.meta.version,
    version: plugin.meta.version,
    createIsFunction: typeof plugin.rules['blockquote-parts'].create,
  };
  console.log(JSON.stringify(out));
`;

describe('the built plugin entry', { timeout: 30_000 }, () => {
  it('has the files the package.json exports point at', () => {
    expect(pkg.exports['.'].import).toEqual({ types: './dist/index.d.ts', default: './dist/index.js' });
    expect(pkg.exports['.'].require).toEqual({ types: './dist/index.d.cts', default: './dist/index.cjs' });
    for (const file of ['index.js', 'index.cjs']) {
      const code = readFileSync(join(outDir, file), 'utf8');
      expect(code).toContain('blockquote-parts');
      expect(code).toContain('icon-button-label');
      expect(code).toContain('control-name');
      expect(code).toContain('field-parts');
    }
  });

  it('loads as ESM with a default export and the named rules and version', () => {
    const file = pathToFileURL(join(outDir, 'index.js')).href;
    const script = join(outDir, 'probe.mjs');
    writeFileSync(script, `import * as NS from ${JSON.stringify(file)};\n${probe}`);
    const out = JSON.parse(runNode([script]));
    expect(out.keys).toContain('default');
    expect(out.keys).toContain('rules');
    expect(out.keys).toContain('version');
    expect(out.ruleNames).toEqual(RULE_NAMES);
    expect(out.recommendedRules).toEqual(RECOMMENDED);
    expect(out.sameObject).toBe(true);
    expect(out.named).toBe(true);
    expect(out.version).toBe(pkg.version);
    expect(out.createIsFunction).toBe('function');
  });

  it('loads as CJS: require(...).default is the plugin, as the README says', () => {
    const file = join(outDir, 'index.cjs');
    const script = join(outDir, 'probe.cjs');
    writeFileSync(script, `const NS = require(${JSON.stringify(file)});\n${probe}`);
    const out = JSON.parse(runNode([script]));
    expect(out.keys).toContain('default');
    expect(out.ruleNames).toEqual(RULE_NAMES);
    expect(out.recommendedRules).toEqual(RECOMMENDED);
    expect(out.sameObject).toBe(true);
    expect(out.version).toBe(pkg.version);
  });

  it('embeds only the version of package.json, not its scripts or devDependencies', () => {
    for (const file of ['index.js', 'index.cjs']) {
      const code = readFileSync(join(outDir, file), 'utf8');
      expect(code, file).not.toContain('devDependencies');
      expect(code, file).not.toContain('peerDependencies');
      expect(code, file).not.toContain('"scripts"');
      expect(code, file).toContain(JSON.stringify(pkg.version));
    }
  });

  it('inlines nothing it should leave external: eslint and typescript-eslint stay imports', () => {
    for (const file of ['index.js', 'index.cjs']) {
      const code = readFileSync(join(outDir, file), 'utf8');
      expect(code, file).toMatch(/@typescript-eslint\/utils/);
      expect(code, file).not.toMatch(/from ["']eslint["']|require\(["']eslint["']\)/);
    }
  });
});
