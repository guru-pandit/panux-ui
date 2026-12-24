import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  ALERT_CLOSE_BUTTON,
  BUTTON_COMPONENTS,
  BUTTON_COMPONENT_NAMES,
  BUTTON_NAME_ATTRIBUTES,
  FORM_SUBMIT,
  ICON,
  SEGMENTED_CONTROL_ITEM,
  iconButtonImportTable,
  iconImportTable,
  type ButtonComponentName,
} from './components';

/**
 * The second drift test: the data `panux/icon-button-label` depends on, checked
 * against the real component sources. (`compounds.drift.test.ts` does the same
 * for the Blockquote table.) A component renamed or moved, a subpath removed
 * from the package, or the name prop renamed in the types fails here instead of
 * leaving the rule silently checking a prop that no longer exists.
 */
const reactRoot = fileURLToPath(new URL('../../../react/', import.meta.url));
const barrel = readFileSync(`${reactRoot}src/index.ts`, 'utf8');
const reactPkg = JSON.parse(readFileSync(`${reactRoot}package.json`, 'utf8')) as {
  exports: Record<string, unknown>;
};

function sourceOf(name: ButtonComponentName): { text: string; file: ts.SourceFile } {
  const text = readFileSync(`${reactRoot}src/${name}/${name}.tsx`, 'utf8');
  return { text, file: ts.createSourceFile(`${name}.tsx`, text, ts.ScriptTarget.Latest, true) };
}

/** The type node of `export type <Name>Props = ...`, flattened across `&` and parentheses. */
function propsParts(file: ts.SourceFile, name: string): ts.TypeNode[] {
  const alias = file.statements.find(
    (s): s is ts.TypeAliasDeclaration =>
      ts.isTypeAliasDeclaration(s) &&
      s.name.text === `${name}Props` &&
      (ts.getCombinedModifierFlags(s) & ts.ModifierFlags.Export) !== 0,
  );
  expect(alias, `export type ${name}Props not found`).toBeDefined();
  const parts: ts.TypeNode[] = [];
  const visit = (node: ts.TypeNode): void => {
    if (ts.isIntersectionTypeNode(node)) node.types.forEach(visit);
    else if (ts.isParenthesizedTypeNode(node)) visit(node.type);
    else parts.push(node);
  };
  if (alias) visit(alias.type);
  return parts;
}

function memberName(member: ts.TypeElement): string | undefined {
  const name = member.name;
  if (name && (ts.isIdentifier(name) || ts.isStringLiteral(name))) return name.text;
  return undefined;
}

/** Names of the properties the type literals of the alias declare, split by optionality. */
function declaredProps(parts: ts.TypeNode[]): { required: string[]; optional: string[] } {
  const required: string[] = [];
  const optional: string[] = [];
  for (const part of parts) {
    if (!ts.isTypeLiteralNode(part)) continue;
    for (const member of part.members) {
      const name = memberName(member);
      if (name === undefined || !ts.isPropertySignature(member)) continue;
      (member.questionToken ? optional : required).push(name);
    }
  }
  return { required, optional };
}

/** The keys of every `Omit<X, 'a' | 'b'>` in the alias, and the `X` each one wraps. */
function omits(parts: ts.TypeNode[]): { from: string; keys: string[] }[] {
  const found: { from: string; keys: string[] }[] = [];
  for (const part of parts) {
    if (!ts.isTypeReferenceNode(part) || part.typeName.getText() !== 'Omit') continue;
    const [target, keys] = part.typeArguments ?? [];
    if (!target || !keys) continue;
    const literals = ts.isUnionTypeNode(keys) ? keys.types : [keys];
    found.push({
      from: target.getText(),
      keys: literals.flatMap((k) =>
        ts.isLiteralTypeNode(k) && ts.isStringLiteral(k.literal) ? [k.literal.text] : [],
      ),
    });
  }
  return found;
}

