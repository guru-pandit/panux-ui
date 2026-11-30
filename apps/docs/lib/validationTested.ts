import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The libraries the Validation guide says are tested, with their version ranges,
 * derived at build time and never typed by hand (docs-page-pattern.md section 9,
 * the same rule `app/_landing/facts.ts` follows for the landing page):
 *
 * - zod, valibot and yup are devDependencies of `packages/core`, where the
 *   adapter's tests (`validation.libraries.test.tsx`) run them against a real Field;
 * - react-hook-form is a dependency of this app, where the guide's live form uses it.
 *
 * Server only: it reads files with `node:fs`. `deriveTestedLibraries` is pure so a
 * test can feed it fixtures; `loadTestedLibraries` reads the real manifests,
 * relative to the docs app root (the working directory of `next build` and of vitest).
 */

export interface TestedLibrary {
  name: string;
  /** The range declared in the package manifest. */
  range: string;
  /** The version installed in the workspace, from the library's own package.json. */
  installed: string;
  /** What the library is tested for. */
  role: 'adapter' | 'recipe';
}

type Manifest = { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };

/** Tested for the adapter, declared in `packages/core/package.json` devDependencies. */
export const ADAPTER_LIBRARIES = ['zod', 'valibot', 'yup'] as const;
/** Tested for the recipe, declared in `apps/docs/package.json` dependencies. */
export const RECIPE_LIBRARIES = ['react-hook-form'] as const;

export function deriveTestedLibraries(
  core: Manifest,
  docs: Manifest,
  installedVersion: (name: string) => string,
): TestedLibrary[] {
  const declared = (manifest: Manifest, field: 'dependencies' | 'devDependencies', name: string) => {
    const range = manifest[field]?.[name];
    if (range === undefined) {
      throw new Error(`The Validation guide lists ${name}, but it is not in the ${field} of its package.json.`);
    }
    return range;
  };
  return [
    ...ADAPTER_LIBRARIES.map((name) => ({
      name,
      range: declared(core, 'devDependencies', name),
      installed: installedVersion(name),
      role: 'adapter' as const,
    })),
    ...RECIPE_LIBRARIES.map((name) => ({
      name,
      range: declared(docs, 'dependencies', name),
      installed: installedVersion(name),
      role: 'recipe' as const,
    })),
  ];
}

export function loadTestedLibraries(root: string = process.cwd()): TestedLibrary[] {
  const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as Manifest & { version?: string };
  const core = readJson(join(root, '..', '..', 'packages', 'core', 'package.json'));
  const docs = readJson(join(root, 'package.json'));
  const installedVersion = (name: string) => {
    const base = (ADAPTER_LIBRARIES as readonly string[]).includes(name)
      ? join(root, '..', '..', 'packages', 'core')
      : root;
    const version = readJson(join(base, 'node_modules', name, 'package.json')).version;
    if (typeof version !== 'string') throw new Error(`${name} has no installed version.`);
    return version;
  };
  return deriveTestedLibraries(core, docs, installedVersion);
}
