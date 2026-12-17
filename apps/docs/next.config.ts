import { createMDX } from 'fumadocs-mdx/next';
import type { NextConfig } from 'next';
import { SECURITY_HEADERS } from './scripts/lib/security-headers.mjs';

const withMDX = createMDX();

// Sandpack live playground and Orama search wiring are tracked as follow-up
// work — see .claude/PROGRESS.md and docs/adr/0001-styling-engine-and-rsc-strategy.md.
// No `eslint` block here — Next 16 removed next.config's build-time eslint
// option; linting runs once for the whole monorepo via the root
// `eslint.config.js` (pnpm lint) regardless.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `next dev` would otherwise write an untracked apps/docs/AGENTS.md (ISSUE-T4).
  agentRules: false,
  // Production only: `next dev` needs eval for React's debugging features, which
  // the policy (scripts/lib/security-headers.mjs) deliberately never allows.
  async headers() {
    if (process.env.NODE_ENV !== 'production') return [];
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
};

export default withMDX(nextConfig);