describe('button components table against packages/react', () => {
  it.each(BUTTON_COMPONENT_NAMES)('exports %s from the barrel and from its own source', (name) => {
    expect(barrel.split(/\W+/)).toContain(name);
    expect(sourceOf(name).text).toContain(`export const ${name} = forwardRef`);
  });

  it.each(BUTTON_COMPONENT_NAMES)(
    'has the ./%s subpath the table lists in the package exports',
    (name) => {
      expect(Object.keys(reactPkg.exports)).toContain(`./${BUTTON_COMPONENTS[name].subpath}`);
    },
  );

  it('maps each subpath to the kebab-case of its component name', () => {
    for (const name of BUTTON_COMPONENT_NAMES) {
      expect(BUTTON_COMPONENTS[name].subpath).toBe(
        name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase(),
      );
    }
  });

  it('requires the name prop of IconButton in its types, as a string', () => {
    const { labelProp } = BUTTON_COMPONENTS.IconButton;
    const { file } = sourceOf('IconButton');
    const parts = propsParts(file, 'IconButton');
    const { required, optional } = declaredProps(parts);
    expect(required).toContain(labelProp);
    expect(optional).not.toContain(labelProp);
    const literal = parts.find(ts.isTypeLiteralNode);
    const member = literal?.members.find((m) => memberName(m) === labelProp);
    expect(member && ts.isPropertySignature(member) ? member.type?.getText() : undefined).toBe(
      'string',
    );
  });

  it('inherits the required name prop in CloseButton: not omitted, not redeclared optional', () => {
    const { labelProp } = BUTTON_COMPONENTS.CloseButton;
    const parts = propsParts(sourceOf('CloseButton').file, 'CloseButton');
    const wrapped = omits(parts);
    expect(wrapped.map((o) => o.from)).toEqual(['IconButtonProps']);
    expect(wrapped[0]?.keys).not.toContain(labelProp);
    const { optional } = declaredProps(parts);
    expect(optional).not.toContain(labelProp);
  });

  it('keeps the name prop of IconButton and CloseButton identical', () => {
    expect(BUTTON_COMPONENTS.CloseButton.labelProp).toBe(BUTTON_COMPONENTS.IconButton.labelProp);
  });

  it('has IconButton drop aria-label from Button, so the rule asks it for the label instead, and redeclare the three status-label props it does not draw', () => {
    const parts = propsParts(sourceOf('IconButton').file, 'IconButton');
    const statusLabels = ['pendingLabel', 'successLabel', 'errorLabel'];
    expect(omits(parts)).toEqual([
      { from: 'ButtonProps', keys: ['aria-label', ...statusLabels] },
    ]);
    // Every key Omit-ed besides aria-label is redeclared as an optional prop, so
    // dropping it from Button's type never removes the prop from IconButton.
    expect(declaredProps(parts).optional).toEqual(expect.arrayContaining(statusLabels));
  });

  it('does not let CloseButton omit the redeclared status labels it inherits from IconButton', () => {
    const wrapped = omits(propsParts(sourceOf('CloseButton').file, 'CloseButton'));
    for (const key of ['pendingLabel', 'successLabel', 'errorLabel']) {
      expect(wrapped[0]?.keys).not.toContain(key);
    }
  });

  it('keeps aria-label and aria-labelledby on Button: inherited from the native button props', () => {
    const parts = propsParts(sourceOf('Button').file, 'Button');
    const wrapped = omits(parts);
    expect(wrapped.map((o) => o.from)).toEqual(["ComponentPropsWithoutRef<'button'>"]);
    for (const attribute of BUTTON_NAME_ATTRIBUTES) {
      expect(wrapped[0]?.keys).not.toContain(attribute);
    }
    expect(declaredProps(parts).required).not.toContain('label');
  });

  it('has Button declare asChild, the prop under which the rule stays silent', () => {
    const { optional } = declaredProps(propsParts(sourceOf('Button').file, 'Button'));
    expect(optional).toContain('asChild');
  });
});

