import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REACT_VERSION, RELEASE_STAGE } from '../../lib/version';
import { VersionBadge } from './VersionBadge';

const packageVersion = (
  JSON.parse(readFileSync(resolve(__dirname, '../../../../packages/react/package.json'), 'utf8')) as {
    version: string;
  }
).version;

describe('VersionBadge', () => {
  it('shows the version read from packages/react/package.json (not a typed string)', () => {
    expect(REACT_VERSION).toBe(packageVersion);
    const { container } = render(<VersionBadge />);
    expect(container.querySelector('[data-docs-version]')).toHaveTextContent(`@panux-ui/react`);
    expect(screen.getByText(`v${packageVersion}`)).toBeInTheDocument();
  });

  it('carries the alpha release label', () => {
    render(<VersionBadge />);
    expect(RELEASE_STAGE).toBe('alpha');
    expect(screen.getByText('alpha')).toBeInTheDocument();
  });

  it('merges an extra className and has zero axe violations', async () => {
    const { container } = render(<VersionBadge className="extra" />);
    expect(container.querySelector('p')?.className).toContain('extra');
    expect(await axe(container)).toHaveNoViolations();
  });
});
