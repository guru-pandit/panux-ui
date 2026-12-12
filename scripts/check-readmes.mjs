// README gate (pre-publish step 8): the release /checkpoint fails on a missing or stale README
// (working-agreements.md section READMEs). Run with `node scripts/check-readmes.mjs`.
//
// Checks, for the root README and every packages/* README:
// - every public package (package.json is not private) has a README that names the package, shows its
//   install command, and has the licence line (`MIT`) plus a LICENSE file next to it;
// - every private package has a README that says it is private and not published;
// - every `import ... from '@panux-ui/<pkg>[/sub]'` and `import '@panux-ui/<pkg>/sub'` in a fenced code
//   block resolves to a real `exports` key of that workspace package, and (best effort) every named import
//   exists as an identifier in that package's source (index.ts for the root entry, any non-test source
//   file for a subpath). Default imports are not checked.
// - the docs URL lives in one reference-style link definition per README.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packagesDir = join(root, 'packages');
const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);

const packages = readdirSync(packagesDir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(packagesDir, e.name, 'package.json')))
  .map((e) => {
    const dir = join(packagesDir, e.name);
    return { dir, pkg: JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) };
  });
const byName = new Map(packages.map((p) => [p.pkg.name, p]));

function sourceFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.(test|a11y\.test|stories|css)\.tsx?$/.test(e.name) && !e.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}
const sourceCache = new Map();
function sourceText(pkgEntry, onlyIndex) {
  const key = `${pkgEntry.dir}:${onlyIndex}`;
  if (!sourceCache.has(key)) {
    const src = join(pkgEntry.dir, 'src');
    const files = onlyIndex ? [join(src, 'index.ts')] : sourceFiles(src);
    sourceCache.set(key, files.filter(existsSync).map((f) => readFileSync(f, 'utf8')).join('\n'));
  }
  return sourceCache.get(key);
}

function checkImports(where, text) {
  const fences = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1]);
  for (const code of fences) {
    const re = /import\s+(?:([\s\S]*?)\s+from\s+)?['"](@panux-ui\/[^'"]+)['"]/g;
    for (const m of code.matchAll(re)) {
      const [, clause, spec] = m;
      const [scope, name, ...rest] = spec.split('/');
      const pkgName = `${scope}/${name}`;
      const sub = rest.length ? `./${rest.join('/')}` : '.';
      const entry = byName.get(pkgName);
      if (!entry) { fail(where, `import from unknown package ${pkgName}`); continue; }
      if (!entry.pkg.exports || !(sub in entry.pkg.exports)) { fail(where, `${spec} is not an exports key of ${pkgName}`); continue; }
      if (!clause || sub.endsWith('.css')) continue;
      const braces = clause.match(/\{([\s\S]*)\}/);
      if (!braces) continue;
      const text2 = sourceText(entry, sub === '.');
      for (const raw of braces[1].split(',')) {
        const id = raw.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
        if (id && !new RegExp(`\\b${id}\\b`).test(text2)) fail(where, `named import ${id} not found in ${pkgName}${sub === '.' ? ' src/index.ts' : ' source'}`);
      }
    }
  }
}

function checkDocsLink(where, text) {
  const defs = text.match(/^\[docs[^\]]*\]:\s*https?:\/\/\S+$/gm) ?? [];
  if (defs.length === 0) fail(where, 'no `[docs]: <url>` reference link definition');
  const bare = (text.match(/https:\/\/panux-ui\.vercel\.app\S*/g) ?? []).length;
  if (bare !== defs.length) fail(where, `the docs URL must appear only in its reference definition (found ${bare} occurrences, ${defs.length} definitions)`);
}

// Root README.
const rootReadme = join(root, 'README.md');
if (!existsSync(rootReadme)) fail('README.md', 'missing');
else {
  const text = readFileSync(rootReadme, 'utf8');
  if (!/0\.1\.0-alpha/.test(text)) fail('README.md', 'does not state the release stage');
  if (!/^MIT\b/m.test(text)) fail('README.md', 'no licence line starting with "MIT"');
  if (!existsSync(join(root, 'LICENSE'))) fail('README.md', 'no LICENSE file at the root');
  if (/\bTODO\b|placeholder/i.test(text)) fail('README.md', 'contains TODO or placeholder text');
  for (const { pkg } of packages) {
    if (!text.includes(pkg.name)) fail('README.md', `packages table does not mention ${pkg.name}`);
  }
  checkDocsLink('README.md', text);
  checkImports('README.md', text);
}

for (const { dir, pkg } of packages) {
  const where = `${pkg.name} README.md`;
  const file = join(dir, 'README.md');
  if (!existsSync(file)) { fail(where, 'missing'); continue; }
  const text = readFileSync(file, 'utf8');
  if (!text.includes(pkg.name)) fail(where, `does not name ${pkg.name}`);
  if (/\bTODO\b|placeholder text/i.test(text)) fail(where, 'contains TODO text');
  if (pkg.private === true) {
    if (!/private/i.test(text) || !/not published/i.test(text)) fail(where, 'private package README must say it is private and not published');
    continue;
  }
  if (!new RegExp(`(npm install|pnpm add|npm i)\\b[^\\n]*${pkg.name.replace('/', '\\/')}`).test(text)) fail(where, 'no install command naming the package');
  if (!/^MIT\b/m.test(text)) fail(where, 'no licence line starting with "MIT"');
  if (!existsSync(join(dir, 'LICENSE'))) fail(where, 'no LICENSE file in the package directory');
  if (!/0\.1\.0-alpha/.test(text)) fail(where, 'does not state the release stage');
  checkDocsLink(where, text);
  checkImports(where, text);
}

if (problems.length) {
  console.error(`check-readmes: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
process.stdout.write(`check-readmes: OK (root + ${packages.length} package READMEs)\n`);