describe('Form.Submit entry against packages/react', () => {
  const formSource = readFileSync(`${reactRoot}src/Form/Form.tsx`, 'utf8');
  const formFile = ts.createSourceFile('Form.tsx', formSource, ts.ScriptTarget.Latest, true);

  it('exports the flat FormSubmit and the Form.Submit part from the barrel and its own source', () => {
    expect(barrel.split(/\W+/)).toContain(FORM_SUBMIT.flatExport);
    expect(formSource).toContain(`export const ${FORM_SUBMIT.flatExport} = forwardRef`);
    expect(formSource).toMatch(
      new RegExp(`export const ${FORM_SUBMIT.compound} = \\{[^}]*${FORM_SUBMIT.part}: ${FORM_SUBMIT.flatExport}`),
    );
  });

  it('has the ./form subpath in the package exports', () => {
    expect(Object.keys(reactPkg.exports)).toContain(`./${FORM_SUBMIT.subpath}`);
  });

  it('builds FormSubmitProps from ButtonProps without omitting the name attributes, children or asChild', () => {
    const parts = propsParts(formFile, 'FormSubmit');
    const wrapped = omits(parts);
    expect(wrapped.map((o) => o.from)).toEqual(['ButtonProps']);
    for (const kept of [...BUTTON_NAME_ATTRIBUTES, 'title', 'children', 'asChild']) {
      expect(wrapped[0]?.keys).not.toContain(kept);
    }
    // The lifecycle labels are the reason a text-less submit has no name: they stay omitted.
    expect(wrapped[0]?.keys).toEqual(
      expect.arrayContaining(['pendingLabel', 'successLabel', 'errorLabel']),
    );
  });

  it('resolves Form.Submit, the flat FormSubmit and the plain buttons, and nothing else', () => {
    expect(iconButtonImportTable.resolve(['Form', 'Submit'])).toBe('Form.Submit');
    expect(iconButtonImportTable.resolve(['FormSubmit'])).toBe('Form.Submit');
    expect(iconButtonImportTable.resolve(['Button'])).toBe('Button');
    expect(iconButtonImportTable.resolve(['Form'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['Form', 'Root'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['Form', 'Submit', 'Extra'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['FormSubmit', 'Extra'])).toBeUndefined();
  });
});

describe('SEGMENTED_CONTROL_ITEM against the real package', () => {
  const source = readFileSync(`${reactRoot}src/SegmentedControl/SegmentedControl.tsx`, 'utf8');

  it('exports the flat SegmentedControlItem and the SegmentedControl.Item part from the barrel and its own source', () => {
    expect(barrel.split(/\W+/)).toContain(SEGMENTED_CONTROL_ITEM.flatExport);
    expect(source).toContain(`export const ${SEGMENTED_CONTROL_ITEM.flatExport} = forwardRef`);
    expect(source).toMatch(
      new RegExp(
        `export const ${SEGMENTED_CONTROL_ITEM.compound} = \\{[^}]*${SEGMENTED_CONTROL_ITEM.part}: ${SEGMENTED_CONTROL_ITEM.flatExport}`,
      ),
    );
  });

  it('has the ./segmented-control subpath in the package exports', () => {
    expect(Object.keys(reactPkg.exports)).toContain(`./${SEGMENTED_CONTROL_ITEM.subpath}`);
  });

  it('resolves SegmentedControl.Item and the flat SegmentedControlItem, and nothing else of the compound', () => {
    expect(iconButtonImportTable.resolve(['SegmentedControl', 'Item'])).toBe('SegmentedControl.Item');
    expect(iconButtonImportTable.resolve(['SegmentedControlItem'])).toBe('SegmentedControl.Item');
    expect(iconButtonImportTable.resolve(['SegmentedControl'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['SegmentedControl', 'Root'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['SegmentedControlRoot'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['SegmentedControl', 'Item', 'X'])).toBeUndefined();
  });
});

describe('Icon table against packages/react', () => {
  it('exports Icon from the barrel and from its own source, with the ./icon subpath', () => {
    expect(barrel.split(/\W+/)).toContain(ICON.id);
    expect(readFileSync(`${reactRoot}src/Icon/Icon.tsx`, 'utf8')).toContain(
      `export const ${ICON.id} = forwardRef`,
    );
    expect(Object.keys(reactPkg.exports)).toContain(`./${ICON.subpath}`);
  });

  it('resolves Icon and nothing else (not IconButton, not a member path)', () => {
    expect(iconImportTable.resolve(['Icon'])).toBe('Icon');
    expect(iconImportTable.resolve(['IconButton'])).toBeUndefined();
    expect(iconImportTable.resolve(['Icon', 'Root'])).toBeUndefined();
    expect(iconImportTable.resolve(['Other'])).toBeUndefined();
  });
});

describe('ALERT_CLOSE_BUTTON against the real package', () => {
  const alertSource = readFileSync(`${reactRoot}src/Alert/Alert.tsx`, 'utf8');
  const alertFile = ts.createSourceFile('Alert.tsx', alertSource, ts.ScriptTarget.Latest, true);

  it('exports the flat AlertCloseButton and the Alert.CloseButton part from the barrel and its own source', () => {
    expect(barrel.split(/\W+/)).toContain(ALERT_CLOSE_BUTTON.flatExport);
    expect(alertSource).toContain(`export const ${ALERT_CLOSE_BUTTON.flatExport} = forwardRef`);
    expect(alertSource).toMatch(
      new RegExp(
        `export const ${ALERT_CLOSE_BUTTON.compound} = \\{[^}]*${ALERT_CLOSE_BUTTON.part}: ${ALERT_CLOSE_BUTTON.flatExport}`,
      ),
    );
  });

  it('has the ./alert subpath in the package exports', () => {
    expect(Object.keys(reactPkg.exports)).toContain(`./${ALERT_CLOSE_BUTTON.subpath}`);
  });

  it('requires the name prop in its types, as a string, and omits aria-label from the native props', () => {
    const parts = propsParts(alertFile, 'AlertCloseButton');
    const { required, optional } = declaredProps(parts);
    expect(required).toContain(ALERT_CLOSE_BUTTON.labelProp);
    expect(optional).not.toContain(ALERT_CLOSE_BUTTON.labelProp);
    const literal = parts.find(ts.isTypeLiteralNode);
    const member = literal?.members.find((m) => memberName(m) === ALERT_CLOSE_BUTTON.labelProp);
    expect(member && ts.isPropertySignature(member) ? member.type?.getText() : undefined).toBe(
      'string',
    );
    const wrapped = omits(parts);
    expect(wrapped.map((o) => o.from)).toEqual(["ComponentPropsWithoutRef<'button'>"]);
    expect(wrapped[0]?.keys).toContain('aria-label');
  });

  it('resolves Alert.CloseButton, the flat AlertCloseButton and nothing else of the compound', () => {
    expect(iconButtonImportTable.resolve(['Alert', 'CloseButton'])).toBe('Alert.CloseButton');
    expect(iconButtonImportTable.resolve(['AlertCloseButton'])).toBe('Alert.CloseButton');
    expect(iconButtonImportTable.resolve(['Alert'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['Alert', 'Root'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['Alert', 'Title'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['AlertRoot'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['Alert', 'CloseButton', 'X'])).toBeUndefined();
    expect(iconButtonImportTable.resolve(['AlertCloseButton', 'X'])).toBeUndefined();
  });
});
