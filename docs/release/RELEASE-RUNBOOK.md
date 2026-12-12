# Release runbook (npm publish from GitHub Actions)

Applies to `@panux-ui/react`, `@panux-ui/core`, `@panux-ui/tokens`, `@panux-ui/eslint-plugin`. Workflow: `.github/workflows/release.yml` (manual, `release/*` branches only). Developer-run; nothing here is automated beyond the workflow. The workflow never pushes a tag or merges; do both by hand, on an explicit decision.

Status of the claims below: items marked **(verified)** were read from the current npm docs on 2026-12-12 (docs.npmjs.com/trusted-publishers). Items marked **(guess)** are not confirmed: check them on the first dry run.

## 1. npm account 2FA

1. npmjs.com, avatar, Account, Two-Factor Authentication, Enable 2FA.
2. Choose "Authorization and publishing" (the strict level), with an authenticator app. Save the recovery codes offline.

## 2. Authentication: trusted publisher or token

The first publish of a brand-new package cannot use trusted publishing **(guess, strongly expected)**: the trusted publisher is configured on the package's settings page on npmjs.com, and that page does not exist until the package does **(verified: setup is under "package settings")**. So:

**Option A, recommended after the first publish (no stored secret).**
1. Do the first publish of all four packages with option B (below).
2. For each package: npmjs.com, the package, Settings, "Trusted Publisher", GitHub Actions. Fill in: owner `guru-pandit`, repository `panux-ui`, workflow filename `release.yml`, environment `npm-publish`. Under allowed actions tick `npm publish` (and dist-tag if wanted) **(verified: the allowed action must be chosen)**.
3. Requirements **(verified)**: npm CLI >= 11.5.1 and Node >= 22.14; the workflow already installs `npm@11` on Node 22, and has `id-token: write` on the publish job only. A new trusted-publisher entry must complete a successful publish within 2 days **(verified)**.
4. After it works, delete the `NPM_TOKEN` secret and revoke the token.

**Option B, first publish (granular token).**
1. npmjs.com, avatar, Access Tokens, Generate New Token, Granular Access Token.
2. Name `panux-ui-release`, expiry 7 days, Packages and scopes: Read and write, scope `@panux-ui` (or all packages if the scope option is not offered for a user scope **(guess)**), no organization permissions. Copy the token once.
3. GitHub: repo Settings, Secrets and variables, Actions, "New repository secret" (better: Environment secret under Settings, Environments, `npm-publish`), name `NPM_TOKEN`, paste the token. Never put it in a file or a chat.
4. The workflow reads it as `NODE_AUTH_TOKEN` and falls back to it only when the secret is set; with no secret it tries OIDC.

Whether `pnpm changeset publish` hands the OIDC exchange to npm correctly on pnpm 10 is a **(guess)**: pnpm publishes through the npm CLI, which does the exchange. If the OIDC run fails with an authentication error, use option B or run `npm publish` per package from the workflow.

## 3. Create the `npm-publish` environment

1. Repo Settings, Environments, New environment, name exactly `npm-publish`.
2. Tick "Required reviewers", add yourself, Save protection rules.
3. Optional: "Deployment branches and tags", Selected branches, add the pattern `release/*`.
Note: a repo owner cannot be blocked from approving their own run unless "Prevent self-review" is set; with one account leave it off.

## 4. Run the workflow

1. Cut `release/<version>` from `develop` after the release /checkpoint GO, run `pnpm changeset version`, commit, push the branch (explicit instruction only).
2. GitHub, Actions, Release, "Run workflow", branch `release/<version>` (any other branch is skipped by the guard).
3. **Dry run first**: leave "Dry run" ticked, dist-tag `alpha`. It runs install, typecheck, lint, test, build, size, check:packages, check:workflows, audit and `pnpm -r publish --dry-run`, then publishes nothing and does not ask for approval. Read the tarball file lists in the log.
4. **Real run**: run again with "Dry run" unticked. The `publish` job waits for the `npm-publish` reviewer: Review deployments, tick `npm-publish`, Approve and deploy. It publishes with `NPM_CONFIG_PROVENANCE=true` and `--tag alpha`.
5. Tag and merge yourself afterwards, only on an explicit decision: `git tag v<version>`, `git push origin v<version>`.

## 5. Check the result

```sh
npm view @panux-ui/react version dist.tarball
npm dist-tag ls @panux-ui/react        # expect: alpha: 0.1.0-alpha.0
npm dist-tag ls @panux-ui/core
npm dist-tag ls @panux-ui/tokens
npm dist-tag ls @panux-ui/eslint-plugin
```

