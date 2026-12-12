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
