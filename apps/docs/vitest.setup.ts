import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { toHaveNoViolations } from 'jest-axe';
import { afterEach, expect } from 'vitest';

// Mirrors packages/react/vitest.setup.ts — explicit afterEach(cleanup)
// rather than relying on globals, per .claude/context/coding-standards.md.
afterEach(() => {
  cleanup();
});

expect.extend(toHaveNoViolations);
