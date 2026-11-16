// The one canonical origin of the docs site, shared by every docs script that
// writes an absolute URL (generate-spec.mjs: llms.txt links and the spec's
// docsUrl; verify-spec.mjs: the same links, checked). It is the official domain
// recorded in .claude/context/design-system.md, and the eslint plugin's rule
// docs URLs (packages/eslint-plugin/src/utils/createRule.ts) hard-code the same
// origin; generate-spec.test.mjs asserts the two agree, so a change to one
// cannot go unnoticed in the other.
//
// NOT LIVE YET: as of FD0 M1c the domain does not serve the site (nothing is
// deployed there), so every absolute URL in /llms.txt and /panux.spec.json
// points at an address that does not resolve until the first deploy. The
// constant, not each URL, is what changes if the origin ever differs.
export const SITE_URL = 'https://panux-ui.design';
