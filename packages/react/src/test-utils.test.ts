import { describe, expect, it } from 'vitest';
import { coreElementsRendered } from './test-utils';

/**
 * `coreElementsRendered` is the scan behind two completeness guards (the asChild
 * contract matrix and the Forms parity harness). A scan that silently misses a
 * way of rendering a core primitive turns both guards into no-ops for that file,
 * so every import and tag shape is pinned here.
 */
describe('coreElementsRendered', () => {
  const names = (text: string) => coreElementsRendered(text).map((element) => element.name);

  it('finds a named import rendered as a self-closing and as an opening tag', () => {
    expect(
      names(
        `import { FieldControl, FieldLabel } from '@panux-ui/core/field';\nexport const X = () => <><FieldControl /><FieldLabel>L</FieldLabel></>;`,
      ),
    ).toEqual(['FieldControl', 'FieldLabel']);
  });

  it('resolves an `as` alias to the exported name', () => {
    expect(
      names(
        `import { FieldControl as Control } from '@panux-ui/core/field';\nexport const X = () => <Control />;`,
      ),
    ).toEqual(['FieldControl']);
  });

  it('finds a namespace import used as a member tag (`<Field.FieldControl>`), so it cannot hide a primitive from the guards', () => {
    expect(
      names(
        `import * as Field from '@panux-ui/core/field';\nexport const X = (p) => <Field.FieldControl {...p} />;`,
      ),
    ).toEqual(['FieldControl']);
    expect(
      coreElementsRendered(
        `import * as Field from '@panux-ui/core/field';\nexport const X = (p) => <Field.FieldRoot asChild>x</Field.FieldRoot>;`,
      ),
    ).toEqual([{ name: 'FieldRoot', canReceiveAsChild: true }]);
  });

  it('ignores a namespace member of a module that is not core, an import never rendered, a default import and a local module', () => {
    expect(
      names(
        [
          `import * as Other from 'some-lib';`,
          `import { FieldControl } from '@panux-ui/core/field';`,
          `import Default from '@panux-ui/core/field';`,
          `import { Local } from './local';`,
          `export const X = () => <><Other.Control /><Default /><Local /></>;`,
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('records whether an asChild or spread attribute can reach the element', () => {
    const text = [
      `import { A, B, C, D } from '@panux-ui/core/x';`,
      `export const X = (p) => <><A asChild /><B {...p} /><C className="x" /><D /></>;`,
    ].join('\n');
    expect(coreElementsRendered(text)).toEqual([
      { name: 'A', canReceiveAsChild: true },
      { name: 'B', canReceiveAsChild: true },
      { name: 'C', canReceiveAsChild: false },
      { name: 'D', canReceiveAsChild: false },
    ]);
  });

  it('is empty for a file that mentions no core subpath', () => {
    expect(names(`export const X = () => <div />;`)).toEqual([]);
  });
});
