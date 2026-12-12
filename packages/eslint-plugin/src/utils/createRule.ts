import { ESLintUtils } from '@typescript-eslint/utils';

/**
 * Where each rule's documentation is planned to live. The docs site does not
 * have a rules section yet, so these URLs do not resolve until one exists. The
 * rule documentation that does exist is `docs/rules/<name>.md` in this
 * package's source directory (the published tarball carries only `dist`).
 */
const DOCS_BASE_URL = 'https://panux-ui.vercel.app/docs/rules';

/**
 * The extra `meta.docs` field every Panux rule declares: the slugs (kebab-case
 * subpaths such as `blockquote`) of the components the rule covers. The docs
 * site's spec generator reads it from the built plugin to fill each component's
 * `lintRules`, and fails the build when a rule names no component or an unknown one.
 */
export interface PanuxRuleDocs {
  components: readonly string[];
}

export const createRule = ESLintUtils.RuleCreator<PanuxRuleDocs>(
  (name) => `${DOCS_BASE_URL}/${name}`,
);