- npmjs.com package page: a green "Provenance" badge and a link to the workflow run. Locally: `npm audit signatures` in a project that installed it.
- npm sets `latest` on a package's first publish whatever `--tag` says **(guess, observed for new packages)**. If `latest` points at the alpha and you do not want it: `npm dist-tag rm @panux-ui/react latest` (needs your 2FA; a package must keep at least one tag, so only after `alpha` exists). Repeat for each package.
- Install test in a scratch folder: `npm i @panux-ui/react@alpha`.

## 6. Rollback

- `npm unpublish` is limited: allowed within 72 hours of publish when nothing depends on the version, and name plus version can never be reused. Prefer deprecation.
- Deprecate a bad version (works any time, reversible): `npm deprecate @panux-ui/react@0.1.0-alpha.0 "Broken build, use 0.1.0-alpha.1"`; clear with an empty message `""`.
- Move users off it: publish the fixed version with the workflow, then `npm dist-tag add @panux-ui/react@0.1.0-alpha.1 alpha`.
- A leaked token: revoke it on npmjs.com (Access Tokens) at once, delete the GitHub secret, then audit `npm access` and recent publishes.

## 7. Vercel setup (docs site, project `panux-ui`, Hobby plan)

The repository carries `apps/docs/vercel.json` (framework `nextjs`, install from the monorepo root with the frozen lockfile, build with `pnpm turbo run build --filter=docs...` so every workspace dependency builds first) and `apps/docs/package.json` `engines.node` `22.x`. The security headers are set in `apps/docs/next.config.ts`, which Vercel applies, so there is nothing to click for them. What only the developer can set, in the Vercel dashboard (Project, Settings):

1. **General, Node.js Version: 22.x.** The first build ran Node 26 (the project default) and warned "Unsupported engine". `engines.node` `22.x` in `apps/docs/package.json` also pins it; set the dashboard value as well so the two agree.
2. **General, Root Directory: `apps/docs`**, and keep "Include source files outside of the Root Directory in the Build Step" **on** (the default). The build reads `packages/*` and `.generated`.
3. **Build and Development Settings:** Framework Preset Next.js. Leave Build Command, Install Command and Output Directory empty (not overridden): `vercel.json` supplies them, and a dashboard override would hide the file. Do not set an Output Directory.
4. **Git, Production Branch:** decide before the first alpha deploy. Recommended: keep `master` as the Production Branch (it only moves on an explicit merge), so pushes to `develop` and `release/*` become Preview deployments and the public address changes only when you merge. To make the alpha docs the public site before the first merge, set the Production Branch to `release/0.1.0-alpha` temporarily and set it back after the merge to `master`.
5. **Git, Ignored Build Step: Automatic** (none). Do not add a command: `apps/docs` depends on `packages/*`, so a path-based skip would miss changes there.
6. **Deployment Protection (Settings, Deployment Protection):** while the site is pre-release (`ROBOTS_INDEXABLE` is `false`), set Vercel Authentication to "Standard Protection" so Preview URLs need a Vercel login; the production domain stays public. For the manual QA on a real phone or in Safari, either log in to Vercel on that device or create a Protection Bypass for Automation token and use the share link (never commit it).
7. **Environment Variables:** none are needed. Remote Caching for Turborepo is already on (optional; the project works without it).
8. **Domains:** `panux-ui.vercel.app` is the address in use. Custom domains (`panux-ui.design`) are separate; `SITE_URL` in `apps/docs/scripts/lib/site.mjs` must match the domain that serves the site before the spec and `llms.txt` links are right.

After the first successful deploy, check on the live URL: `/` loads, `/docs/components/select` works, theme toggle, search (Ctrl+K), copy buttons, and the browser console has no `Content-Security-Policy` errors. Preview deployments can log CSP errors for the Vercel toolbar (`vercel.live`); the policy deliberately does not allow it, and the production domain has no toolbar. Vercel adds `Strict-Transport-Security` itself.

What the Content-Security-Policy does not cover (see `apps/docs/scripts/lib/security-headers.mjs`): `script-src` and `style-src` allow `'unsafe-inline'`, because Next writes a per-page inline RSC payload that cannot be hashed ahead of time without per-request rendering. It still blocks other origins, eval, plugins, framing and foreign form targets.

The build also verifies the search index and spec bodies, which Vercel's Next adapter relocates: `apps/docs/scripts/lib/next-output.mjs` looks in the plain Next path, then under `.next/server` and `.vercel/output`, then fetches from `next start`, and fails if none has the body. Run the docs build log through once after the first deploy: a `verify-search-index: body found in relocated build output: ...` line names where the adapter put it.
