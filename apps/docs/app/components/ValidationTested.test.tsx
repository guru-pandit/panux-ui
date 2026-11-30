import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deriveTestedLibraries, loadTestedLibraries } from '../../lib/validationTested';
import { ValidationTestedLibraries, ValidationTestedList } from './ValidationTested';

const root = process.cwd();
const json = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

describe('deriveTestedLibraries (fixtures)', () => {
  const core = { devDependencies: { zod: '^1.0.0', valibot: '^2.0.0', yup: '^3.0.0' } };
  const docs = { dependencies: { 'react-hook-form': '^4.0.0' } };

  it('reads each range from its own manifest and the installed version from the resolver', () => {
    const result = deriveTestedLibraries(core, docs, (name) => `${name}-installed`);
    expect(result).toEqual([
      { name: 'zod', range: '^1.0.0', installed: 'zod-installed', role: 'adapter' },
      { name: 'valibot', range: '^2.0.0', installed: 'valibot-installed', role: 'adapter' },
      { name: 'yup', range: '^3.0.0', installed: 'yup-installed', role: 'adapter' },
      { name: 'react-hook-form', range: '^4.0.0', installed: 'react-hook-form-installed', role: 'recipe' },
    ]);
  });

  it('throws when a listed library is missing from its manifest, so the page build fails', () => {
    expect(() => deriveTestedLibraries({ devDependencies: { zod: '^1.0.0' } }, docs, () => '1')).toThrow(/valibot/);
    expect(() => deriveTestedLibraries(core, { dependencies: {} }, () => '1')).toThrow(/react-hook-form/);
  });
});

describe('the rendered "What is tested" list', () => {
  it('matches the real package manifests: ranges from packages/core and apps/docs, installed versions from node_modules', () => {
    const core = json('../../packages/core/package.json');
    const docs = json('package.json');
    render(<ValidationTestedLibraries />);
    const items = screen.getAllByRole('listitem').map((item) => item.textContent ?? '');
    expect(items).toHaveLength(4);
    for (const name of ['zod', 'valibot', 'yup']) {
      const range = core.devDependencies?.[name];
      expect(range, `${name} range in packages/core`).toBeTruthy();
      const item = items.find((text) => text.startsWith(`${name} `));
      expect(item, name).toContain(`${name} ${range} (installed `);
    }
    const hookRange = docs.dependencies?.['react-hook-form'];
    expect(hookRange).toBeTruthy();
    expect(items.find((text) => text.startsWith('react-hook-form '))).toContain(
      `react-hook-form ${hookRange} (installed `,
    );
  });

  it('shows an installed version that satisfies its own manifest', () => {
    for (const library of loadTestedLibraries()) {
      expect(library.installed).toMatch(/^\d+\.\d+\.\d+/);
      const major = /\d+/.exec(library.range)?.[0];
      expect(library.installed.startsWith(`${major}.`), `${library.name} ${library.installed} vs ${library.range}`).toBe(true);
    }
  });

  it('a drifted list fails: rendering different libraries does not match the manifests', () => {
    const drifted = loadTestedLibraries().map((library) => ({ ...library, range: '^0.0.1' }));
    render(<ValidationTestedList libraries={drifted} />);
    const core = json('../../packages/core/package.json');
    const first = screen.getAllByRole('listitem')[0]?.textContent ?? '';
    expect(first).not.toContain(core.devDependencies?.zod ?? 'missing');
  });
});
