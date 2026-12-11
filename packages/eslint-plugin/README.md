# @panux-ui/eslint-plugin

Lint rules that catch misuse of `@panux-ui/react` components that the component itself cannot catch at run time.

## Policy: only provable misuse

A rule here reports a problem only when it can prove it from the one file being linted. When the answer depends on code it cannot see (a part returned from a helper component, a part passed as a prop value, a part under a component the rule does not know), the rule stays silent. A missed misuse is acceptable; a false positive is not. Each rule's page lists exactly what it does not report.

## Install

```sh
pnpm add -D @panux-ui/eslint-plugin eslint typescript
```

ESLint 9, flat config only. ESLint 10 is untested, so it is not claimed. `typescript` (`>=4.8.4 <6.1.0`) is a required peer dependency, also in a JavaScript-only project: the plugin's one runtime dependency, `@typescript-eslint/utils`, declares it as a required peer, so the plugin declares the same range instead of hiding it. The rules read JSX, so your config must parse it: use `typescript-eslint` for `.ts` and `.tsx`, or set `languageOptions.parserOptions.ecmaFeatures.jsx` for `.jsx`.

## Use

```js
// eslint.config.js
import panux from '@panux-ui/eslint-plugin';

export default [panux.configs.recommended];
```

`panux.configs.recommended` sets no `files` glob and no parser, so put it AFTER your own TypeScript or JSX parser config (for example typescript-eslint's); on its own, ESLint reports the file as ignored and no rule runs. It is one flat config object. It registers the plugin under the namespace `panux` and turns the rules below on as errors. To pick rules yourself:

```js
import panux from '@panux-ui/eslint-plugin';

export default [
  {
    plugins: { panux },
    rules: { 'panux/blockquote-parts': 'warn', 'panux/control-name': 'error', 'panux/icon-button-label': 'error' },
  },
];
```

From CommonJS, the plugin is `require('@panux-ui/eslint-plugin').default`.

## Rules

| Rule                      | Recommended | What it catches                                                                                                                                                                          |
| ------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `panux/blockquote-parts`  | error       | A `Blockquote.Caption` that is not a child of a `Blockquote.Root`, and an `asChild` child with the wrong tag                                                                             |
| `panux/control-name`      | error       | An `Input`, `Textarea`, `NativeSelect`, `NumberInput.Root`, single-thumb `Slider.Root`, `Checkbox.Group` or `Radio.Group` inside a `Field.Root` that has no `Field.Label`, or only empty ones, and no name of its own; a `Checkbox`, `Radio.Item` or `Switch` with no label, only empty ones, or no name on its `Input` |
| `panux/field-parts`       | error       | Several controls in one `Field.Root`, an `asChild` child with the wrong tag (`Field.Label`, `Fieldset.Root`, `Fieldset.Legend`), a `Fieldset.Legend` outside a fieldset, `htmlFor` on a `Field.Label` or a toggle label, a Checkbox, Radio item or Switch with no `Input` or two labels, two items of one group with the same value, a `NumberInput.Root` with no `NumberInput.Input` or a `Slider.Root` with no `Slider.Thumb`, look props (`variant`, `size`, `radius`, `colorScheme`) on `NumberInput.Root`, a `NativeSelect` `asChild` child that is not a `select`, and a `Slider.Thumb` `asChild` onto a void element |
| `panux/icon-button-label` | error       | An `IconButton` or `CloseButton` with a missing, empty or non-text `label`, a `Button` or `Form.Submit` that holds only an icon and has no accessible name (`aria-label`, `aria-labelledby`, `title`) |

The toggle checks cover `Checkbox` (with `Checkbox.Group`), `Radio` (`Radio.Group` and `Radio.Item`) and `Switch`, in the same two rules and under the same policy: only provable misuse is reported. A single Checkbox or Switch outside any Field and group is not reported as unnamed (a caller's `Field.Root` may name it), and a toggle part used outside its Root is not linted (a helper may render it inside one).

The same two rules cover `NativeSelect`, `NumberInput` (`NumberInput.Root` and `NumberInput.Input`) and `Slider`, under the same policy. A range Slider (a literal value array that is not one number, several thumbs, or thumbs rendered by a `.map`) is not reported as unnamed, because its thumb count is a runtime value.

Per-rule documentation, with incorrect and correct examples and the cases a rule does not report, is in the repository at `packages/eslint-plugin/docs/rules/<name>.md`. The documentation URL in each rule's metadata points at `https://panux-ui.design/docs/rules/<name>`. The docs site has no rules section yet, so that address does not resolve until one is added. Each rule also lists, in `meta.docs.components`, the slugs of the components it covers (`['blockquote']` for `blockquote-parts`, `['icon-button', 'close-button', 'button', 'form']` for `icon-button-label`, `['input', 'textarea', 'checkbox', 'radio', 'switch']` for `control-name`, `['field', 'fieldset', 'checkbox', 'radio', 'switch']` for `field-parts`); the docs site reads that from the built plugin to list the rule on each component's entry in its machine-readable spec.

## Imports the rules understand

Named, aliased, namespace and subpath imports from `@panux-ui/react` and `@panux-ui/react/<subpath>`. A component that happens to be named `Blockquote` or `IconButton` but is imported from somewhere else is ignored.

## Security

The rules read only the syntax tree of the file being linted. They do not evaluate code, make network requests, read other files or write files.

## Dependencies

One runtime dependency, `@typescript-eslint/utils` (exact version), and peer dependencies on `eslint` `^9.0.0` and `typescript` `>=4.8.4 <6.1.0` (the range `@typescript-eslint/utils` requires).
