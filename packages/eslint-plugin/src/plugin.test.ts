import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import panux, { rules, version } from './index';
import pkg from '../package.json';

const rulesDir = fileURLToPath(new URL('./rules/', import.meta.url));
const docsDir = fileURLToPath(new URL('../docs/rules/', import.meta.url));
const readme = readFileSync(fileURLToPath(new URL('../README.md', import.meta.url)), 'utf8');

const ruleFiles = readdirSync(rulesDir)
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
  .map((file) => file.replace(/\.ts$/, ''))
  .sort();

describe('plugin entry', () => {
  it('keeps the version in step with package.json', () => {
    expect(version).toBe(pkg.version);
    expect(panux.meta).toEqual({ name: '@panux-ui/eslint-plugin', version: pkg.version });
  });

  it('registers exactly the rule files in src/rules, and every rule has a docs file', () => {
    expect(Object.keys(rules).sort()).toEqual(ruleFiles);
    expect(panux.rules).toBe(rules);
    for (const name of ruleFiles) {
      expect(existsSync(`${docsDir}${name}.md`), `docs/rules/${name}.md is missing`).toBe(true);
    }
  });

  it('has a docs file for no rule that does not exist', () => {
    const docFiles = readdirSync(docsDir)
      .filter((file) => file.endsWith('.md'))
      .map((file) => file.replace(/\.md$/, ''))
      .sort();
    expect(docFiles).toEqual(ruleFiles);
  });

  it('exposes a flat recommended config that registers the plugin as panux', () => {
    const { recommended } = panux.configs;
    expect(Array.isArray(recommended)).toBe(false);
    expect(recommended.plugins?.panux).toBe(panux);
    expect(recommended.rules).toEqual({
      'panux/blockquote-parts': 'error',
      'panux/control-name': 'error',
      'panux/field-parts': 'error',
      'panux/icon-button-label': 'error',
    });
  });

  it('enables every rule in the recommended config', () => {
    const enabled = Object.keys(panux.configs.recommended.rules ?? {})
      .map((id) => id.replace(/^panux\//, ''))
      .sort();
    expect(enabled).toEqual(Object.keys(rules).sort());
  });

  it('lists every rule in the README rule table as recommended, and no rule that does not exist', () => {
    const rows = [...readme.matchAll(/^\| `panux\/([a-z-]+)` +\| (\w+) +\|/gm)].map((m) => [
      m[1],
      m[2],
    ]);
    expect(rows.map(([name]) => name).sort()).toEqual(Object.keys(rules).sort());
    for (const [, recommended] of rows) expect(recommended).toBe('error');
  });

  it('points each rule at a docs url under the docs site rules path', () => {
    for (const [name, rule] of Object.entries(rules)) {
      expect(rule.meta.docs?.url).toBe(`https://panux-ui.vercel.app/docs/rules/${name}`);
    }
  });

  it('declares, for every rule, the component slugs it covers in meta.docs.components', () => {
    // The docs site reads this from the built plugin to fill each component's
    // `lintRules` in panux.spec.json; a rule with none would fail that build.
    for (const [name, rule] of Object.entries(rules)) {
      const components = rule.meta.docs?.components;
      expect(
        Array.isArray(components) && components.length > 0,
        `${name} covers no component`,
      ).toBe(true);
      for (const slug of components ?? [])
        expect(slug, `${name}: component slug`).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    expect(rules['blockquote-parts'].meta.docs?.components).toEqual(['blockquote']);
    expect(rules['control-name'].meta.docs?.components).toEqual([
      'input',
      'textarea',
      'checkbox',
      'radio',
      'switch',
      'native-select',
      'number-input',
      'slider',
      'segmented-control',
      'select',
    ]);
    expect(rules['field-parts'].meta.docs?.components).toEqual([
      'field',
      'fieldset',
      'checkbox',
      'radio',
      'switch',
      'native-select',
      'number-input',
      'slider',
      'segmented-control',
      'select',
    ]);
    expect(rules['icon-button-label'].meta.docs?.components).toEqual([
      'icon-button',
      'close-button',
      'button',
      'form',
      'segmented-control',
      'icon',
      'alert',
    ]);
  });
});
