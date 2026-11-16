import { JSON_UTF8, staticGeneratedResponse } from '../../lib/static-generated';

/**
 * `GET /panux.spec.schema.json`: the JSON Schema of `/panux.spec.json`, built
 * from the same zod definition the generator validates against but PERMISSIVE
 * (unknown keys allowed, `$id` set), so an additive change keeps specVersion 1
 * valid. Prerendered (`force-static`, `revalidate = false`).
 */
export const dynamic = 'force-static';
export const revalidate = false;

export function GET() {
  return staticGeneratedResponse('panux.spec.schema.json', JSON_UTF8);
}
