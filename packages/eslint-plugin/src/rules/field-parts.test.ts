import { fieldParts } from './field-parts';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const F = "import { Field, Fieldset, Input, Textarea } from '@panux-ui/react';\n";

createRuleTester().run('field-parts', asEslintRule(fieldParts), {
  valid: [
    // Correct usage.
    {
      name: 'a Field with one control',
      code: F + `const a = <Field.Root><Field.Label>A</Field.Label><Input /></Field.Root>;`,
    },
    {
      name: 'a Fieldset of Fields',
      code:
        F +
        `const a = <Fieldset.Root><Fieldset.Legend>L</Fieldset.Legend>
          <Field.Root><Field.Label>A</Field.Label><Input /></Field.Root>
          <Field.Root><Field.Label>B</Field.Label><Textarea /></Field.Root>
        </Fieldset.Root>;`,
    },
    // multipleControls silences.
    {
      name: 'alternatives in a ternary are not two controls',
      code: F + `const a = <Field.Root>{multi ? <Textarea /> : <Input />}</Field.Root>;`,
    },
    {
      name: 'a control behind && is not certain',
      code: F + `const a = <Field.Root><Input />{extra && <Input />}</Field.Root>;`,
    },
    {
      name: 'a map callback is not counted as a second control',
      code: F + `const a = <Field.Root><Input />{xs.map((x) => <Input key={x} />)}</Field.Root>;`,
    },
    {
      name: 'a control under an unknown component is not certain',
      code: F + `const a = <Field.Root><Input /><Wrapper><Input /></Wrapper></Field.Root>;`,
    },
    {
      name: 'a control inside a nested Field.Root belongs to it',
      code: F + `const a = <Field.Root><Input /><Field.Root><Input /></Field.Root></Field.Root>;`,
    },
    {
      name: 'a control inside a Field.Error is not certain',
      code: F + `const a = <Field.Root><Input /><Field.Error><Input /></Field.Error></Field.Root>;`,
    },
    {
      name: 'controls outside a Root are not judged',
      code: F + `const a = <div><Input /><Input /></div>;`,
    },
    // asChildTagMismatch silences.
    {
      name: 'asChild with the matching tags',
      code:
        F +
        `const a = <Fieldset.Root asChild><fieldset><Fieldset.Legend asChild><legend>L</legend></Fieldset.Legend></fieldset></Fieldset.Root>;
        const b = <Field.Label asChild><label>A</label></Field.Label>;`,
    },
    {
      name: 'asChild onto an element the part supports by design (a span label, a div group, a heading legend)',
      code:
        F +
        `const a = <Field.Label asChild><span>A</span></Field.Label>;
        const b = <Fieldset.Root asChild><div role="group" /></Fieldset.Root>;
        const c = <Fieldset.Legend asChild><h3>L</h3></Fieldset.Legend>;`,
    },
    {
      name: 'asChild with a component child',
      code: F + `const a = <Field.Label asChild><MyLabel>A</MyLabel></Field.Label>;`,
    },
    {
      name: 'asChild with a custom element, member and namespaced child',
      code:
        F +
        `const a = <Field.Label asChild><my-label /></Field.Label>;
        const b = <Field.Label asChild><Ui.Label /></Field.Label>;
        const c = <Fieldset.Legend asChild><svg:g /></Fieldset.Legend>;`,
    },
    {
      name: 'asChild off, unknown or overridden by a later spread',
      code:
        F +
        `const a = <Fieldset.Legend asChild={false}><input /></Fieldset.Legend>;
        const b = <Fieldset.Legend asChild={x}><input /></Fieldset.Legend>;
        const c = <Fieldset.Legend asChild {...p}><input /></Fieldset.Legend>;`,
    },
    {
      name: 'asChild with several children, a text child or no child',
      code:
        F +
        `const a = <Fieldset.Legend asChild><input /><p /></Fieldset.Legend>;
        const b = <Fieldset.Legend asChild>text</Fieldset.Legend>;
        const c = <Fieldset.Legend asChild />;`,
    },
    {
      name: 'asChild on a div-rendering part takes any tag',
      code:
        F +
        `const a = <Field.Root asChild><section /></Field.Root>;
        const b = <Field.Description asChild><p>d</p></Field.Description>;
        const c = <Field.Error asChild><span>e</span></Field.Error>;
        const d = <Fieldset.Description asChild><p>d</p></Fieldset.Description>;
        const e = <Fieldset.Error asChild><p>e</p></Fieldset.Error>;`,
    },
    // legendOutsideFieldset silences.
    {
      name: 'a Legend in a Fieldset.Root, also through Fragments, conditionals and arrays',
      code:
        F +
        `const a = <Fieldset.Root><><Fieldset.Legend>L</Fieldset.Legend></>{x && <Fieldset.Legend>M</Fieldset.Legend>}</Fieldset.Root>;
        const b = <fieldset><Fieldset.Legend>L</Fieldset.Legend></fieldset>;`,
    },
    {
      name: 'a Legend whose parent is an unknown component',
      code: F + `const a = <MyFieldset><Fieldset.Legend>L</Fieldset.Legend></MyFieldset>;`,
    },
    {
      name: 'a Legend with no enclosing element (helper, variable, prop value)',
      code:
        F +
        `const A = () => <Fieldset.Legend>L</Fieldset.Legend>;
        const b = <Fieldset.Legend>L</Fieldset.Legend>;
        const c = <Foo legend={<Fieldset.Legend>L</Fieldset.Legend>} />;`,
    },
    {
      name: 'a Legend in a part whose asChild is not provably off',
      code:
        F +
        `const a = <Fieldset.Description asChild><Fieldset.Legend>L</Fieldset.Legend></Fieldset.Description>;
        const b = <Field.Root {...p}><Fieldset.Legend>L</Fieldset.Legend></Field.Root>;`,
    },
    {
      name: 'a Legend in the fieldset child of an asChild Fieldset.Root',
      code:
        F +
        `const a = <Fieldset.Root asChild><fieldset><Fieldset.Legend>L</Fieldset.Legend></fieldset></Fieldset.Root>;`,
    },
    {
      name: 'a heading Legend (asChild) in the div child of an asChild Fieldset.Root (the docs demo)',
      code:
        F +
        `const a = <Fieldset.Root asChild><div role="group"><Fieldset.Legend asChild><h3>L</h3></Fieldset.Legend></div></Fieldset.Root>;`,
    },
    {
      name: 'a heading Legend (asChild) in a div even without an asChild Root: it renders no <legend>',
      code: F + `const a = <div><Fieldset.Legend asChild><h3>L</h3></Fieldset.Legend></div>;`,
    },
    {
      name: 'a Legend whose asChild may be set by a spread or an expression is not judged',
      code:
        F +
        `const a = <div><Fieldset.Legend {...p}>L</Fieldset.Legend></div>;
        const b = <div><Fieldset.Legend asChild={x}><h3>L</h3></Fieldset.Legend></div>;`,
    },
    {
      name: 'a Legend in a control is not judged',
      code: F + `const a = <Input><Fieldset.Legend>L</Fieldset.Legend></Input>;`,
    },
    // labelHtmlFor silences.
    {
      name: 'a Label with no htmlFor, and an htmlFor on a plain label',
      code:
        F +
        `const a = <Field.Label>A</Field.Label>;
        const b = <label htmlFor="x">A</label>;
        const c = <Field.Description htmlFor="x" />;`,
    },
    {
      name: 'an htmlFor on a child of a Label that is not asChild',
      code: F + `const a = <Field.Label><label htmlFor="x">A</label></Field.Label>;`,
    },
    // Not Panux.
    {
      name: 'a Field from another package is ignored',
      code: `import { Field, Fieldset, Input } from 'other';
        const a = <Field.Root><Input /><Input /></Field.Root>;
        const b = <Field.Label htmlFor="x" />;
        const c = <div><Fieldset.Legend /></div>;
        const d = <Fieldset.Root asChild><div /></Fieldset.Root>;`,
    },
    {
      name: 'a local Field is ignored',
      code: `const Field = { Label: (p: object) => <i {...p} /> };
        const a = <Field.Label htmlFor="x" />;`,
    },
    {
      name: 'a type-only import is not a binding',
      code: `import type { Field } from '@panux-ui/react';
        const a = <Field.Label htmlFor="x" />;`,
    },
    {
      name: 'a Label outside a Root is not linted (never provable from one file)',
      code: F + `const a = <div><Field.Label>A</Field.Label><Field.Error>e</Field.Error></div>;`,
    },
  ],
  invalid: [
    // multipleControls
    {
      name: 'two inputs',
      code:
        F + `const a = <Field.Root><Field.Label>A</Field.Label><Input /><Input /></Field.Root>;`,
      errors: [{ messageId: 'multipleControls', data: { name: 'Input' } }],
    },
    {
      name: 'an Input and a Textarea',
      code: F + `const a = <Field.Root><Input /><Textarea /></Field.Root>;`,
      errors: [{ messageId: 'multipleControls', data: { name: 'Textarea' } }],
    },
    {
      name: 'three controls report the second and the third',
      code: F + `const a = <Field.Root><Input /><Input /><Input /></Field.Root>;`,
      errors: [{ messageId: 'multipleControls' }, { messageId: 'multipleControls' }],
    },
    {
      name: 'controls in plain elements and a Fragment',
      code:
        F +
        `const a = <Field.Root><div><Input /></div><><span><Textarea /></span></></Field.Root>;`,
      errors: [{ messageId: 'multipleControls' }],
    },
    {
      name: 'a control in a Fieldset.Root inside the Root',
      code:
        F + `const a = <Field.Root><Input /><Fieldset.Root><Input /></Fieldset.Root></Field.Root>;`,
      errors: [{ messageId: 'multipleControls' }],
    },
    {
      name: 'an outer Root with two controls and a nested Root with one',
      code:
        F +
        `const a = <Field.Root><Input /><Field.Root><Input /></Field.Root><Input /></Field.Root>;`,
      errors: [{ messageId: 'multipleControls', line: 2 }],
    },
    {
      name: 'a Root with two controls and an unknown component elsewhere',
      code: F + `const a = <Field.Root><Input /><Wrapper /><Input /></Field.Root>;`,
      errors: [{ messageId: 'multipleControls' }],
    },
    {
      name: 'the flat exports, aliased',
      code: `import { FieldRoot as R, Input as I } from '@panux-ui/react';
        const a = <R><I /><I /></R>;`,
      errors: [{ messageId: 'multipleControls', data: { name: 'I' } }],
    },
    // asChildTagMismatch
    {
      name: 'a Legend rendered onto an input',
      code: F + `const a = <Fieldset.Legend asChild><input /></Fieldset.Legend>;`,
      errors: [
        {
          messageId: 'asChildTagMismatch',
          data: { name: 'Fieldset.Legend', expected: 'legend', actual: 'input' },
        },
      ],
    },
    {
      name: 'a Label rendered onto an img, with asChild={true}',
      code: F + `const a = <Field.Label asChild={true}><img alt="" /></Field.Label>;`,
      errors: [
        {
          messageId: 'asChildTagMismatch',
          data: { name: 'Field.Label', expected: 'label', actual: 'img' },
        },
      ],
    },
    {
      name: 'a Fieldset.Root rendered onto an hr',
      code: F + `const a = <Fieldset.Root asChild><hr /></Fieldset.Root>;`,
      errors: [
        {
          messageId: 'asChildTagMismatch',
          data: { name: 'Fieldset.Root', expected: 'fieldset', actual: 'hr' },
        },
      ],
    },
    {
      name: 'a flat export rendered onto a br',
      code: `import { FieldsetRoot } from '@panux-ui/react';
        const a = <FieldsetRoot asChild><br /></FieldsetRoot>;`,
      errors: [
        {
          messageId: 'asChildTagMismatch',
          data: { name: 'FieldsetRoot', expected: 'fieldset', actual: 'br' },
        },
      ],
    },
    {
      name: 'a void child with whitespace and a comment around it',
      code:
        F +
        `const a = <Fieldset.Legend asChild>
          {/* c */}
          <input />
        </Fieldset.Legend>;`,
      errors: [{ messageId: 'asChildTagMismatch' }],
    },
    // legendOutsideFieldset
    {
      name: 'a Legend in a div',
      code: F + `const a = <div><Fieldset.Legend>L</Fieldset.Legend></div>;`,
      errors: [
        { messageId: 'legendOutsideFieldset', data: { name: 'Fieldset.Legend', parent: '<div>' } },
      ],
    },
    {
      name: 'a Legend in the div child of an asChild Fieldset.Root renders a <legend> inside a <div>',
      code:
        F +
        `const a = <Fieldset.Root asChild><div role="group"><Fieldset.Legend>L</Fieldset.Legend></div></Fieldset.Root>;`,
      errors: [
        { messageId: 'legendOutsideFieldset', data: { name: 'Fieldset.Legend', parent: '<div>' } },
      ],
    },
    {
      name: 'a Legend with asChild={false} in the div child of an asChild Fieldset.Root',
      code:
        F +
        `const a = <Fieldset.Root asChild><section><Fieldset.Legend asChild={false}>L</Fieldset.Legend></section></Fieldset.Root>;`,
      errors: [
        {
          messageId: 'legendOutsideFieldset',
          data: { name: 'Fieldset.Legend', parent: '<section>' },
        },
      ],
    },
    {
      name: 'a Legend wrapped in a div inside a Root',
      code:
        F +
        `const a = <Fieldset.Root><div><Fieldset.Legend>L</Fieldset.Legend></div></Fieldset.Root>;`,
      errors: [{ messageId: 'legendOutsideFieldset' }],
    },
    {
      name: 'a Legend in Fragments and a conditional under a div',
      code: F + `const a = <div><>{x && <Fieldset.Legend>L</Fieldset.Legend>}</></div>;`,
      errors: [{ messageId: 'legendOutsideFieldset' }],
    },
    {
      name: 'a Legend directly in a Fieldset.Description',
      code:
        F +
        `const a = <Fieldset.Description><Fieldset.Legend>L</Fieldset.Legend></Fieldset.Description>;`,
      errors: [
        {
          messageId: 'legendOutsideFieldset',
          data: { name: 'Fieldset.Legend', parent: '<div> (Fieldset.Description)' },
        },
      ],
    },
    {
      name: 'a Legend directly in a Field.Root',
      code: F + `const a = <Field.Root><Fieldset.Legend>L</Fieldset.Legend></Field.Root>;`,
      errors: [
        {
          messageId: 'legendOutsideFieldset',
          data: { name: 'Fieldset.Legend', parent: '<div> (Field.Root)' },
        },
      ],
    },
    {
      name: 'a Legend in a div even when it is returned from a helper',
      code: F + `function C() { return <div><Fieldset.Legend>L</Fieldset.Legend></div>; }`,
      errors: [{ messageId: 'legendOutsideFieldset' }],
    },
    {
      name: 'a Legend directly in a Field.Root with asChild provably off',
      code:
        F +
        `const a = <Field.Root asChild={false}><Fieldset.Legend>L</Fieldset.Legend></Field.Root>;`,
      errors: [{ messageId: 'legendOutsideFieldset' }],
    },
    {
      name: 'an aliased Legend',
      code: `import { Fieldset as S } from '@panux-ui/react/fieldset';
        const a = <p><S.Legend>L</S.Legend></p>;`,
      errors: [{ messageId: 'legendOutsideFieldset', data: { name: 'S.Legend', parent: '<p>' } }],
    },
    {
      name: 'a namespace import',
      code: `import * as P from '@panux-ui/react';
        const a = <div><P.Fieldset.Legend>L</P.Fieldset.Legend></div>;
        const b = <div><P.FieldsetLegend>L</P.FieldsetLegend></div>;`,
      errors: [{ messageId: 'legendOutsideFieldset' }, { messageId: 'legendOutsideFieldset' }],
    },
    // labelHtmlFor
    {
      name: 'htmlFor on a Label',
      code: F + `const a = <Field.Label htmlFor="email">Email</Field.Label>;`,
      errors: [{ messageId: 'labelHtmlFor' }],
    },
    {
      name: 'htmlFor with an expression and a later spread (the Field replaces it either way)',
      code: F + `const a = <Field.Label htmlFor={id} {...p}>Email</Field.Label>;`,
      errors: [{ messageId: 'labelHtmlFor' }],
    },
    {
      name: 'htmlFor on the child of an asChild Label',
      code: F + `const a = <Field.Label asChild><label htmlFor="x">Email</label></Field.Label>;`,
      errors: [{ messageId: 'labelHtmlFor' }],
    },
    {
      name: 'htmlFor on a flat FieldLabel through a subpath',
      code: `import { FieldLabel } from '@panux-ui/react/field';
        const a = <FieldLabel htmlFor="x">A</FieldLabel>;`,
      errors: [{ messageId: 'labelHtmlFor' }],
    },
  ],
});
