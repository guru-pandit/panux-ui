/**
 * @panux-ui/eslint-plugin: lint rules that catch provable misuse of
 * @panux-ui/react components. Flat config only.
 *
 * ```js
 * import panux from '@panux-ui/eslint-plugin';
 * export default [panux.configs.recommended];
 * ```
 */
import type { TSESLint } from '@typescript-eslint/utils';
// Only `version` is imported, so the bundler keeps that one field and not the
// manifest's scripts and devDependencies (a dist test pins this).
import { version as manifestVersion } from '../package.json';
import { blockquoteParts } from './rules/blockquote-parts';
import { controlName } from './rules/control-name';
import { fieldParts } from './rules/field-parts';
import { iconButtonLabel } from './rules/icon-button-label';

export const version: string = manifestVersion;

export const rules = {
  'blockquote-parts': blockquoteParts,
  'control-name': controlName,
  'field-parts': fieldParts,
  'icon-button-label': iconButtonLabel,
};

const recommended: TSESLint.FlatConfig.Config = {
  name: 'panux/recommended',
  rules: {
    'panux/blockquote-parts': 'error',
    'panux/control-name': 'error',
    'panux/field-parts': 'error',
    'panux/icon-button-label': 'error',
  },
};

const plugin = {
  meta: { name: '@panux-ui/eslint-plugin', version },
  rules,
  configs: { recommended },
};

// The config references the plugin object, so `plugins` is set once the object
// exists (the identity is pinned by a test). One flat config object, not an
// array: `[panux.configs.recommended]` and `tseslint.config(panux.configs.recommended)`
// both work. It sets no languageOptions: JSX parsing stays the consumer's own
// parser configuration.
recommended.plugins = { panux: plugin as TSESLint.FlatConfig.Plugin };

export default plugin;
