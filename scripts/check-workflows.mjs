// Static policy checks for .github/workflows (CI hardening, pre-publish steps 5 and 6). No YAML library:
// the workflows are written in a plain block style, and the checks read them line by line.
//
//   pnpm check:workflows
//
// Rules:
//  - every `uses:` of a third-party action is pinned to a full 40-hex commit SHA, unless it is listed in
//    OPEN_UNPINNED below (an unverified SHA is left as a tag and listed here, never invented);
//  - no workflow grants `id-token: write` or any `write` permission at the top level;
//  - release.yml: `workflow_dispatch` is the only trigger (no push, pull_request, schedule...), the
//    `id-token` permission appears on the publish job only, and the jobs are guarded to release/* branches;
//  - no literal secret value: a token-like string or a `*_TOKEN` / `*_KEY` / `*_SECRET` assignment must be a
//    `${{ secrets.X }}` reference.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, '.github', 'workflows');

// `owner/repo@ref` entries allowed to stay on a tag because the SHA could not be verified. Keep empty if possible.
export const OPEN_UNPINNED = [];

const errors = [];
const fail = (file, message) => errors.push(`${file}: ${message}`);

export function stripComment(line) {
  // A `#` starts a comment at line start or after whitespace (workflow values here never contain ` #`).
  return line.replace(/(^|\s)#.*$/, '');
}

export function checkUses(file, lines) {
  lines.forEach((raw, i) => {
    const m = /^\s*(?:-\s+)?uses:\s*(\S+)/.exec(stripComment(raw));
    if (!m) return;
    const ref = m[1].replace(/^['"]|['"]$/g, '');
    if (ref.startsWith('./')) return; // local action
    if (/^[^@\s]+@[0-9a-f]{40}$/.test(ref)) return;
    if (OPEN_UNPINNED.includes(ref)) return;
    fail(file, `line ${i + 1}: \`uses: ${ref}\` is not pinned to a full commit SHA`);
  });
}

// Splits the file into the top-level keys (`on`, `permissions`, `jobs`...) and the jobs (2-space keys under `jobs:`).
export function sections(lines) {
  const top = new Map();
  const jobs = new Map();
  let topKey = null;
  let job = null;
  lines.forEach((raw, i) => {
    const line = stripComment(raw);
    if (!line.trim()) return;
    const t = /^([A-Za-z_-][\w-]*):/.exec(line);
    if (t) {
      topKey = t[1];
      job = null;
      top.set(topKey, []);
      return;
    }
    if (topKey) top.get(topKey).push({ n: i + 1, text: line });
    if (topKey === 'jobs') {
      const j = /^ {2}([A-Za-z_][\w-]*):\s*$/.exec(line);
      if (j) {
        job = j[1];
        jobs.set(job, []);
      } else if (job) jobs.get(job).push({ n: i + 1, text: line });
    }
  });
  return { top, jobs };
}

export function checkPermissions(file, lines, { top, jobs }) {
  const topPerm = top.get('permissions') ?? [];
  if (!top.has('permissions')) fail(file, 'no top-level `permissions:` (must default to contents: read)');
  const inline = /^permissions:\s*(\S.*)$/.exec(lines.map(stripComment).find((l) => /^permissions:/.test(l)) ?? '');
  if (inline) fail(file, 'top-level `permissions:` must be a block, not an inline value');
  for (const { n, text } of topPerm) {
    if (/:\s*write\b/.test(text)) fail(file, `line ${n}: top-level permission must not be write (${text.trim()})`);
  }
  if (!topPerm.some((l) => /^\s+contents:\s*read\b/.test(l.text))) fail(file, 'top-level permissions must include `contents: read`');
  void jobs;
}

export function checkSecrets(file, lines) {
  lines.forEach((raw, i) => {
    const line = stripComment(raw);
    if (/\b(npm_[A-Za-z0-9]{30,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/.test(line)) {
      fail(file, `line ${i + 1}: looks like a literal token`);
    }
    const m = /^\s*([A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|API_KEY))\s*:\s*(.+?)\s*$/.exec(line);
    if (m && !/^\$\{\{\s*secrets\.[A-Z0-9_]+\s*\}\}$/.test(m[2])) {
      fail(file, `line ${i + 1}: ${m[1]} must reference \${{ secrets.NAME }}, not a value`);
    }
  });
}

export function checkRelease(file, lines, { top, jobs }) {
  const on = (top.get('on') ?? []).map((l) => l.text);
  const triggers = on.filter((t) => /^ {2}[A-Za-z_-]+:?/.test(t)).map((t) => /^ {2}([A-Za-z_-]+)/.exec(t)[1]);
  if (triggers.length !== 1 || triggers[0] !== 'workflow_dispatch') {
    fail(file, `the only trigger must be workflow_dispatch, found: ${triggers.join(', ') || 'none'}`);
  }
  if (!/^on:\s*$/m.test(lines.map(stripComment).join('\n'))) fail(file, '`on:` must be a block (flow style hides triggers)');
  for (const [name, body] of jobs) {
    const hasIdToken = body.some((l) => /^\s+id-token:/.test(l.text));
    if (name === 'publish' && !hasIdToken) fail(file, 'the publish job must declare `id-token: write`');
    if (name !== 'publish' && hasIdToken) fail(file, `job \`${name}\` must not have id-token (publish job only)`);
  }
  for (const { n, text } of top.get('permissions') ?? []) {
    if (/id-token/.test(text)) fail(file, `line ${n}: id-token must not be set at the top level`);
  }
  if (!jobs.has('publish')) fail(file, 'no `publish` job found');
  const joined = (name) => (jobs.get(name) ?? []).map((l) => l.text).join('\n');
  if (!/^\s{4}environment:\s*npm-publish\s*$/m.test(joined('publish'))) fail(file, 'publish job must use `environment: npm-publish`');
  for (const [name] of jobs) {
    const hasGuard = name === 'publish' || /refs\/heads\/release\//.test(joined(name));
    if (!hasGuard) fail(file, `job \`${name}\` has no release/* branch guard`);
  }
  if (!/needs:\s*verify/.test(joined('publish'))) fail(file, 'publish job must depend on the verify job');
  if (/git\s+(push|tag|merge)\b|gh\s+release|git-tag\b(?!\s*$)/.test(lines.map(stripComment).join('\n').replace(/--no-git-tag/g, ''))) {
    fail(file, 'the release workflow must not push, tag or merge');
  }
}

// Runs every rule on one workflow text and returns the findings for it.
export function checkText(file, text) {
  const before = errors.length;
  const lines = text.split(/\r?\n/);
  const s = sections(lines);
  checkUses(file, lines);
  checkSecrets(file, lines);
  checkPermissions(file, lines, s);
  if (file === 'release.yml') checkRelease(file, lines, s);
  return errors.splice(before);
}

export function checkAll() {
  if (!existsSync(dir)) return ['.github/workflows: directory not found'];
  const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  const out = [];
  for (const f of ['ci.yml', 'release.yml']) if (!files.includes(f)) out.push(`${f}: missing`);
  for (const f of files) out.push(...checkText(f, readFileSync(join(dir, f), 'utf8')));
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const problems = checkAll();
  if (problems.length) {
    console.error(`check-workflows: ${problems.length} problem(s)\n  - ${problems.join('\n  - ')}`);
    process.exit(1);
  }
  process.stdout.write('check-workflows: OK\n');
}
