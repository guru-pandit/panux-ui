/**
 * The one list of hype words and filler that site copy never uses
 * (design-system.md Voice). Shared by the landing voice test
 * (app/_landing/Landing.test.tsx) and the intro page voice test
 * (app/introContent.test.ts), so the two cannot drift apart.
 *
 * `coming soon` is a rule from identity.md (Differentiation checklist item 7,
 * OQ-14): no page promises anything unbuilt. It is scanned wherever this list is
 * used, which is the landing page, the intro pages, the Validation guide and (EX-1b)
 * every non-component page. Component pages are not scanned by this list; their
 * "Coming soon" carry-forward wording is a separate open item (ISSUE-F1B-9).
 */
export const BANNED_WORDS = [
  'beautiful',
  'blazing',
  'blazingly',
  'magical',
  'magic',
  'seamless',
  'seamlessly',
  'powerful',
  'effortless',
  'effortlessly',
  'stunning',
  'delightful',
  'revolutionary',
  'cutting-edge',
  'next-generation',
  'world-class',
  'best-in-class',
  'supercharge',
  'lightning',
  'game-changing',
  'robust',
  'simply',
  'just',
  'coming soon',
] as const;
