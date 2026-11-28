# ADR 0002: Icon System (`@panux-ui/icons`)

**Status:** Accepted
**Date:** 2026-11-27

`@panux-ui/icons` has been a placeholder package (`version = '0.0.0'`) since the scaffold. This record fixes what the icon set is, how it is drawn, built and shipped, and how it relates to `@panux-ui/react`, before any icon is drawn. It amends decision A3 of the Buttons family (`.claude/context/identity.md`): the icons codegen moves out of family D2 into its own track. The full plan, with every open question and its answer, is summarised in `.claude/PROGRESS.md` ("Icons track (IC) plan approved 2026-11-27").

## 1. Track, not family: IC runs parallel to Forms

**Decision:** The set is built as the Icons track (IC), a package deliverable, not a component family. It runs beside Forms and is never blocked by it, and it does not change the phase order. The `Icon` component stays in family D2 (class P, Data Display, release 0.3.0); only the `@panux-ui/icons` codegen moves out of D2.

**Context:** B1 is icon-agnostic (icons are children), `docs/ROADMAP.md` M2.1 and the A3 note scoped only a minimal codegen inside D2, and nothing recorded the size, content or timing of a real set. The developer approved the track on 2026-11-27 (OQ-I1).

**Consequence:** The delivery model gains an IC entry (`delivery-model.md` section 5): milestones I0 (about 18 icons), I1 (about 160), I2 (about 350) and I3 (500 or more), with no date promised for I2 or I3. Commits follow `delivery-model.md` section 6 and are serialized with Forms commits on `develop`.

## 2. Drawing spec: one 24 master, outline, stroke 1.75

**Decision:** Every icon is drawn on a 24 x 24 viewBox with a 20 x 20 live area, round caps and joins, outer corner radius 2 units (1 on small shapes), angles of 0, 45 and 90 degrees, coordinates in multiples of 0.25, `fill="none"`, and `currentColor` as the only colour. The default stroke width is **1.75** (chosen by the developer after the stroke trial on 2026-11-27, which compared 1.5, 1.75 and 2). It is set once on the root, never per element. The full table and the review checklist are in `.claude/context/design-system.md` (Iconography).

**Alternatives considered:** Stroke 2.0 (the weight of several common sets; avoided on originality grounds and because it is heavy at 16 px) and stroke 1.5 (thin at 16 px). A separate 16-unit master per icon was rejected for v1: it doubles drawing time and bytes. Duotone was rejected: it needs a second colour, which means either a token decision or a hard-coded opacity, and it doubles review cost.

**Consequence:** v1 is outline only through I2; about 60 curated `-filled` variants (state toggles such as star, heart, bookmark, bell and the status circles) ship in I3 (OQ-I3). A 24-unit icon at stroke 1.75 renders 1.46 px at 20 px and 1.17 px at 16 px, so every icon is reviewed at 16 px and consumers may pass `strokeWidth={2}` there. The library's own private glyphs (Close X, Button status marks, later Checkbox check and Select chevron) are the de facto 16-grid optical size (OQ-I4).

## 3. Source of truth and build pipeline

**Decision:** One SVG per icon (`packages/icons/svg/<name>.svg`, flat) plus one metadata sidecar (`packages/icons/meta/<name>.json`: `name`, `categories`, `tags`, `aliases`, `mirrorInRtl`, `status`, `addedIn`, optional `deprecated` and `fillExceptions`, `provenance`, `review`). A plain-Node pipeline (`scripts/lint-icons.mjs`, `scripts/build-icons.mjs`) lints the source against a strict allowlist, optimises with SVGO (pinned, explicit plugin list), parses the allowlisted grammar with a tiny strict parser (no SVGR, no HTML parser) and emits gitignored generated components, `dist/metadata.json` and `dist/svg/<name>.svg`. Only icons with `status: approved` are emitted; drafts stay in source.

**Consequence:** The allowlist is also the security boundary: no `script`, `foreignObject`, `use`, `style`, `id`, `on*` attribute, gradient, filter, mask or clip path can survive. `svgo` is the only new dependency, a devDependency of `@panux-ui/icons` alone, added through the `dependencies.md` process at step I-2 (exact version, licence and audit recorded then). One file per icon avoids merge conflicts during parallel batch authoring.

## 4. Runtime API

