// Locates the prerendered body of a route handler after `next build`, wherever
// the build host put it.
//
// Plain `next build` (Next 16.4) writes it beside the route as
// `.next/server/app/<route>.body`. Vercel's Next adapter ("Running
// onBuildComplete from Vercel") relocates prerender output into its own layout,
// and the 2026-12 first Vercel build failed because the verifiers looked only at
// the plain path. Lookup order, each step tolerant of the previous one failing:
//   1. the plain path `.next/server/app/<route>.body` (taken as is, so bad content fails the content checks);
//   2. a scan of `.next/server` and `.vercel/output` for a file whose path ends
//      with `<route>.body`, `<route>.prerender-fallback.body`, `<route>`, `<route>.json` or `<route>/index`
//      (extensions that are never a route body, such as .js, .html, .rsc and
//      .meta, are skipped) and that the caller's `accept` check parses;
//   3. the same bytes the deployed route serves: `next start` is run against the
//      finished build on a free local port and `/<route>` is fetched.
// It never "passes" without bytes: when every step fails the caller prints its
// failure and exits non-zero, so a missing, empty or malformed body is still a
// build failure.
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { join, relative, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const NEVER_A_BODY = /\.(js|mjs|cjs|map|html|rsc|meta|segment|css|woff2?|nft\.json)$/;
const MAX_DEPTH = 14;

function walk(dir, depth, out) {
  if (depth > MAX_DEPTH) return;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name === 'node_modules') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, depth + 1, out);
    else if (entry.isFile()) out.push(full);
  }
}

/** Where the plain `next build` puts a route's body (repo-agnostic relative form). */
export const plainBodyPath = (root, route) => join(root, '.next', 'server', 'app', `${route}.body`);

/**
 * Candidate body files for `route` under the build output, best match first.
 * `accept(buffer)` returns true when the bytes look like the route's real body.
 * Returns `{ path, bytes, how }` or null.
 */
export function findPrerenderedBody(root, route, accept = () => true) {
  const plain = plainBodyPath(root, route);
  if (existsSync(plain)) {
    // The plain path is authoritative: whatever is there is verified (and so can fail on content).
    return { path: plain, bytes: readFileSync(plain), how: 'plain Next output' };
  }
  // `.prerender-fallback.body` is the Vercel Build Output API name of a prerendered route's body.
  const suffixes = [`/${route}.body`, `/${route}.prerender-fallback.body`, `/${route}`, `/${route}.json`, `/${route}/index`];
  const files = [];
  walk(join(root, '.next', 'server'), 0, files);
  walk(join(root, '.vercel', 'output'), 0, files);
  const candidates = files
    .filter((file) => file !== plain)
    .map((file) => ({ file, rel: '/' + relative(root, file).split(sep).join('/') }))
    .filter(({ rel }) => suffixes.some((suffix) => rel.endsWith(suffix)))
    .filter(({ rel }) => !NEVER_A_BODY.test(rel) || rel.endsWith(route))
    .sort((a, b) => {
      const rank = (rel) => suffixes.findIndex((suffix) => rel.endsWith(suffix));
      return rank(a.rel) - rank(b.rel) || a.rel.localeCompare(b.rel);
    });
  for (const { file } of candidates) {
    if (!statSync(file).size) continue;
    const bytes = readFileSync(file);
    if (accept(bytes)) return { path: file, bytes, how: 'relocated build output' };
  }
  return null;
}

/**
 * Every `.css` file under the build output, wherever the host put it
 * (`.next/static`, `.next/server`, `.vercel/output`; the build cache is skipped).
 */
export function findBuiltCssFiles(root) {
  const files = [];
  for (const dir of [join(root, '.next'), join(root, '.vercel', 'output')]) {
    const found = [];
    walk(dir, 0, found);
    for (const file of found) {
      const rel = relative(root, file).split(sep).join('/');
      if (file.endsWith('.css') && !rel.startsWith('.next/cache/')) files.push(file);
    }
  }
  return files;
}

function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });
}

/**
 * Last resort: serve the finished build with `next start` and fetch the routes.
 * Returns a Map route -> Buffer, or null when there is no finished build or the
 * server cannot be started (the caller then fails loudly).
 */
/**
 * Last resort for CSS: `next start` serves the finished build, so fetch the
 * landing page and every stylesheet it links. Returns the CSS text or null.
 */
export async function fetchStylesheetsFromNextStart(root, { timeoutMs = 90_000 } = {}) {
  return fetchRoutesFromNextStart(root, [''], {
    timeoutMs,
    onReady: async (base, bodies) => {
      const html = bodies.get('').toString('utf8');
      const hrefs = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)]
        .map((tag) => /href="([^"]+)"/.exec(tag[0])?.[1])
        .filter(Boolean);
      const css = [];
      for (const href of hrefs) {
        const response = await globalThis.fetch(new globalThis.URL(href, base));
        if (response.ok) css.push(await response.text());
      }
      return css.join('\n');
    },
  });
}

export async function fetchRoutesFromNextStart(root, routes, { timeoutMs = 90_000, onReady = null } = {}) {
  if (!existsSync(join(root, '.next', 'BUILD_ID'))) return null;
  let nextBin;
  try {
    nextBin = createRequire(join(root, 'package.json')).resolve('next/dist/bin/next');
  } catch {
    return null;
  }
  const port = await freePort();
  const child = spawn(process.execPath, [nextBin, 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: root,
    stdio: 'ignore',
    env: { ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' },
  });
  let exited = false;
  child.once('exit', () => {
    exited = true;
  });
  try {
    const deadline = Date.now() + timeoutMs;
    const result = new Map();
    while (Date.now() < deadline && !exited) {
      try {
        for (const route of routes) {
          if (result.has(route)) continue;
          const response = await globalThis.fetch(`http://127.0.0.1:${port}/${route}`);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          result.set(route, Buffer.from(await response.arrayBuffer()));
        }
        return onReady ? await onReady(`http://127.0.0.1:${port}/`, result) : result;
      } catch {
        await delay(500);
      }
    }
    return null;
  } finally {
    child.kill();
  }
}
