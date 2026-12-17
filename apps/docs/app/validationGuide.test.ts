import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BANNED_WORDS } from '../lib/bannedWords';

/**
 * Content, voice, honesty, sidebar and link tests for the Validation guide
 * (content/docs/get-started/validation.mdx) and the two Field sections that link
 * to it. The intro-page voice test (app/introContent.test.ts) has a fixed page
 * list, so the guide has its own copy of those rules here.
 */
const docs = join(process.cwd(), 'content', 'docs');
const read = (page: string) => readFileSync(join(docs, page), 'utf8');
const guide = read('get-started/validation.mdx');
const field = read('components/field.mdx');

/** The prose of an MDX file: fenced code blocks removed. */
const prose = (source: string) => source.replace(/```[\s\S]*?```/g, '');

const INTERNAL = [
  { name: '.claude path', re: /\.claude\b/ },
  { name: 'ADR reference', re: /\bADR\b|docs\/adr/i },
  { name: 'FD0 gate', re: /\bFD0\b/ },
  { name: 'numbered step reference', re: /\bstep \d+\b/i },
  { name: 'phase reference', re: /\bphase \d\b/i },
  { name: 'checkpoint or gate', re: /\b(checkpoint|gate)\b/i },
  { name: 'SV track reference', re: /\bSV-\d|\bSV track\b/ },
];

describe('the Validation guide: voice and honesty', () => {
  it('has frontmatter with a title and a description', () => {
    expect(guide).toMatch(/^---\ntitle: Validation\ndescription: .+\n---\n/);
  });

  it('has no internal file, process or track references', () => {
    for (const { name, re } of INTERNAL) expect(guide, name).not.toMatch(re);
  });

  it('contains no banned hype words', () => {
    for (const word of BANNED_WORDS) {
      expect(guide, `banned word: ${word}`).not.toMatch(new RegExp(`\\b${word}\\b`, 'i'));
    }
  });

  it('states the pre-release status next to the install note', () => {
    expect(guide).toMatch(/Alpha release: the API may change/);
  });

  it('says "should work with any Standard Schema v1 library" and never "works with all|any"', () => {
    expect(guide).toContain('should work with any Standard Schema v1 library');
    expect(guide).not.toMatch(/works with (all|any)/i);
    expect(field).not.toMatch(/works with (all|any)/i);
    expect(field).toContain('should work with any other Standard Schema v1 library');
    expect(guide).not.toMatch(/\ball (Standard Schema|schema) librar/i);
  });

  it('names no other library than the tested ones and React Hook Form', () => {
    const others = [
      'formik',
      'arktype',
      'joi',
      'ajv',
      'superstruct',
      'typebox',
      'vest',
      'io-ts',
      'class-validator',
      'final form',
      'chakra',
      'radix',
      'shadcn',
      'mantine',
      'ant design',
      'material ui',
    ];
    const lower = guide.toLowerCase();
    for (const name of others) expect(lower, name).not.toMatch(new RegExp(String.raw`\b${name}\b`));
  });

  it('says Form.Root runs form-level validation on submit, links the Form page and no longer says it is missing', () => {
    expect(guide).toMatch(/Form-level validation runs in `Form\.Root`, and only there/);
    expect(guide).toContain('/docs/components/form#schema-validation');
    expect(guide).not.toMatch(/not available in `@panux-ui\/react` yet/);
    expect(guide).not.toMatch(/is your code for now/);
  });

  it('has every section of the plan, in order', () => {
    const headings = [
      '## Any Standard Schema library',
      '## Examples',
      '### Schema validation',
      '### Numbers and dates',
      '### Optional fields and empty strings',
      '### Choosing from a fixed list',
      '### Async checks and cancellation',
      '### Composing validators',
      '### Messages and languages',
      '### Native validation comes first',
      '## React Hook Form',
      '## TypeScript signatures',
      '## What is tested',
      '## Limits',
    ];
    let at = -1;
    for (const heading of headings) {
      const next = guide.indexOf(`\n${heading}\n`);
      expect(next, heading).toBeGreaterThan(at);
      at = next;
    }
  });

  it('has no hand-written props table (the entry is functions, not a component)', () => {
    expect(guide).not.toMatch(/<PropsTable/);
    expect(guide).not.toMatch(/\|\s*Prop\s*\|/);
  });

  it('renders every library name and version range through the derived component, not typed in prose', () => {
    expect(guide).toContain('<ValidationTestedLibraries />');
    expect(prose(guide)).not.toMatch(/\^\d+\.\d+/);
  });
});

