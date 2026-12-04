/**
 * Names of other component libraries that the site's own voice never uses outside
 * a component page's interop notes (`identity.md`, Differentiation checklist item 4:
 * no competitor named and no "unlike other libraries" wording). The voice test
 * (app/introContent.test.ts) scans every non-component docs page with
 * `COMPETITOR_PATTERNS`, and app/components/Reference.test.tsx scans the text the
 * reference components write themselves; the landing page is not scanned. A component page may name a tool it interoperates with
 * (the Prose page explains the `.prose` class clash with a typography plugin), so
 * component pages are not scanned.
 *
 * Plain generic words that are also library names (`blueprint`, `carbon`) are left
 * out on purpose: they would flag ordinary prose.
 */
export const COMPETITOR_NAMES = [
  'Chakra',
  'Radix',
  'shadcn',
  'Material UI',
  'MUI',
  'Mantine',
  'Ant Design',
  'antd',
  'Bootstrap',
  'Headless UI',
  'React Aria',
  'Ariakit',
  'Park UI',
  'NextUI',
  'HeroUI',
  'PrimeReact',
  'Fluent UI',
  'Blueprint.js',
  'Carbon Design',
] as const;

/** Wording that compares the library with others without naming one. */
export const COMPARISON_PHRASES = [
  'unlike other libraries',
  'unlike other component libraries',
  'unlike most libraries',
  'other libraries do not',
  "other libraries don't",
] as const;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One case-insensitive, whole-word pattern per name, so `MUI` never matches inside another word. */
export const COMPETITOR_PATTERNS: ReadonlyArray<{ name: string; pattern: RegExp }> = COMPETITOR_NAMES.map((name) => ({
  name,
  pattern: new RegExp(`(?<![A-Za-z0-9])${escape(name)}(?![A-Za-z0-9])`, 'i'),
}));
