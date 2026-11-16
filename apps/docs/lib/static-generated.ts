import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The body of a static route that serves one file from `.generated/`
 * (`llms.txt`, `panux.spec.json`, `panux.spec.schema.json`), written by
 * `scripts/generate-spec.mjs` before every dev, build and test run. The file is
 * read at build time only: each route is `force-static` with `revalidate =
 * false`, so `next build` prerenders the body and the server never reads the
 * disk per request. The bytes are served exactly as generated, so
 * `scripts/verify-spec.mjs` can validate the prerendered body against the schema.
 */
/** The three files `scripts/generate-spec.mjs` writes to `.generated/`. */
export type GeneratedFile = 'llms.txt' | 'panux.spec.json' | 'panux.spec.schema.json';

export function staticGeneratedResponse(file: GeneratedFile, contentType: string): Response {
  const body = readFileSync(join(process.cwd(), '.generated', file), 'utf8');
  return new Response(body, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export const TEXT_UTF8 = 'text/plain; charset=utf-8';
export const JSON_UTF8 = 'application/json; charset=utf-8';
