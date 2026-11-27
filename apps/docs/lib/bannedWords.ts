/**
 * The one list of hype words and filler that site copy never uses
 * (design-system.md Voice). Shared by the landing voice test
 * (app/_landing/Landing.test.tsx) and the intro page voice test
 * (app/introContent.test.ts), so the two cannot drift apart.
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
] as const;
