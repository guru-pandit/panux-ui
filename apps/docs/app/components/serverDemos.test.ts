import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * G5 pin (BQ-8 guard family, .claude/context/testing-strategy.md §RSC guard
 * family). The guard itself is the docs `next build`: it only proves the
 * library is Server Component safe if `BlockquoteDemos.tsx` really is a server
 * module that imports and renders an `asChild` component. Next 16 refuses a
 * hook import in a server module at import time and Flight refuses a non-null
 * `ref` at prerender, neither of which jsdom or react-dom/server can see. This
 * test fails if someone silences that proof by adding a directive back (the
 * easy "fix" for a red build) or by dropping the `asChild` demos.
 */
const source = readFileSync(join(__dirname, 'BlockquoteDemos.tsx'), 'utf8');

/** A directive is a standalone string statement; mentions inside comments do not match. */
const directive = /^\s*['"]use (client|server)['"];?\s*$/m;

describe('BlockquoteDemos.tsx stays a server module (the BQ-8 / D12 proof)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(source).not.toMatch(directive);
  });

  it('imports an asChild-capable component subpath and renders it with asChild', () => {
    expect(source).toMatch(/from '@panux-ui\/react\/blockquote'/);
    expect(source).toMatch(/<Blockquote\.Root asChild>/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(source).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(source).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(source).not.toMatch(/\sref=\{/);
  });
});

/**
 * BQ8-2 pin for Prose: `ProseDemos.tsx` is the end-to-end proof that
 * `<Prose asChild>` renders in a Server Component. Same reasoning as above.
 */
const proseSource = readFileSync(join(__dirname, 'ProseDemos.tsx'), 'utf8');

describe('ProseDemos.tsx stays a server module (the BQ8-2 proof for Prose)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(proseSource).not.toMatch(directive);
  });

  it('imports the prose subpath and renders it with asChild', () => {
    expect(proseSource).toMatch(/from '@panux-ui\/react\/prose'/);
    expect(proseSource).toMatch(/<Prose asChild>/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(proseSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(proseSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(proseSource).not.toMatch(/\sref=\{/);
  });
});

/**
 * G5 pin for Button: `ButtonServerDemos.tsx` is the end-to-end proof that a
 * `Button` with no `onAction` and no `state` (including `asChild`) renders in a
 * Server Component. Same reasoning as above.
 */
const buttonSource = readFileSync(join(__dirname, 'ButtonServerDemos.tsx'), 'utf8');

describe('ButtonServerDemos.tsx stays a server module (the G5 proof for Button)', () => {
  it('has no "use client" (or "use server") directive', () => {
    expect(buttonSource).not.toMatch(directive);
  });

  it('imports the button subpath and renders it with asChild', () => {
    expect(buttonSource).toMatch(/from '@panux-ui\/react\/button'/);
    expect(buttonSource).toMatch(/<Button asChild/);
  });

  it('does not use hooks, handlers or refs, which a server module cannot', () => {
    expect(buttonSource).not.toMatch(/\buse(State|Effect|Ref|Context|LayoutEffect|Reducer)\b/);
    expect(buttonSource).not.toMatch(/\bon[A-Z][A-Za-z]*=\{/);
    expect(buttonSource).not.toMatch(/\sref=\{/);
  });

  it('never sets onAction or state, which would switch Button to its client form', () => {
    expect(buttonSource).not.toMatch(/\b(onAction|state)=/);
  });
});