**Decision:** A shared internal `createIcon(name, nodes, { mirrorInRtl })` builds every component with `forwardRef` and `createElement` only: no hook, no directive, RSC-safe. Props extend `SVGProps<SVGSVGElement>`: `size` (default 24, OQ-I9), `color` (default `currentColor`), `strokeWidth` (default 1.75), `label` and `mirror` (`boolean | 'auto'`, default `'auto'`). Without a `label` the svg is `aria-hidden="true"` with `focusable="false"`; a non-empty `label` gives `role="img"` and `aria-label` and renders no `<title>` (tooltips are Tooltip's job, OQ-I10). Icons are not interactive, so there is no `asChild`. Each svg carries `data-panux-icon="<name>"` and, when mirroring applies, `data-panux-icon-mirror`.

**RTL (OQ-I11):** a standalone svg cannot detect direction, so mirroring is a data attribute plus an optional stylesheet, `@panux-ui/icons/styles.css`, with one rule (`[data-panux-icon-mirror]:dir(rtl)` and a `[dir="rtl"]` fallback setting `transform: scaleX(-1)`). `@panux-ui/react`'s `styles.css` gets the same rule later. The package `sideEffects` becomes `["*.css"]`.

**Consequence:** `label` matches the library vocabulary (IconButton `label`). The `ref` forwards to the `SVGSVGElement`, and DOM props and `className` spread. A `Button` still sizes child svgs through its own `:where(svg)` rule, which wins over the `size` attribute.

## 5. Package shape, naming and exports

**Decision:** File and subpath names are visual kebab-case (`exclamation-triangle`, not `warning`); meanings live in `aliases` and `tags`. React exports are `<Pascal>Icon` (`ExclamationTriangleIcon`), which never collides with the react `Icon` component. Exports: the barrel `.`, a `./*` subpath pattern (`@panux-ui/icons/<name>`), `./svg/*` raw files, `./metadata.json`, `./styles.css` and `./package.json`, each JS entry with the nested `types` conditions from pre-publish item 1 (BQ8-4). `react` and `react-dom` ^19 are peers marked optional, so an SVG-only consumer gets no warning (OQ-I13). Formats in v1 are React components, raw SVG and `metadata.json`; sprite sheets, CSS-mask builds, web components, a Figma library and font icons are post-v1.

**Consequence:** The `./*` pattern is a documented deviation from the explicit `types`/`import`/`require` triple per subpath in `api-conventions.md`: 500 explicit entries are unmanageable. A two-way guard (every approved icon resolves through the pattern in ESM and CJS with types; every dist icon file has metadata) replaces the explicit list. Each per-icon entry imports the shared runtime from its sibling output and never inlines it; no built file carries `"use client"`. Build time with 500 entries on Windows is benchmarked at step I-2, with a fallback of generator-written `.d.ts` stubs.

## 6. Relationship to `@panux-ui/react` (A3 kept)

**Decision:** `@panux-ui/react` and `@panux-ui/core` do not depend on `@panux-ui/icons` (OQ-I12). The library's internal glyphs stay private inline SVGs drawn to the same spec, guarded by a drift test planned for the optional step I-6. The `Icon` component in D2 is a styling wrapper (`asChild` over any svg, `size` through `--panux-icon-size-*`, `label` naming) and does not import the icons package. No Button, Icon Button or Close Button prop changes: there is no `startIcon` or `endIcon`.

**Alternative considered:** react depending on icons and importing per-icon subpaths. It gives one source, but changes the layering note in `architecture.md`, couples versions and turns any icon tweak into a visual change in Button.

**Consequence:** Consumers use `<IconButton label="Search"><SearchIcon /></IconButton>` with no library change, and the docs and demos switch from inline SVGs to `@panux-ui/icons` imports once I1 is committed. A weight mismatch exists between 24-grid consumer icons and the 16-grid private glyphs (Close Button's glyph is about 2.6 units in 24-unit terms, visibly heavier than the set); a visual-only re-tune is the optional step I-6, with no API change.

## 7. Originality, who draws, and the quality limit

**Decision:** Icons are drawn from the Panux spec and keyline template only. No path is traced, imported, autotraced or adjusted from another set, including permissively licensed ones (the Originality Requirement in `design-system.md` forbids it). Verification in v1 is a per-icon provenance log in the metadata (author, method `hand` or `ai-draft+human-review`, date, "no reference used"), the reviewer attestation in the checklist, and a structural guard that no two icons have equal normalised path data. Automated raster similarity against reference sets is deferred (OQ-I7): it needs new dev dependencies and a licence review. Brand logos, country flags, religious symbols and weapons are excluded (OQ-I16).

**Who draws (OQ-I6):** an AI agent drafts batches of 15 to 25 icons from the spec; the developer approves as designer of record; a human designer is brought in for pictorial categories if the I1 contact sheet disappoints. Only `approved` icons ship. The honest limit: an agent can write geometric path data reliably for arrows, chevrons, check, plus, circles and text-format marks, but pictorial icons (devices, commerce, media, weather, people) come out clumsy in proportion and balance, and rendered visual quality cannot be proven from path data. Review is the bottleneck, so I2 and I3 get no date.

## 8. Release, licence and docs

- **Version track (OQ-I14):** independent version, `private: true` until I1 is GO so the stub never ships in 0.1.0-alpha; first publish `0.1.0-alpha` alongside library 0.2.0 if ready, never blocking it. Semver policy for icons is in `api-conventions.md`.
- **Licence (OQ-I15):** MIT, with a `LICENSE` file in the package and an originality attestation for outside contributions.
- **No animation (OQ-I17):** icons never animate; `loader` is static; Spinner owns motion.
- **Docs (OQ-I18):** a new section tab "Icons" at `/docs/icons` (gallery, usage, accessibility, design), with no component-registry entry (the registry and spec guards are react-component-only). The gallery uses a native input and native radios until Input and Segmented Control are GO (OQ-I22).
- **Lint and spec (OQ-I19, OQ-I20):** `panux/icon-button-label` is extended to treat `@panux-ui/icons` elements as decorative after I1, between Forms families; an additive `icons` block in `panux.spec.json` and one `llms.txt` section follow after F1 commits (specVersion stays 1).
- **Working tree (OQ-I23):** the same `develop` tree, serialized commits, gates only on a green or committed tree.

## Consequences Going Forward

- `packages/icons` stops being a stub at step I-2 and gains one new devDependency (`svgo`); no runtime dependency is added and no dependency edge from react, core or tokens to icons is allowed.
- The token contract, theme engine and the published prop API of every component are unchanged by this decision.
- Any change to the grid, the default stroke width or the default `size` is a breaking change for icons (major in the semver policy) and needs its own approved plan.
- Instruction files updated with this record: `architecture.md`, `delivery-model.md`, `identity.md`, `design-system.md`, `api-conventions.md`, `dependencies.md`, `testing-strategy.md`, `docs-page-pattern.md`.
