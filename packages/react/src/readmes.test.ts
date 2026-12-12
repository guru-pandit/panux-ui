import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * README gate (release checkpoint: a missing or stale README fails it). Runs
 * `scripts/check-readmes.mjs`, which checks that the root README and every package README exist, name
 * their package, show an install command and the licence, carry the docs URL in one reference link, and
 * that every `@panux-ui/*` import in a code fence resolves to a real `exports` key and named export.
 */
describe('READMEs', () => {
  it('pass scripts/check-readmes.mjs', () => {
    const script = resolve(__dirname, '../../../scripts/check-readmes.mjs');
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('check-readmes: OK');
  });
});
