// Schema v1 of `panux.spec.json`, plus the grammar of the two JSDoc block tags
// that feed it. Shared by `generate-spec.mjs` (validates its own output, writes
// the JSON Schema) and `verify-spec.mjs` (validates the served bodies).
//
// The spec is generated from the docs build (props tables, component registry,
// MDX frontmatter, built CSS, JSDoc tags, the built eslint plugin); it is served
// by the docs site only at /panux.spec.json and is NOT part of the npm tarball
// (FD0 plan OQ14).
//
// SCHEMA POLICY (decided FD0 M1c, documented in api-conventions.md):
//   - Additive changes (a new optional or required key, a new `category` value,
//     a new `status`-free field) keep `specVersion` 1. A consumer ignores keys it
//     does not know. The SERVED schema therefore PERMITS unknown keys
//     (`additionalProperties: {}`), so a v1 consumer validating with the served
//     schema keeps working when the next additive key ships.
//   - A breaking change (a key removed, renamed or retyped, a value's meaning
//     changed) bumps `specVersion` and gets a versioned schema URL
//     (`/panux.spec.v2.schema.json`); the v1 schema stays at the URL below.
//   - The generator still validates its OWN output strictly (`specSchema`, every
//     object `.strict()`), so an unintended key never ships by accident. The two
//     schemas are built from one definition (`buildSpecSchema`), differing only in
//     the object policy.
//   - `category` is an open string: it is checked against the docs component
//     registry's categories (`validateSpec(..., { categories })`, verify-spec),
//     not against a closed enum, so a new sidebar category needs no schema change.
//
// JSDOC TAG GRAMMAR (FD0 plan OQ13, plus `@composes` from B1). The tags go in a component's own JSDoc
// block (the comment on the exported component function or const), one tag per
// line, never wrapped onto a second line. Repeat the tag for more entries.
// react-docgen-typescript joins repeated tags of one name with a newline, which
// is why a wrapped tag cannot be told apart from the next one and is rejected.
// Within one exported component a `@dataAttribute` name and a `@keyboard` key
// string may each appear only once (generate-spec.mjs reports duplicates).
//
//   @dataAttribute <name> [<value>|<value>|...] <description>
//     <name>         `data-` followed by lowercase letters, digits and hyphens;
//                    the reserved `data-panux-` internal namespace is rejected.
//     <value list>   optional; present only when the second word contains `|`;
//                    at least two lowercase values (letters, digits, hyphens).
//                    Leave it out for a presence attribute (rendered with an
//                    empty value) and for an open-ended value.
//     <description>  required, free text to the end of the line.
//
//   @keyboard <keys> => <action>
//     <keys>         ONE key or combination in the normalised grammar below; the
//                    first ` => ` splits it from the action. Two keys that do the
//                    same thing are two tags.
//     <action>       required, free text to the end of the line.
//
// KEY GRAMMAR (`<keys>`, case-sensitive, no spaces anywhere): zero or more
// modifiers, then exactly one key, joined by `+`:
//     Shift+Tab    Control+K    Control+Shift+ArrowDown    Escape    Enter
//   - Modifiers are `Control`, `Alt`, `Shift`, `Meta`, in that order, each once.
//   - A key is a `KeyboardEvent.key` name in its canonical spelling: `Escape`,
//     `Enter`, `Space`, `Tab`, `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`,
//     `Home`, `End`, `PageUp`, `PageDown`, `Delete`, `Backspace`, `F1`; a letter
//     is written uppercase (`K`); a digit as itself; `Plus` is the `+` key.
//   - Aliases and spaced forms are rejected with the canonical spelling named:
//     `Esc`, `Return`, `Spacebar`, `Ctrl`, `Cmd`, `Option`, `Shift + Tab`, `shift+tab`.
//
//   @composes <slug>
//     <slug>         ONE registry slug (`button`, `icon-button`): the component this
//                    one renders. One slug per tag, one tag per line; repeat the tag
//                    to compose more than one component. It declares that this
//                    component INHERITS the composed component's documented
//                    `dataAttributes` and `keyboard` entries in the spec. It does
//                    not inherit `cssVariables` (a composed component's variables
//                    are not this component's, see generate-spec.mjs) or `props`
//                    (props come from this component's own props table).
//                    Composition is transitive (CloseButton composes IconButton,
//                    which composes Button, so CloseButton inherits both). An own
//                    entry wins on a collision (the same data attribute name or the
//                    same keys on the same part); inherited entries come after the
//                    own ones and carry the name of the part whose export has the
//                    tag (Form.Submit for Form), else the root part name. An empty
//                    tag, a value with spaces, an invalid slug, a duplicate, a self
//                    reference, a slug that is not a component and a cycle are all
//                    rejected. The spec lists the direct slugs, sorted, as the
//                    optional `composes` array of the component entry.
//
// A malformed tag throws with the component and the offending line; nothing is
// skipped silently. `data-panux-*` attributes are internal and are excluded
// from the spec and from the source drift guard on both sides.
//
// CSS VARIABLE `default`: the first declaration of the variable in the
// component's built stylesheet (`dist/<subpath>.css`), which is the base rule's
// value or, for a variable only set by a variant, that variant's value. It is
// the declared value as written, for example `var(--panux-space-4)`. Only the
// component's own `--panux-<slug>-*` variables are listed (generate-spec.mjs).
import { z } from 'zod';
import { SITE_URL } from './lib/site.mjs';
import { isSlug, SLUG_PATTERN } from './lib/slug.mjs';

