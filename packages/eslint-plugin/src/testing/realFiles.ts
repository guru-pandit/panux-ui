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
// the same files, unchanged. The Forms patterns do the same for control-name
// and field-parts (`rules/control-name.realfiles.test.ts` and
// `rules/field-parts.realfiles.test.ts`).

/** The repo root. */
export const root = fileURLToPath(new URL('../../../../', import.meta.url));

/** The docs demo components directory (absolute, with a trailing slash). */
export const components = `${root}apps/docs/app/components/`;

/** The globs of every real file that renders the icon-only buttons. */
export const PATTERNS = [
  'apps/docs/app/components/{IconButtonDemos,CloseButtonDemos,ButtonDemos,ButtonServerDemos,ComponentDemos,ComponentThumbnails,FormDemos}.tsx',
  'packages/react/src/{Button,IconButton,CloseButton,Form}/*.{ts,tsx}',
  'packages/react/src/asChild.contract.test.tsx',
  // The Forms components (panux/control-name and panux/field-parts): the docs
  // demos, the server demos and the package's own stories, tests and parity harness.
  'apps/docs/app/components/{InputDemos,TextareaDemos,FieldDemos,FieldsetDemos,FormsServerDemos}.tsx',
  'packages/react/src/{Input,Textarea,Field,Fieldset}/*.{ts,tsx}',
  // The toggles import each other by relative path, which the rules ignore; the
  // stories are linted with rewritten imports in `rules/toggles.realfiles.test.ts`.
  // The docs demos for the toggles import from the package subpaths, so the rules see them.
  'apps/docs/app/components/{CheckboxDemos,RadioDemos,SwitchDemos}.tsx',
  'packages/react/src/{Checkbox,Radio,Switch}/*.{ts,tsx}',
  'packages/react/src/forms.parity.test.tsx',
  // NativeSelect, NumberInput and Slider (F3). Their stories and tests import the parts by
  // relative path, which the rules ignore; the stories are linted with rewritten imports in
  // `rules/f3.realfiles.test.ts`. The docs demos join the globs when they exist (F3-10).
  'packages/react/src/{NativeSelect,NumberInput,Slider}/*.{ts,tsx}',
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
