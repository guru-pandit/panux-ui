import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEXT_UTF8, staticGeneratedResponse } from '../lib/static-generated';
import * as llms from './llms.txt/route';
import * as spec from './panux.spec.json/route';
import * as schema from './panux.spec.schema.json/route';

const generated = (file: string) =>
  readFileSync(resolve(process.cwd(), '.generated', file), 'utf8');

/**
 * The three static routes serve the files `scripts/generate-spec.mjs` writes,
 * byte for byte, with an explicit content type and the static-route segment
 * config the search route uses (`revalidate = false`, plus `force-static`).
 */
describe('static spec routes', () => {
  const cases = [
    { name: '/llms.txt', route: llms, file: 'llms.txt', type: 'text/plain; charset=utf-8' },
    {
      name: '/panux.spec.json',
      route: spec,
      file: 'panux.spec.json',
      type: 'application/json; charset=utf-8',
    },
    {
      name: '/panux.spec.schema.json',
      route: schema,
      file: 'panux.spec.schema.json',
      type: 'application/json; charset=utf-8',
    },
  ];

  for (const { name, route, file, type } of cases) {
    it(`${name} serves the generated file with ${type}`, async () => {
      const response = route.GET();
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe(type);
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(await response.text()).toBe(generated(file));
    });

    it(`${name} is prerendered once at build time`, () => {
      expect(route.dynamic).toBe('force-static');
      expect(route.revalidate).toBe(false);
    });
  }

  it('serves JSON that parses and names the package', async () => {
    const body = JSON.parse(await spec.GET().text());
    expect(body.specVersion).toBe(1);
    expect(body.package).toBe('@panux-ui/react');
    expect(Array.isArray(body.components)).toBe(true);
  });
});

/**
 * M1c test review (S10): headers beyond the content type, no dynamic request
 * access, and the failure mode when a generated file is missing.
 */
describe('static spec routes: headers, staticness and failure mode', () => {
  const handlers = [
    { name: '/llms.txt', GET: llms.GET },
    { name: '/panux.spec.json', GET: spec.GET },
    { name: '/panux.spec.schema.json', GET: schema.GET },
  ];

  for (const { name, GET } of handlers) {
    it(`${name} sends the cache and sniffing headers, and takes no request (so it cannot render dynamically)`, () => {
      const response = GET();
      expect(response.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(GET.length).toBe(0);
    });

    it(`${name} returns the same bytes on every call`, async () => {
      expect(await GET().text()).toBe(await GET().text());
    });
  }

  it('throws (so a build fails) rather than serving an empty 200 when the generated file is missing', () => {
    // @ts-expect-error the parameter is the union of the three generated file names
    expect(() => staticGeneratedResponse('does-not-exist.txt', TEXT_UTF8)).toThrow(/ENOENT/);
  });

  it('serves the generated schema as JSON whose $schema names the dialect and whose $id is its own url', async () => {
    const body = JSON.parse(await schema.GET().text());
    expect(body.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(body.$id).toBe('https://panux-ui.vercel.app/panux.spec.schema.json');
  });

  it('serves a PERMISSIVE schema: unknown keys are allowed so an additive change keeps specVersion 1 valid', async () => {
    const body = JSON.parse(await schema.GET().text());
    expect(body.additionalProperties).not.toBe(false);
    expect(JSON.stringify(body)).not.toContain('"additionalProperties":false');
  });

  it('serves llms.txt as plain text that starts with the H1 and has no carriage return', async () => {
    const text = await llms.GET().text();
    expect(text.startsWith('# Panux UI\n')).toBe(true);
    expect(text).not.toContain('\r');
  });
});