export const SPEC_VERSION = 1;
export const SPEC_PACKAGE = '@panux-ui/react';
/** The `$id` of the v1 JSON Schema: the URL the docs site serves it at. A v2 schema gets its own URL. */
export const SCHEMA_URL = `${SITE_URL}/panux.spec.schema.json`;

export const DATA_ATTRIBUTE_NAME = /^data-(?!panux-)[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
// A data-attribute value is a kebab token, the same grammar as a slug.
const VALUE_TOKEN = SLUG_PATTERN;

const MODIFIERS = ['Control', 'Alt', 'Shift', 'Meta'];
const KEY_TOKEN = String.raw`(?:[A-Z][A-Za-z0-9]*|[0-9]|[/?.,;'\[\]=-])`;
/** The shape of a normalised key string; the order and alias rules are in `checkKeys`. */
export const KEYS_PATTERN = new RegExp(`^(?:(?:Control|Alt|Shift|Meta)\\+)*${KEY_TOKEN}$`);
const KEY_ALIASES = {
  Esc: 'Escape',
  Return: 'Enter',
  Spacebar: 'Space',
  Ctrl: 'Control',
  Cmd: 'Meta',
  Command: 'Meta',
  Option: 'Alt',
  Del: 'Delete',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  PgUp: 'PageUp',
  PgDn: 'PageDown',
  Ins: 'Insert',
};

function fail(owner, line, reason) {
  throw new Error(`${owner}: malformed JSDoc tag "${line}": ${reason}`);
}

/** Splits a raw tag block (one tag per line) into its lines; blank lines are malformed. */
export function splitTagLines(owner, tagName, raw) {
  if (typeof raw !== 'string') return [];
  return raw.split('\n').map((line) => {
    const text = line.trim();
    if (text === '') fail(owner, `@${tagName}`, 'empty tag');
    return text;
  });
}

/** Parses one `@dataAttribute` line (without the tag name) into `{ name, values?, description }`. */
export function parseDataAttributeLine(owner, line) {
  const match = /^(\S+)\s+(.+)$/.exec(line);
  if (!match) {
    return fail(
      owner,
      line,
      'expected `<name> [<a>|<b>] <description>`; a description is required',
    );
  }
  const [, name, rest] = match;
  if (!DATA_ATTRIBUTE_NAME.test(name)) {
    return fail(
      owner,
      line,
      `"${name}" is not a valid data attribute name (data-<lowercase-words>, not data-panux-*)`,
    );
  }
  const second = /^(\S+)(?:\s+(.+))?$/.exec(rest);
  const maybeValues = second?.[1] ?? '';
  if (maybeValues.includes('|')) {
    const values = maybeValues.split('|');
    if (values.length < 2 || !values.every((value) => VALUE_TOKEN.test(value))) {
      return fail(
        owner,
        line,
        `"${maybeValues}" is not a value list (two or more lowercase values joined by |)`,
      );
    }
    if (new Set(values).size !== values.length)
      return fail(owner, line, 'duplicate value in the value list');
    const description = second?.[2]?.trim();
    if (!description) return fail(owner, line, 'a description is required after the value list');
    return { name, values, description };
  }
  return { name, description: rest.trim() };
}

/**
 * Parses one `@composes` line (without the tag name) into the slug it names. The
 * slug is validated with the shared slug rule before anyone uses it. Self
 * reference, duplicates, unknown slugs and cycles need the whole component set and
 * are checked in generate-spec.mjs.
 */
export function parseComposesLine(owner, line) {
  if (/\s/.test(line)) {
    return fail(owner, line, 'expected exactly one component slug; use one @composes tag per slug');
  }
  if (!isSlug(line)) {
    return fail(
      owner,
      line,
      `"${line}" is not a component slug (lowercase letters, digits and hyphens)`,
    );
  }
  return line;
}

/**
 * The cycles in a composition graph (`Map<slug, slug[]>`), each as a path that ends
 * where it starts (`['a', 'b', 'a']`), one per distinct set of members, in a stable
 * order. An edge to a slug that is not a key of the graph is ignored here (an
 * unknown slug is reported separately).
 */
export function composesCycles(graph) {
  const cycles = [];
  const seen = new Set();
  const state = new Map();
  const stack = [];
  const visit = (slug) => {
    state.set(slug, 'active');
    stack.push(slug);
    for (const next of [...(graph.get(slug) ?? [])].sort()) {
      if (!graph.has(next)) continue;
      if (state.get(next) === 'active') {
        const path = [...stack.slice(stack.indexOf(next)), next];
        const key = [...new Set(path)].sort().join(',');
        if (!seen.has(key)) {
          seen.add(key);
          cycles.push(path);
        }
      } else if (!state.has(next)) {
        visit(next);
      }
    }
    stack.pop();
    state.set(slug, 'done');
  };
  for (const slug of [...graph.keys()].sort()) if (!state.has(slug)) visit(slug);
  return cycles;
}

/** Throws (through `fail`) unless `keys` follows the normalised key grammar documented above. */
function checkKeys(owner, line, keys) {
  if (/\s/.test(keys)) {
    return fail(owner, line, `"${keys}" has spaces; write the keys joined by "+" (Shift+Tab)`);
  }
  const tokens = keys.split('+');
  for (const token of tokens) {
    if (token in KEY_ALIASES) {
      return fail(owner, line, `"${token}" is not canonical; write "${KEY_ALIASES[token]}"`);
    }
    if (!new RegExp(`^${KEY_TOKEN}$`).test(token)) {
      return fail(
        owner,
        line,
        `"${token}" is not a canonical key name (PascalCase such as Escape or ArrowDown, an uppercase letter, a digit; "Plus" for the + key)`,
      );
    }
  }
  const key = tokens[tokens.length - 1];
  if (MODIFIERS.includes(key)) return fail(owner, line, `"${keys}" ends in a modifier, not a key`);
  let previous = -1;
  for (const modifier of tokens.slice(0, -1)) {
    const index = MODIFIERS.indexOf(modifier);
    if (index === -1) {
      return fail(owner, line, `"${modifier}" is not a modifier; the key goes last`);
    }
    if (index <= previous) {
      return fail(owner, line, `modifiers go once each in the order ${MODIFIERS.join('+')}`);
    }
    previous = index;
  }
  return undefined;
}

/** Parses one `@keyboard` line (without the tag name) into `{ keys, action }`. */
export function parseKeyboardLine(owner, line) {
  const index = line.indexOf(' => ');
  if (index === -1) return fail(owner, line, 'expected `<keys> => <action>`');
  const keys = line.slice(0, index).trim();
  const action = line.slice(index + 4).trim();
  if (!keys) return fail(owner, line, 'the keys before " => " are empty');
  if (!action) return fail(owner, line, 'the action after " => " is empty');
  checkKeys(owner, line, keys);
  return { keys, action };
}

const nonEmpty = z.string().min(1);
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DOCS_PATH = /^\/docs(\/[a-z0-9-]+)*$/;
const DOCS_URL = new RegExp(`^${escapeRegExp(SITE_URL)}/docs(/[a-z0-9-]+)*$`);

/**
 * The one definition of the spec shape. `object` picks the object policy:
 * `z.strictObject` for the generator's own check, `z.looseObject` for the served
 * schema (unknown keys allowed, see the policy above).
 */
function buildSpecSchema(object) {
  const propSchema = object({
    type: nonEmpty,
    default: z.string().nullable(),
    required: z.boolean(),
    description: z.string().nullable(),
  });

  const partSchema = object({
    name: nonEmpty,
    exportName: nonEmpty,
    element: nonEmpty.nullable(),
    props: z.record(nonEmpty, propSchema),
    extendsDomProps: z.boolean(),
  });

  const dataAttributeSchema = object({
    name: z.string().regex(DATA_ATTRIBUTE_NAME),
    part: nonEmpty,
    values: z.array(z.string().regex(VALUE_TOKEN)).min(2).optional(),
    description: nonEmpty,
  });

  const cssVariableSchema = object({
    name: z.string().regex(/^--panux-[a-z0-9]+(-[a-z0-9]+)*$/),
    part: nonEmpty,
    default: nonEmpty,
  });

  const keyboardSchema = object({
    keys: z.string().regex(KEYS_PATTERN),
    part: nonEmpty,
    action: nonEmpty,
  });

  const componentSchema = object({
    name: nonEmpty,
    slug: z.string().regex(SLUG_PATTERN),
    // Open string, null for a foundation without a sidebar category; checked
    // against the registry's categories, not a closed enum (policy above).
    category: nonEmpty.nullable(),
    subpath: z.string().regex(SLUG_PATTERN),
    // The docs page's frontmatter `status` (same vocabulary as source.config.ts);
    // null when the page declares none (the Layout pages predate the field).
    status: z.enum(['stable', 'beta', 'experimental']).nullable(),
    // Absolute URL on the docs site (SITE_URL) and the same page's site path.
    docsUrl: z.string().regex(DOCS_URL),
    docsPath: z.string().regex(DOCS_PATH),
    description: nonEmpty,
    parts: z.array(partSchema).min(1),
    dataAttributes: z.array(dataAttributeSchema),
    cssVariables: z.array(cssVariableSchema),
    keyboard: z.array(keyboardSchema),
    lintRules: z.array(z.string().regex(/^panux\/[a-z0-9]+(-[a-z0-9]+)*$/)),
    // Additive (B1; specVersion stays 1): the registry slugs of the components
    // this one renders and inherits dataAttributes and keyboard from. Sorted, and
    // present only when the component composes another.
    composes: z.array(z.string().regex(SLUG_PATTERN)).min(1).optional(),
  });

  return object({
    specVersion: z.literal(SPEC_VERSION),
    package: z.literal(SPEC_PACKAGE),
    version: z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/),
    generatedFrom: z.literal('docs build'),
    components: z.array(componentSchema).min(1),
  });
}

