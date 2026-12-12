// Pins the production security headers (scripts/lib/security-headers.mjs).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from './lib/security-headers.mjs';

const directives = Object.fromEntries(
  CONTENT_SECURITY_POLICY.split('; ').map((d) => {
    const [name, ...values] = d.split(' ');
    return [name, values];
  }),
);

describe('security headers', () => {
  it('never allows eval, remote scripts or a wildcard source', () => {
    assert.deepEqual(directives['script-src'], ["'self'", "'unsafe-inline'"]);
    assert.doesNotMatch(CONTENT_SECURITY_POLICY, /unsafe-eval|https?:|\*/);
  });

  it('locks plugins, base URI, framing and form targets', () => {
    assert.deepEqual(directives['object-src'], ["'none'"]);
    assert.deepEqual(directives['base-uri'], ["'self'"]);
    assert.deepEqual(directives['frame-ancestors'], ["'none'"]);
    assert.deepEqual(directives['form-action'], ["'self'"]);
    assert.deepEqual(directives['default-src'], ["'self'"]);
  });

  it('sends the companion headers', () => {
    const byKey = Object.fromEntries(SECURITY_HEADERS.map((h) => [h.key, h.value]));
    assert.equal(byKey['X-Content-Type-Options'], 'nosniff');
    assert.equal(byKey['Referrer-Policy'], 'strict-origin-when-cross-origin');
    assert.equal(byKey['X-Frame-Options'], 'DENY');
    assert.match(byKey['Permissions-Policy'], /camera=\(\).*microphone=\(\).*geolocation=\(\)/);
    assert.equal(byKey['Content-Security-Policy'], CONTENT_SECURITY_POLICY);
  });
});
