// Slug rules shared by the docs scripts that turn a registry slug or a package
// subpath into a file path (generate-spec.mjs, generate-docs-meta.mjs). A slug
// is interpolated into a path such as content/docs/components/<slug>.mdx, so a
// value like "../../etc/passwd" must be rejected BEFORE any path is joined.
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** A relative docs page path such as `theming/index.mdx`: slug segments only, no `..`, no absolute path. */
export const DOCS_PAGE_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*\.mdx$/;

export function isSlug(value) {
  return typeof value === 'string' && SLUG_PATTERN.test(value);
}

/** `AspectRatio` -> `aspect-ratio`; the component directory name -> its package subpath. */
export function kebabCase(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}
