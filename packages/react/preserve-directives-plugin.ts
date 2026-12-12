import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import type { Options } from 'tsup';

// `esbuild` is not a direct dependency of this package (pnpm's strict
// node_modules layout doesn't expose it), so the plugin type is derived from
// tsup's own `esbuildPlugins` option instead of importing it from 'esbuild'.
type Plugin = NonNullable<Options['esbuildPlugins']>[number];

const DIRECTIVES = ['use client', 'use server'] as const;

/**
 * Normalised absolute path used as a map key: forward slashes, lower-cased on
 * win32 (a case-insensitive file system), so a metafile key and an output path
 * that differ only in separators or case still match (BQ8-3).
 */
function normalize(path: string): string {
  const key = resolve(path).split(sep).join('/');
  return process.platform === 'win32' ? key.toLowerCase() : key;
}

/** A metafile input such as `vanilla-extract-css:src/Box/Box.css.ts` has no file of its own. */
function isVirtualInput(input: string): boolean {
  return /^[A-Za-z][\w-]+:/.test(input) && !/^[A-Za-z]:[\\/]/.test(input);
}

function detectDirective(sourcePath: string): (typeof DIRECTIVES)[number] | null {
  // A real file that cannot be read is an error: swallowing it would silently drop the directive.
  const source = readFileSync(sourcePath, 'utf8').trimStart();
  return DIRECTIVES.find((d) => source.startsWith(`"${d}"`) || source.startsWith(`'${d}'`)) ?? null;
}

/**
 * esbuild strips a top-level "use client"/"use server" directive once the
 * file that declared it is bundled into the middle of a larger output file
 * (the directive is only meaningful as literally the first statement of a
 * JS file). This plugin re-detects, post-build, which source files declared
 * a directive and prepends it back onto every emitted output chunk whose
 * inputs include that source — see
 * docs/adr/0001-styling-engine-and-rsc-strategy.md §2 RSC Strategy.
 *
 * tsup runs esbuild with `write: false` internally (so it can apply its own
 * banner/footer/dts logic before writing), so `result.outputFiles` — not the
 * filesystem — is where output content actually lives at `onEnd` time; this
 * plugin mutates those in place rather than reading/writing dist/ directly.
 *
 * Fails loudly (BQ8-3): metafile keys are resolved against `absWorkingDir`
 * (falling back to `process.cwd()`) and compared in normalised form, a JS
 * output with no metafile entry throws instead of being skipped, and a real
 * (non-virtual) input that cannot be read throws instead of counting as "no
 * directive".
 */
export function preserveDirectivesPlugin(): Plugin {
  return {
    name: 'preserve-directives',
    setup(build) {
      build.initialOptions.metafile = true;
      build.onEnd((result) => {
        if (!result.metafile || !result.outputFiles) return;
        const root = build.initialOptions.absWorkingDir ?? process.cwd();
        const outputsByPath = new Map(
          Object.entries(result.metafile.outputs).map(([key, meta]) => [normalize(resolve(root, key)), meta]),
        );
        const cache = new Map<string, (typeof DIRECTIVES)[number] | null>();
        const cachedDetect = (input: string) => {
          if (isVirtualInput(input)) return null;
          if (!cache.has(input)) cache.set(input, detectDirective(resolve(root, input)));
          return cache.get(input) ?? null;
        };

        for (const outputFile of result.outputFiles) {
          // Source maps are not listed in the metafile and never carry a directive.
          if (outputFile.path.endsWith('.map')) continue;
          const meta = outputsByPath.get(normalize(outputFile.path));
          if (!meta) {
            // CSS outputs are listed too; any listed-or-not JS output that we cannot match is a path mismatch.
            if (/\.(?:[cm]?js)$/.test(outputFile.path)) {
              throw new Error(
                `preserve-directives: no metafile entry for the output ${outputFile.path}; ` +
                  `a "use client" directive could be dropped silently`,
              );
            }
            continue;
          }
          const directive = Object.keys(meta.inputs).map(cachedDetect).find(Boolean);
          if (!directive) continue;

          const current = outputFile.text;
          if (current.startsWith(`"${directive}"`) || current.startsWith(`'${directive}'`)) continue;
          outputFile.contents = new TextEncoder().encode(`"${directive}";\n${current}`);
        }
      });
    },
  };
}
