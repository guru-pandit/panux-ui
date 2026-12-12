// Packaging gate (pre-publish item 1): runs `@arethetypeswrong/cli` (attw) and `publint` over the PACKED
// tarball of every public package, so what is checked is exactly what npm would publish.
//
//   pnpm check:packages          (after `pnpm build`; CI builds first)
//
// A public package is any `packages/*` whose package.json is not `"private": true` (icons and cli are
// private for the alpha). It fails (exit 1) on any attw problem or any publint warning/error, and when a
// package has not been built yet.
//
// attw runs with `--profile node16` and without the `./styles.css` entry point:
// - the node10 resolution mode (`moduleResolution: node10`, TypeScript before 4.7) cannot see the `exports`
//   subpaths, so a deep import like `@panux-ui/react/button` has never resolved there and the packages do
//   not claim it (the root entry keeps working through the top-level `types` field, which stays);
// - `./styles.css` is a stylesheet, not a typed module.
// publint runs with `--strict` (warnings fail the run); its suggestions are printed and do not fail.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packagesDir = join(root, 'packages');

const publicPackages = readdirSync(packagesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(packagesDir, entry.name, 'package.json')))
  .map((entry) => ({ dir: join(packagesDir, entry.name), pkg: JSON.parse(readFileSync(join(packagesDir, entry.name, 'package.json'), 'utf8')) }))
  .filter(({ pkg }) => pkg.private !== true);

if (publicPackages.length === 0) {
  console.error('check-packages: found no public package under packages/');
  process.exit(1);
}

// `pnpm` is a .cmd shim on Windows, which needs a shell.
const run = (cwd, args) => spawnSync('pnpm', args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });

const failures = [];
for (const { dir, pkg } of publicPackages) {
  console.log(`\n=== ${pkg.name} ===`);
  if (!existsSync(join(dir, 'dist'))) {
    console.error(`check-packages: ${pkg.name} has no dist/; run \`pnpm build\` first`);
    failures.push(`${pkg.name}: not built`);
    continue;
  }
  const attw = run(dir, ['exec', 'attw', '--pack', '.', '--profile', 'node16', '--exclude-entrypoints', './styles.css', '--format', 'table', '--no-emoji']);
  if (attw.status !== 0) failures.push(`${pkg.name}: attw`);
  const publint = run(dir, ['exec', 'publint', '--pack', 'pnpm', '--strict']);
  if (publint.status !== 0) failures.push(`${pkg.name}: publint`);
}

if (failures.length > 0) {
  console.error(`\ncheck-packages FAILED:\n${failures.map((failure) => `  - ${failure}`).join('\n')}`);
  process.exit(1);
}
console.log(`\ncheck-packages OK: attw and publint clean for ${publicPackages.map(({ pkg }) => pkg.name).join(', ')}`);
