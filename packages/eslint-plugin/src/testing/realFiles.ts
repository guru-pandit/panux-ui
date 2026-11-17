import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import panux from '../index';

// Shared by the two icon-button-label real-file tests
// (`rules/icon-button-label.realfiles.test.ts` and its `.guard.test.ts`). They
// lint the real files that render Button, IconButton and CloseButton (the docs
// demos and thumbnails import them from `@panux-ui/react`; the package's own
// stories and tests import them by relative path, which the rule rightly
// ignores), so a rule change that starts reporting valid, shipped usage fails.
// The whole recommended config is on, so the Blockquote rule is linted over
// the same files, unchanged.

/** The repo root. */
export const root = fileURLToPath(new URL('../../../../', import.meta.url));

/** The docs demo components directory (absolute, with a trailing slash). */
export const components = `${root}apps/docs/app/components/`;

/** The globs of every real file that renders the icon-only buttons. */
export const PATTERNS = [
  'apps/docs/app/components/{IconButtonDemos,CloseButtonDemos,ButtonDemos,ButtonServerDemos,ComponentDemos,ComponentThumbnails}.tsx',
  'packages/react/src/{Button,IconButton,CloseButton}/*.{ts,tsx}',
  'packages/react/src/asChild.contract.test.tsx',
];

/** An ESLint that runs `panux.configs.recommended` over TypeScript and JSX. */
export function createEslint(): ESLint {
  return new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
          parser: tseslint.parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
      },
      panux.configs.recommended,
    ] as ESLint.Options['overrideConfig'],
  });
}
