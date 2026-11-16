// Minimal frontmatter parser (no gray-matter dependency), shared by
// generate-docs-meta.mjs and generate-spec.mjs. Every MDX page uses a flat
// `key: value` YAML block (no nesting, no multiline values), so a line-based
// parser is enough. Surrounding quotes on a value are stripped, so a quoted
// description ("Gadget: a thing.") reads the same as an unquoted one. CRLF safe.
export function parseFrontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
  if (!match) return {};
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const fieldMatch = /^(\w+):\s*(.*)$/.exec(line);
    if (!fieldMatch) continue;
    const [, key, rawValue] = fieldMatch;
    fields[key] = rawValue.trim().replace(/^["']|["']$/g, '');
  }
  return fields;
}
