import { RuleTester, type Linter, type Rule } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, it } from 'vitest';
import type { TSESLint } from '@typescript-eslint/utils';

// ESLint's own RuleTester bound to vitest (not @typescript-eslint/rule-tester).
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

/** Flat-config RuleTester that parses TypeScript and JSX. */
export function createRuleTester(): RuleTester {
  return new RuleTester({
    languageOptions: {
      parser: tseslint.parser as Linter.Parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
}

/** TS-ESLint rule modules and ESLint's RuleModule differ only in typing. */
export function asEslintRule(
  rule: TSESLint.RuleModule<string, readonly unknown[]>,
): Rule.RuleModule {
  return rule as unknown as Rule.RuleModule;
}