/** What the generator validates its own output against: every object strict. */
export const specSchema = buildSpecSchema(z.strictObject);
/** What the site serves as JSON Schema: the same shape, unknown keys permitted. */
export const servedSpecSchema = buildSpecSchema(z.looseObject);

/** The JSON Schema served beside the spec: permissive, with its `$id`. */
export function buildJsonSchema() {
  const { $schema, ...rest } = z.toJSONSchema(servedSpecSchema, { target: 'draft-2020-12' });
  return { $schema, $id: SCHEMA_URL, title: 'panux.spec.json (specVersion 1)', ...rest };
}

/**
 * Throws one Error listing every schema issue, or returns the parsed spec. Strict:
 * an unknown key is an error. With `categories` (an iterable of the registry's
 * category names) a component whose category is neither null nor in it is an
 * error too.
 */
export function validateSpec(spec, { categories } = {}) {
  const result = specSchema.safeParse(spec);
  const lines = result.success
    ? []
    : result.error.issues.map(
        (issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`,
      );
  if (categories) lines.push(...categoryIssues(spec, categories));
  if (lines.length === 0) return result.data;
  throw new Error(`panux.spec.json does not match the schema:\n${lines.join('\n')}`);
}

/** Issue lines for every component whose category is not null and not in `categories`. */
export function categoryIssues(spec, categories) {
  const known = new Set(categories);
  const lines = [];
  for (const [index, component] of (spec?.components ?? []).entries()) {
    const category = component?.category;
    if (category !== null && category !== undefined && !known.has(category)) {
      lines.push(
        `  - components.${index}.category: "${category}" is not a registry category (${[...known].join(', ')})`,
      );
    }
  }
  return lines;
}
