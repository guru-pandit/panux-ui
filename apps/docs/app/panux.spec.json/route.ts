import { JSON_UTF8, staticGeneratedResponse } from '../../lib/static-generated';

/**
 * `GET /panux.spec.json`: the machine-readable contract of `@panux-ui/react`
 * (schema v1, `scripts/spec-schema.mjs`), generated at build time and served by
 * the docs site only; it is not in the npm tarball. Prerendered (`force-static`,
 * `revalidate = false`) and checked by `scripts/verify-spec.mjs`.
 */
export const dynamic = 'force-static';
export const revalidate = false;

export function GET() {
  return staticGeneratedResponse('panux.spec.json', JSON_UTF8);
}