describe('the Form-level validation section', () => {
  const section = guide.slice(
    guide.indexOf('\n## Form-level validation\n'),
    guide.indexOf('\n## React Hook Form\n'),
  );

  it('sits between the examples and React Hook Form and documents the three helpers', () => {
    expect(section.length).toBeGreaterThan(500);
    for (const name of ['schemaFormValidator', 'issuesToErrors', 'formDataToObject']) {
      expect(section, name).toContain('`' + name + '(');
    }
  });

  it('explains the path rules, the root key, the first-message rule and the string values', () => {
    expect(section).toContain('`items.0.name`');
    expect(section).toContain("`''`");
    expect(section).toContain('path: [');
    expect(section).toMatch(/first issue's message/);
    expect(section).toContain('`toInput`');
  });

  it('claims no library beyond the tested ones and says Form.Root runs schemaFormValidator on submit', () => {
    expect(section).toContain('tested with zod, valibot and yup');
    expect(section).toMatch(/`Form\.Root`[^.]*schemaFormValidator[^.]*on submit/);
    expect(section).toContain('<FormSchemaExample />');
    expect(section).not.toMatch(/not available in/);
    expect(section).not.toMatch(/works with (all|any)/i);
  });

  it('lists the five functions in the signatures section', () => {
    expect(guide).toContain('The entry exports five functions and their types.');
    for (const name of ['schemaFormValidator', 'issuesToErrors', 'formDataToObject']) {
      expect(guide, name).toMatch(new RegExp(String.raw`function ${name}\(`));
    }
  });
});

describe('the Get Started sidebar', () => {
  it('lists the guide, and every page its meta.json names exists', () => {
    const meta = JSON.parse(read('get-started/meta.json')) as { pages: string[]; root?: boolean };
    // EX-1b: the sidebar also holds the Frameworks pages; the guide stays last, under its own Guides group.
    expect(meta.pages.filter((entry) => !entry.startsWith('---'))).toEqual(['index', 'nextjs', 'vite', 'server-components', 'validation']);
    expect(meta.pages.slice(-2)).toEqual(['---Guides---', 'validation']);
    for (const page of meta.pages.filter((entry) => !entry.startsWith('---'))) {
      expect(existsSync(join(docs, 'get-started', `${page}.mdx`)), page).toBe(true);
    }
  });
});

/** GitHub-style heading slug, as Fumadocs generates the anchors. */
function slug(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

function anchorsOf(source: string): Set<string> {
  const anchors = new Set<string>();
  for (const match of prose(source).matchAll(/^#{1,6} (.+)$/gm)) anchors.add(slug(match[1] ?? ''));
  return anchors;
}

function resolvePage(path: string): string | null {
  const relative = path.replace(/^\/docs\/?/, '');
  for (const candidate of [`${relative}.mdx`, `${relative}/index.mdx`, 'index.mdx'].filter((c) => c !== 'index.mdx' || relative === '')) {
    if (existsSync(join(docs, candidate))) return candidate;
  }
  return null;
}

describe.each([
  ['the Validation guide', guide, 'get-started/validation.mdx'],
  ['the Field page', field, 'components/field.mdx'],
] as const)('internal links of %s', (_name, source, self) => {
  const links = [...source.matchAll(/\]\((\/docs[^)\s]*|#[^)\s]+)\)/g)].map((m) => m[1] as string);

  it('has links to check', () => {
    expect(links.length).toBeGreaterThan(0);
  });

  it.each(links)('%s resolves to an existing page and heading', (link) => {
    const [path = '', hash = ''] = link.split('#');
    const page = path === '' ? self : resolvePage(path);
    expect(page, `no page for ${link}`).not.toBeNull();
    if (hash) {
      expect(anchorsOf(read(page as string)).has(hash), `no heading #${hash} in ${page}`).toBe(true);
    }
  });
});

describe('the Field page sections', () => {
  it('adds Schema validation and Composing validators under Examples without moving existing sections', () => {
    for (const heading of [
      '### Label Placement',
      '### Validation timing',
      '### Async validation',
      '### Schema validation',
      '### Composing validators',
      '### Message precedence',
      '### Controlled invalid',
    ]) {
      expect(field, heading).toContain(`\n${heading}\n`);
    }
    expect(field.indexOf('### Async validation')).toBeLessThan(field.indexOf('### Schema validation'));
    expect(field.indexOf('### Composing validators')).toBeLessThan(field.indexOf('### Message precedence'));
  });

  it('links the guide and states the native-required interaction', () => {
    expect(field).toContain('(/docs/get-started/validation)');
    expect(field).toMatch(/\*\*Native validation comes first\.\*\* An empty `required` control shows the browser's own message/);
  });

  it('renders both new demos', () => {
    expect(field).toContain('<FieldSchemaValidationExample />');
    expect(field).toContain('<FieldComposeValidatorsExample />');
  });
});
