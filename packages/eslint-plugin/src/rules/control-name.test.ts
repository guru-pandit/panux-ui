import { controlName } from './control-name';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const F = "import { Field, Input, Textarea } from '@panux-ui/react';\n";

createRuleTester().run('control-name', asEslintRule(controlName), {
  valid: [
    // Named by a label.
    {
      name: 'a Field with a text label',
      code: F + `const a = <Field.Root><Field.Label>Email</Field.Label><Input /></Field.Root>;`,
    },
    {
      name: 'a label after the control',
      code: F + `const a = <Field.Root><Textarea /><Field.Label>Notes</Field.Label></Field.Root>;`,
    },
    {
      name: 'a label whose text is an expression',
      code: F + `const a = <Field.Root><Field.Label>{label}</Field.Label><Input /></Field.Root>;`,
    },
    {
      name: 'a label that is an asChild child',
      code:
        F +
        `const a = <Field.Root><Field.Label asChild><label>Email</label></Field.Label><Input /></Field.Root>;`,
    },
    {
      name: 'a label with a spread may carry children',
      code: F + `const a = <Field.Root><Field.Label {...p} /><Input /></Field.Root>;`,
    },
    {
      name: 'a label with a children attribute',
      code: F + `const a = <Field.Root><Field.Label children="Email" /><Input /></Field.Root>;`,
    },
    {
      name: 'a label with an aria-label of its own',
      code: F + `const a = <Field.Root><Field.Label aria-label="Email" /><Input /></Field.Root>;`,
    },
    {
      name: 'a conditional label (one non-empty label is enough)',
      code:
        F +
        `const a = <Field.Root>{show && <Field.Label>Email</Field.Label>}<Input /></Field.Root>;`,
    },
    {
      name: 'one empty and one non-empty label',
      code:
        F +
        `const a = <Field.Root><Field.Label /><Field.Label>Email</Field.Label><Input /></Field.Root>;`,
    },
    {
      name: 'a label holding text next to an aria-hidden indicator',
      code:
        F +
        `const a = <Field.Root><Field.Label>Email <span aria-hidden="true">*</span></Field.Label><Input /></Field.Root>;`,
    },
    {
      name: 'a label holding a component (it may render text)',
      code: F + `const a = <Field.Root><Field.Label><Text /></Field.Label><Input /></Field.Root>;`,
    },
    {
      name: 'a label holding an element that is aria-hidden by an expression the rule cannot read',
      code:
        F +
        `const a = <Field.Root><Field.Label><span aria-hidden={hidden}>*</span></Field.Label><Input /></Field.Root>;`,
    },
    // Named by the control.
    {
      name: 'an aria-label on the control',
      code: F + `const a = <Field.Root><Input aria-label="Email" /></Field.Root>;`,
    },
    {
      name: 'an aria-labelledby on the control',
      code: F + `const a = <Field.Root><Textarea aria-labelledby="x" /></Field.Root>;`,
    },
    {
      name: 'a title on the control',
      code: F + `const a = <Field.Root><Input title="Email" /></Field.Root>;`,
    },
    {
      name: 'an aria-label the rule cannot read',
      code: F + `const a = <Field.Root><Input aria-label={label} /></Field.Root>;`,
    },
    {
      name: 'a bare aria-label attribute is unknown',
      code: F + `const a = <Field.Root><Input aria-label /></Field.Root>;`,
    },
    {
      name: 'an id (a label elsewhere may point at it)',
      code: F + `const a = <Field.Root><Input id="email" /></Field.Root>;`,
    },
    {
      name: 'a spread attribute',
      code: F + `const a = <Field.Root><Input {...props} /></Field.Root>;`,
    },
    {
      name: 'a spread attribute before an explicit asChild={false} (asChild is known, the spread may still name the control)',
      code: F + `const a = <Field.Root><Textarea {...props} asChild={false} /></Field.Root>;`,
    },
    {
      name: 'asChild on the control',
      code: F + `const a = <Field.Root><Input asChild><input /></Input></Field.Root>;`,
    },
    {
      name: 'asChild the rule cannot read',
      code: F + `const a = <Field.Root><Input asChild={x} /></Field.Root>;`,
    },
    // Content the rule cannot see.
    {
      name: 'an unknown component in the Root may render the label',
      code: F + `const a = <Field.Root><MyLabel /><Input /></Field.Root>;`,
    },
    {
      name: 'an unknown wrapper around the control',
      code: F + `const a = <Field.Root><Stack><Input /></Stack></Field.Root>;`,
    },
    {
      name: 'a {children} expression',
      code: F + `const a = <Field.Root>{children}<Input /></Field.Root>;`,
    },
    {
      name: 'a call expression child',
      code: F + `const a = <Field.Root>{renderLabel()}<Input /></Field.Root>;`,
    },
    {
      name: 'a spread child',
      code: F + `const a = <Field.Root>{...items}<Input /></Field.Root>;`,
    },
    {
      name: 'a map callback with a block body',
      code:
        F +
        `const a = <Field.Root>{xs.map((x) => { return <i key={x} />; })}<Input /></Field.Root>;`,
    },
    {
      name: 'a custom element is unknown',
      code: F + `const a = <Field.Root><my-label /><Input /></Field.Root>;`,
    },
    {
      name: 'a member-expression component is unknown',
      code: F + `const a = <Field.Root><Ui.Label /><Input /></Field.Root>;`,
    },
    // Control not provably inside a Root.
    {
      name: 'a standalone Input is never provably unnamed',
      code: F + `const a = <Input placeholder="Email" />;`,
    },
    {
      name: 'an Input in a div with no Root',
      code: F + `const a = <div><Input /></div>;`,
    },
    {
      name: 'an Input passed as a prop value of a component under the Root',
      code: F + `const a = <Field.Root><Wrapper control={<Input />} /></Field.Root>;`,
    },
    {
      name: 'an Input held in a variable',
      code: F + `const control = <Input />; const a = <Field.Root>{control}</Field.Root>;`,
    },
    {
      name: 'an Input returned from a helper',
      code: F + `function C() { return <Input />; } const a = <Field.Root><C /></Field.Root>;`,
    },
    {
      name: 'an Input in a render prop of an unknown component',
      code: F + `const a = <Field.Root><Render>{() => <Input />}</Render></Field.Root>;`,
    },
    // A wrapping native <label> names the control (implicit association), with no Field.Label.
    {
      name: 'an Input wrapped by a native label',
      code: F + `const a = <Field.Root><label>Email <Input /></label></Field.Root>;`,
    },
    {
      name: 'a Textarea wrapped by a native label several elements deep',
      code:
        F +
        `const a = <Field.Root><label><span>Notes</span><div><Textarea /></div></label></Field.Root>;`,
    },
    {
      name: 'an Input wrapped by a native label inside a Fragment and a conditional',
      code: F + `const a = <Field.Root><label>{show && <><Input /></>}</label></Field.Root>;`,
    },
    // Nested Roots.
    {
      name: 'the nearest Root has the label',
      code:
        F +
        `const a = <Field.Root><Field.Root><Field.Label>A</Field.Label><Input /></Field.Root></Field.Root>;`,
    },
    {
      name: 'a nested Root is silent for the outer content',
      code:
        F +
        `const a = <Field.Root><Field.Label>A</Field.Label><Input /><Field.Root><Field.Label>B</Field.Label><Input /></Field.Root></Field.Root>;`,
    },
    // Import shapes.
    {
      name: 'an aliased import with a label',
      code: `import { Field as F, Input as I } from '@panux-ui/react';
        const a = <F.Root><F.Label>A</F.Label><I /></F.Root>;`,
    },
    {
      name: 'flat exports with a label',
      code: `import { FieldRoot, FieldLabel, Input } from '@panux-ui/react';
        const a = <FieldRoot><FieldLabel>A</FieldLabel><Input /></FieldRoot>;`,
    },
    {
      name: 'a Field imported from another package is ignored',
      code: `import { Field } from 'some-other-ui'; import { Input } from 'some-other-ui';
        const a = <Field.Root><Input /></Field.Root>;`,
    },
    {
      name: 'a Field from Panux with an Input from another package',
      code: `import { Field } from '@panux-ui/react'; import { Input } from 'some-other-ui';
        const a = <Field.Root><Input /></Field.Root>;`,
    },
    {
      name: 'a local Input is ignored',
      code: `import { Field } from '@panux-ui/react';
        const Input = (p: object) => <input {...p} />;
        const a = <Field.Root><Input /></Field.Root>;`,
    },
    {
      name: 'a shadowing local binding is ignored',
      code: `import { Field, Input } from '@panux-ui/react';
        function f(Input: unknown) { return <Field.Root><Input /></Field.Root>; }`,
    },
    {
      name: 'a type-only import is not a binding',
      code: `import type { Input } from '@panux-ui/react'; import { Field } from '@panux-ui/react';
        const a = <Field.Root><Input /></Field.Root>;`,
    },
    {
      name: 'a Root that is not from Panux does not make the Input provably unnamed',
      code: `import { Input } from '@panux-ui/react'; import { Field } from 'other';
        const a = <Field.Root><Input /></Field.Root>;`,
    },
    {
      name: 'another Panux component is not a control',
      code: `import { Field, Button } from '@panux-ui/react';
        const a = <Field.Root><Button>Go</Button></Field.Root>;`,
    },
  ],
  invalid: [
    // fieldWithoutLabel
    {
      name: 'a Field with no label',
      code: F + `const a = <Field.Root><Input placeholder="Email" /></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'Input' } }],
    },
    {
      name: 'a Textarea in a Field with only a description',
      code:
        F +
        `const a = <Field.Root><Field.Description>Help</Field.Description><Textarea /></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'Textarea' } }],
    },
    {
      name: 'a native label that sits next to the control, not around it, names nothing',
      code: F + `const a = <Field.Root><label>Email</label><Input /></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a native label around the Root, not around the control',
      code: F + `const a = <label><Field.Root><Input /></Field.Root></label>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a wrapping label in a different, nested Root does not name a control in the outer one',
      code:
        F +
        `const a = <Field.Root><Input /><Field.Root><label><Input /></label></Field.Root></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'an empty Root with a control in a div and a Fragment',
      code: F + `const a = <Field.Root><div><><Input /></></div></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a control in a conditional',
      code: F + `const a = <Field.Root>{show && <Input />}</Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a control in a map callback with an expression body',
      code: F + `const a = <Field.Root>{xs.map((x) => <Input key={x} />)}</Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a control in a ternary',
      code: F + `const a = <Field.Root>{multi ? <Textarea /> : <Input />}</Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }, { messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a provably empty aria-label does not name the control',
      code: F + `const a = <Field.Root><Input aria-label="" /></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'asChild={false} is the default',
      code: F + `const a = <Field.Root><Input asChild={false} /></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a label in a nested Root does not name the outer control',
      code:
        F +
        `const a = <Field.Root><Input /><Field.Root><Field.Label>B</Field.Label><Input aria-label="b" /></Field.Root></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel', line: 2 }],
    },
    {
      name: 'a label in the outer Root does not name the control of a nested Root',
      code:
        F +
        `const a = <Field.Root><Field.Label>A</Field.Label><Field.Root><Input /></Field.Root></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a Fieldset between the Root and the control is looked through',
      code: `import { Field, Fieldset, Input } from '@panux-ui/react';
        const a = <Field.Root><Fieldset.Root><Input /></Fieldset.Root></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    // emptyFieldLabel
    {
      name: 'a self-closing label',
      code: F + `const a = <Field.Root><Field.Label /><Input /></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel', data: { name: 'Input' } }],
    },
    {
      name: 'a whitespace-only label',
      code: F + `const a = <Field.Root><Field.Label>   </Field.Label><Textarea /></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel' }],
    },
    {
      name: 'blank expression children',
      code:
        F +
        `const a = <Field.Root><Field.Label>{''}{' '}{null}{false}</Field.Label><Input /></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel' }],
    },
    {
      name: 'a comment-only label',
      code:
        F + `const a = <Field.Root><Field.Label>{/* todo */}</Field.Label><Input /></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel' }],
    },
    {
      name: 'a label holding only the required indicator',
      code:
        F +
        `const a = <Field.Root required><Field.Label><span aria-hidden="true">*</span></Field.Label><Input /></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel' }],
    },
    {
      name: 'a label with only a requiredIndicator prop',
      code:
        F +
        `const a = <Field.Root required><Field.Label requiredIndicator="*" /><Input /></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel' }],
    },
    {
      name: 'several labels, all empty',
      code:
        F +
        `const a = <Field.Root><Field.Label /><Field.Label> </Field.Label><Input /></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel' }],
    },
    {
      name: 'a label with an empty aria-label of its own',
      code: F + `const a = <Field.Root><Field.Label aria-label="" /><Input /></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel' }],
    },
    // Import shapes.
    {
      name: 'an aliased import',
      code: `import { Field as F, Input as I } from '@panux-ui/react';
        const a = <F.Root><I /></F.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'I' } }],
    },
    {
      name: 'flat part exports',
      code: `import { FieldRoot, Textarea } from '@panux-ui/react';
        const a = <FieldRoot><Textarea /></FieldRoot>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a namespace import',
      code: `import * as P from '@panux-ui/react';
        const a = <P.Field.Root><P.Input /></P.Field.Root>;
        const b = <P.FieldRoot><P.Textarea /></P.FieldRoot>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }, { messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'subpath imports',
      code: `import { Field } from '@panux-ui/react/field'; import { Input } from '@panux-ui/react/input';
        const a = <Field.Root><Input /></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'the barrel for Field and a subpath for the Textarea',
      code: `import { Field } from '@panux-ui/react'; import { Textarea } from '@panux-ui/react/textarea';
        const a = <Field.Root><Textarea /></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a Root in a function component return',
      code: F + `function C() { return <Field.Root><Input /></Field.Root>; }`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
  ],
});
