// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { preserveDirectivesPlugin } from '../preserve-directives-plugin';

/**
 * BQ8-3: preserveDirectivesPlugin must fail loudly instead of silently dropping a "use client" directive.
 * The plugin is driven through a fake esbuild `build` (setup + onEnd) so the working directory, the metafile
 * keys and the output paths can be set independently, which a real tsup build never lets a test do.
 * `packages/core` carries an identical copy; the last test pins that.
 */

const root = mkdtempSync(join(tmpdir(), 'panux-ui-preserve-directives-'));

beforeAll(() => {
  mkdirSync(join(root, 'src'), { recursive: true });
  writeFileSync(join(root, 'src', 'Client.tsx'), "'use client';\nexport const Client = 1;\n");
  writeFileSync(join(root, 'src', 'Server.tsx'), 'export const Server = 1;\n');
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

type Output = { path: string; text: string; contents: Uint8Array };

function run(options: {
  absWorkingDir?: string;
  outputs: Record<string, string[]>;
  files: Array<{ path: string; text: string }>;
}): Output[] {
  let onEnd: ((result: unknown) => void) | undefined;
  const initialOptions: Record<string, unknown> = { absWorkingDir: options.absWorkingDir };
  const plugin = preserveDirectivesPlugin();
  plugin.setup({
    initialOptions,
    onEnd: (callback: (result: unknown) => void) => {
      onEnd = callback;
    },
  } as never);
  const outputFiles: Output[] = options.files.map((file) => ({
    ...file,
    contents: new TextEncoder().encode(file.text),
  }));
  // `text` is a getter over `contents` in esbuild; mirror that so the plugin's mutation is observable.
  for (const file of outputFiles) {
    Object.defineProperty(file, 'text', { get: () => new TextDecoder().decode(file.contents) });
  }
  onEnd?.({
    metafile: {
      outputs: Object.fromEntries(
        Object.entries(options.outputs).map(([key, inputs]) => [key, { inputs: Object.fromEntries(inputs.map((i) => [i, {}])) }]),
      ),
    },
    outputFiles,
  });
  expect(initialOptions.metafile).toBe(true);
  return outputFiles;
}

describe('preserveDirectivesPlugin fails loudly (BQ8-3)', () => {
  it('resolves metafile keys against absWorkingDir, not process.cwd(), and ignores path case on win32', () => {
    expect(process.cwd()).not.toBe(root);
    const outPath = join(root, 'dist', 'client.js');
    const [file] = run({
      absWorkingDir: root,
      outputs: { 'dist/client.js': ['src/Client.tsx'] },
      files: [{ path: process.platform === 'win32' ? outPath.toUpperCase() : outPath, text: 'export const Client = 1;\n' }],
    });
    expect(file?.text.startsWith('"use client";\n')).toBe(true);
  });

  it('leaves an output whose inputs declare no directive alone', () => {
    const [file] = run({
      absWorkingDir: root,
      outputs: { 'dist/server.js': ['src/Server.tsx'] },
      files: [{ path: join(root, 'dist', 'server.js'), text: 'export const Server = 1;\n' }],
    });
    expect(file?.text).toBe('export const Server = 1;\n');
  });

  it('throws when a JS output has no metafile entry (a path mismatch would otherwise drop the directive)', () => {
    expect(() =>
      run({
        absWorkingDir: root,
        outputs: { 'dist/other.js': ['src/Client.tsx'] },
        files: [{ path: join(root, 'dist', 'client.js'), text: 'x' }],
      }),
    ).toThrow(/no metafile entry for the output/);
  });

  it('throws when a real input cannot be read, but skips virtual (namespaced) inputs and source maps', () => {
    expect(() =>
      run({
        absWorkingDir: root,
        outputs: { 'dist/client.js': ['src/Missing.tsx'] },
        files: [{ path: join(root, 'dist', 'client.js'), text: 'x' }],
      }),
    ).toThrow(/ENOENT/);
    const [js, map] = run({
      absWorkingDir: root,
      outputs: { 'dist/server.js': ['vanilla-extract-css:src/Server.css.ts', 'src/Server.tsx'] },
      files: [
        { path: join(root, 'dist', 'server.js'), text: 'a' },
        { path: join(root, 'dist', 'server.js.map'), text: '{}' },
      ],
    });
    expect(js?.text).toBe('a');
    expect(map?.text).toBe('{}');
  });

  it('is an identical copy in packages/core', () => {
    const here = readFileSync(join(__dirname, '..', 'preserve-directives-plugin.ts'), 'utf8');
    const core = readFileSync(join(__dirname, '..', '..', 'core', 'preserve-directives-plugin.ts'), 'utf8');
    expect(core).toBe(here);
  });
});
