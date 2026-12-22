import { iconButtonLabel } from './icon-button-label';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const IB = "import { IconButton } from '@panux-ui/react';\n";
const CB = "import { CloseButton } from '@panux-ui/react';\n";
const BT = "import { Button } from '@panux-ui/react';\n";
const FS = "import { Form } from '@panux-ui/react';\n";
const FSF = "import { FormSubmit } from '@panux-ui/react';\n";
const BI = "import { Button, Icon } from '@panux-ui/react';\n";

createRuleTester().run('icon-button-label', asEslintRule(iconButtonLabel), {
  valid: [
    // D2 adversarial Icon cases.
    {
      name: 'an Icon with aria-labelledby is named',
      code: BI + `const a = <Button><Icon aria-labelledby="x" /></Button>;`,
    },
    {
      name: 'an aliased Icon with a label is named',
      code: `import { Button, Icon as Glyph } from '@panux-ui/react'; const a = <Button><Glyph label="Save" /></Button>;`,
    },
    {
      name: 'a namespace Icon with a label is named',
      code: `import * as UI from '@panux-ui/react'; const a = <UI.Button><UI.Icon label="Save" /></UI.Button>;`,
    },
    {
      name: 'an Icon holding visible text children is named by them',
      code: BI + `const a = <Button><Icon>Save</Icon></Button>;`,
    },
    {
      name: 'an Icon label from a template literal with a value is unknown',
      code: BI + 'const a = <Button><Icon label={`Save ${x}`} /></Button>;',
    },
    {
      name: 'a Button with an Icon and a text sibling expression is not icon-only',
      code: BI + `const a = <Button><Icon />{text}</Button>;`,
    },
    // The react Icon counts like an svg inside a button.
    {
      name: 'a Button with a labelled Icon is named',
      code: BI + `const a = <Button><Icon label="Save" /></Button>;`,
    },
    {
      name: 'a Button with an Icon and aria-label on the Button',
      code: BI + `const a = <Button aria-label="Save"><Icon /></Button>;`,
    },
    {
      name: 'an Icon label the rule cannot read is unknown and silent',
      code: BI + `const a = <Button><Icon label={name} /></Button>;`,
    },
    {
      name: 'an Icon with a spread may carry the label',
      code: BI + `const a = <Button><Icon {...p} /></Button>;`,
    },
    {
      name: 'an Icon with its own aria-label is named',
      code: BI + `const a = <Button><Icon aria-label="Save" /></Button>;`,
    },
    {
      name: 'an Icon with asChild around a component is unknown',
      code: BI + `const a = <Button><Icon asChild><SaveIcon /></Icon></Button>;`,
    },
    {
      name: 'an Icon beside text is not icon-only',
      code: BI + `const a = <Button><Icon /> Save</Button>;`,
    },
    {
      name: 'an Icon from another package is ignored',
      code: `import { Button } from '@panux-ui/react'; import { Icon } from 'other-ui'; const a = <Button><Icon /></Button>;`,
    },
    {
      name: 'a local Icon is ignored',
      code: `import { Button } from '@panux-ui/react'; const Icon = () => null; const a = <Button><Icon /></Button>;`,
    },
    // IconButton and CloseButton with a usable label.
    {
      name: 'IconButton with a literal label',
      code: IB + `const a = <IconButton label="Copy link"><svg aria-hidden="true" /></IconButton>;`,
    },
    {
      name: 'CloseButton with a literal label',
      code: CB + `const a = <CloseButton label="Close" />;`,
    },
    {
      name: 'a label in an expression container',
      code: IB + `const a = <IconButton label={'Copy link'} />;`,
    },
    {
      name: 'a label from a variable is unknown and silent',
      code: IB + `const name = getName(); const a = <IconButton label={name} />;`,
    },
    {
      name: 'a conditional label that may be empty is not provable',
      code: IB + `const a = <IconButton label={cond ? 'a' : ''} />;`,
    },
    {
      name: 'a template literal with an expression is unknown',
      code: IB + 'const a = <IconButton label={`${name}`} />;',
    },
    {
      name: 'a template literal label that has text',
      code: IB + 'const a = <IconButton label={`Close`} />;',
    },
    {
      name: 'a spread attribute may carry the label',
      code: IB + `const a = <IconButton {...props} />;`,
    },
    {
      name: 'a spread after an empty label may override it, so it is silent',
      code: IB + `const a = <IconButton label="" {...props} />;`,
    },
    {
      name: 'a spread on CloseButton may carry the label',
      code: CB + `const a = <CloseButton {...props} variant="solid" />;`,
    },
    // Import shapes.
    {
      name: 'an aliased import with a label',
      code: `import { IconButton as IB } from '@panux-ui/react';
        const a = <IB label="Copy" />;`,
    },
    {
      name: 'a namespace import with a label',
      code: `import * as P from '@panux-ui/react';
        const a = <><P.IconButton label="Copy" /><P.CloseButton label="Close" /></>;`,
    },
    {
      name: 'a subpath import with a label',
      code: `import { IconButton } from '@panux-ui/react/icon-button';
        import { CloseButton } from '@panux-ui/react/close-button';
        const a = <><IconButton label="Copy" /><CloseButton label="Close" /></>;`,
    },
    // Not Panux.
    {
      name: 'a local IconButton is ignored',
      code: `const IconButton = (p: object) => <button {...p} />;
        const a = <IconButton />;`,
    },
    {
      name: 'an IconButton from another package is ignored',
      code: `import { IconButton } from 'some-other-ui';
        const a = <><IconButton /><IconButton label="" /></>;`,
    },
    {
      name: 'a shadowing parameter is ignored',
      code: `import { IconButton } from '@panux-ui/react';
        function f(IconButton: () => null) { return <IconButton />; }`,
    },
    {
      name: 'a type-only import is not a binding',
      code: `import type { IconButton } from '@panux-ui/react';
        const a = <IconButton />;`,
    },
    {
      name: 'an unrelated Panux component is ignored',
      code: `import { Text } from '@panux-ui/react'; const a = <Text label="" />;`,
    },
    {
      name: 'an IconButton helper component that passes the label on',
      code:
        IB +
        `function CopyButton({ label }: { label: string }) { return <IconButton label={label} />; }`,
    },
    {
      name: 'a lowercase button is not a Panux component',
      code: `const a = <button><svg /></button>;`,
    },
    // Button with a name.
    {
      name: 'a Button with text children',
      code: BT + `const a = <Button>Save</Button>;`,
    },
    {
      name: 'a Button with an icon and text',
      code: BT + `const a = <Button><svg aria-hidden="true" /> Save</Button>;`,
    },
    {
      name: 'a Button with an aria-hidden svg and an aria-label',
      code: BT + `const a = <Button aria-label="Save"><svg aria-hidden="true" /></Button>;`,
    },
    {
      name: 'a Button with an aria-labelledby and no text',
      code:
        BT + `const a = <Button aria-labelledby="save-name"><svg aria-hidden="true" /></Button>;`,
    },
    {
      name: 'an empty Button with aria-labelledby',
      code: BT + `const a = <Button aria-labelledby="x" />;`,
    },
    {
      name: 'a Button whose svg has a title is named by it',
      code: BT + `const a = <Button><svg><title>Save</title><path d="M0 0" /></svg></Button>;`,
    },
    {
      name: 'a Button whose svg has a title with an expression is not judged',
      code: BT + `const a = <Button><svg><title>{name}</title></svg></Button>;`,
    },
    {
      name: 'a Button whose svg has a title with a spread is not judged',
      code: BT + `const a = <Button><svg><title {...p} /></svg></Button>;`,
    },
    {
      name: 'a Button whose svg has a title carrying children as a prop is not judged',
      code: BT + `const a = <Button><svg><title children={name} /></svg></Button>;`,
    },
    {
      name: 'a Button whose svg uses another element by reference may be named by it',
      code: BT + `const a = <Button><svg><use href="#save" /></svg></Button>;`,
    },
    {
      name: 'a Button whose svg holds a use deeper down is not judged either',
      code: BT + `const a = <Button><svg><g><use href="#save" /></g></svg></Button>;`,
    },
    {
      name: 'a Button with an empty aria-label and a title is named by the title',
      code: BT + `const a = <Button aria-label="" title="Save"><svg /></Button>;`,
    },
    {
      name: 'a Button with an empty title and an aria-label is named by the label',
      code: BT + `const a = <Button title="" aria-label="Save"><svg /></Button>;`,
    },
    {
      name: 'an aria-label from a variable is unknown, not empty',
      code: BT + `const a = <Button aria-label={name}><svg /></Button>;`,
    },
    {
      name: 'a bare title attribute is a value the rule cannot read',
      code: BT + `const a = <Button title><svg /></Button>;`,
    },
    {
      name: 'an expression child that is not blank is unknown',
      code: BT + `const a = <Button>{'Save'}<svg /></Button>;`,
    },
    {
      name: 'a local binding named undefined is not the global, so it is unknown',
      code: IB + `function f(undefined: string) { return <IconButton label={undefined} />; }`,
    },
    {
      name: 'label={cond ? null : "x"} is not provably non-text',
      code: IB + `const a = <IconButton label={cond ? null : 'x'} />;`,
    },
    {
      name: 'a non-text label followed by a spread may be overridden',
      code: IB + `const a = <IconButton label={null} {...p} />;`,
    },
    {
      name: 'a Button whose svg has an empty text element is not judged',
      code: BT + `const a = <Button><svg><g><text /></g></svg></Button>;`,
    },
    {
      name: 'a Button whose svg has an aria-label is named by it',
      code: BT + `const a = <Button><svg aria-label="Save" /></Button>;`,
    },
    {
      name: 'a Button whose svg has a text element is named by it',
      code: BT + `const a = <Button><svg><text>S</text></svg></Button>;`,
    },
    {
      name: 'a Button with a title attribute',
      code: BT + `const a = <Button title="Save"><svg /></Button>;`,
    },
    {
      name: 'a Button with asChild: the child decides',
      code: BT + `const a = <Button asChild><a href="/x"><svg /></a></Button>;`,
    },
    {
      name: 'a Button with asChild={true} and no children',
      code: BT + `const a = <Button asChild={true} />;`,
    },
    {
      name: 'a Button with asChild from an expression is unknown',
      code: BT + `const a = <Button asChild={flag}><svg /></Button>;`,
    },
    {
      name: 'a Button with a spread attribute may carry the name',
      code: BT + `const a = <Button {...props}><svg /></Button>;`,
    },
    {
      name: 'a Button whose child is an expression container is unknown',
      code: BT + `const a = <Button>{icon}</Button>;`,
    },
    {
      name: 'a Button whose child is a component is unknown',
      code: BT + `const a = <Button><SaveIcon /></Button>;`,
    },
    {
      name: 'a Button with two children is not judged',
      code: BT + `const a = <Button><svg /><svg /></Button>;`,
    },
    {
      name: 'a Button whose child is a fragment is not judged',
      code: BT + `const a = <Button><><svg /></></Button>;`,
    },
    {
      name: 'a Button whose svg holds an expression is unknown',
      code: BT + `const a = <Button><svg>{paths}</svg></Button>;`,
    },
    {
      name: 'a Button whose svg holds a component is unknown',
      code: BT + `const a = <Button><svg><SavePath /></svg></Button>;`,
    },
    {
      name: 'a Button whose svg spreads props may carry a name',
      code: BT + `const a = <Button><svg {...iconProps} /></Button>;`,
    },
    {
      name: 'a Button with children as a prop is unknown',
      code: BT + `const a = <Button children={icon} />;`,
    },
    {
      name: 'a Button with dangerouslySetInnerHTML is unknown',
      code: BT + `const a = <Button dangerouslySetInnerHTML={{ __html: html }} />;`,
    },
    {
      name: 'a Button from another package is ignored',
      code: `import { Button } from 'some-other-ui'; const a = <Button><svg /></Button>;`,
    },
    {
      name: 'a local Button is ignored',
      code: `const Button = (p: object) => <button {...p} />; const a = <Button />;`,
    },
    {
      name: 'a Button in a .jsx file with text',
      code: BT + `const a = <Button>Save</Button>;`,
      filename: 'file.jsx',
    },
    {
      name: 'an IconButton in a .jsx file with a label',
      code: IB + `const a = <IconButton label="Copy" />;`,
      filename: 'file.jsx',
    },
    // Form.Submit with a name.
    {
      name: 'a Form.Submit with text',
      code: FS + `const a = <Form.Submit>Save</Form.Submit>;`,
    },
    {
      name: 'a Form.Submit with an icon and text',
      code: FS + `const a = <Form.Submit><svg aria-hidden="true" /> Save</Form.Submit>;`,
    },
    {
      name: 'a Form.Submit with an aria-label',
      code: FS + `const a = <Form.Submit aria-label="Save"><svg aria-hidden="true" /></Form.Submit>;`,
    },
    {
      name: 'a Form.Submit with an aria-labelledby',
      code: FS + `const a = <Form.Submit aria-labelledby="save-name"><svg aria-hidden="true" /></Form.Submit>;`,
    },
    {
      name: 'a Form.Submit with a title',
      code: FS + `const a = <Form.Submit title="Save"><svg /></Form.Submit>;`,
    },
    {
      name: 'a Form.Submit whose svg has a title is named by it',
      code: FS + `const a = <Form.Submit><svg><title>Save</title></svg></Form.Submit>;`,
    },
    {
      name: 'a Form.Submit with asChild: the child decides',
      code: FS + `const a = <Form.Submit asChild><button><svg /></button></Form.Submit>;`,
    },
    {
      name: 'a Form.Submit with asChild and no children',
      code: FS + `const a = <Form.Submit asChild />;`,
    },
    {
      name: 'a Form.Submit with a spread attribute may carry the name',
      code: FS + `const a = <Form.Submit {...props}><svg /></Form.Submit>;`,
    },
    {
      name: 'a Form.Submit whose child is an expression is unknown',
      code: FS + `const a = <Form.Submit>{icon}</Form.Submit>;`,
    },
    {
      name: 'a Form.Submit whose child is a component is unknown',
      code: FS + `const a = <Form.Submit><SaveIcon /></Form.Submit>;`,
    },
    {
      name: 'a Form.Submit with children as a prop is unknown',
      code: FS + `const a = <Form.Submit children={icon} />;`,
    },
    {
      name: 'an aliased Form namespace with text',
      code: `import { Form as F } from '@panux-ui/react';
        const a = <F.Submit>Save</F.Submit>;`,
    },
    {
      name: 'a FormSubmit with text',
      code: FSF + `const a = <FormSubmit>Save</FormSubmit>;`,
    },
    {
      name: 'a FormSubmit with an aria-label',
      code: FSF + `const a = <FormSubmit aria-label="Save"><svg /></FormSubmit>;`,
    },
    {
      name: 'a Form.Root is not a submit and is not judged',
      code: FS + `const a = <Form.Root />;`,
    },
    {
      name: 'a Form.Submit.Extra member path is not Form.Submit',
      code: FS + `const a = <Form.Submit.Extra />;`,
    },
    {
      name: 'a Form.Submit from another package is ignored',
      code: `import { Form } from 'some-other-ui'; const a = <Form.Submit><svg /></Form.Submit>;`,
    },
    {
      name: 'a local FormSubmit is ignored',
      code: `const FormSubmit = (p: object) => <button {...p} />; const a = <FormSubmit />;`,
    },
    {
      name: 'a type-only Form import is not a binding',
      code: `import type { Form } from '@panux-ui/react'; const a = <Form.Submit />;`,
    },
  ],
  invalid: [
    // D2 adversarial Icon cases.
    {
      name: 'an aliased Icon with no label',
      code: `import { Button, Icon as Glyph } from '@panux-ui/react'; const a = <Button><Glyph /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a namespace Icon with no label',
      code: `import * as UI from '@panux-ui/react'; const a = <UI.Button><UI.Icon /></UI.Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an Icon with an empty-expression label',
      code: BI + `const a = <Button><Icon label={""} /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an Icon wrapping a nameless svg through asChild',
      code: BI + `const a = <Button><Icon asChild><svg><path d="M0 0" /></svg></Icon></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    // The react Icon counts like an svg inside a button.
    {
      name: 'a Button holding only a decorative Icon',
      code: BI + `const a = <Button><Icon /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button holding an Icon with an empty label',
      code: BI + `const a = <Button><Icon label="" /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button holding an Icon with a whitespace-only label',
      code: BI + `const a = <Button><Icon label="  " /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button holding an Icon with asChild around a plain svg',
      code: BI + `const a = <Button><Icon asChild><svg /></Icon></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button holding an Icon imported from the icon subpath',
      code: `import { Button } from '@panux-ui/react/button'; import { Icon } from '@panux-ui/react/icon'; const a = <Button><Icon size="lg" /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Form.Submit holding only an Icon',
      code: FS + `import { Icon } from '@panux-ui/react'; const a = <Form.Submit><Icon /></Form.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName' }],
    },
    // missingLabel
    {
      name: 'an IconButton with no label',
      code: IB + `const a = <IconButton><svg aria-hidden="true" /></IconButton>;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'IconButton' } }],
    },
    {
      name: 'a self-closing IconButton with no label',
      code: IB + `const a = <IconButton />;`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'a CloseButton with no label',
      code: CB + `const a = <CloseButton />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'CloseButton' } }],
    },
    {
      name: 'a CloseButton with other props and no label',
      code: CB + `const a = <CloseButton variant="solid" onAction={close} />;`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'a missing label under an aliased import, reporting the written name',
      code: `import { IconButton as IB } from '@panux-ui/react';
        const a = <IB />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'IB' } }],
    },
    {
      name: 'a missing label under a namespace import',
      code: `import * as P from '@panux-ui/react';
        const a = <><P.IconButton /><P.CloseButton /></>;`,
      errors: [
        { messageId: 'missingLabel', data: { name: 'P.IconButton' } },
        { messageId: 'missingLabel', data: { name: 'P.CloseButton' } },
      ],
    },
    {
      name: 'a missing label under subpath imports',
      code: `import { IconButton } from '@panux-ui/react/icon-button';
        import { CloseButton as X } from '@panux-ui/react/close-button';
        const a = <><IconButton /><X /></>;`,
      errors: [{ messageId: 'missingLabel' }, { messageId: 'missingLabel' }],
    },
    {
      name: 'a missing label in a .jsx file',
      code: IB + `const a = <IconButton />;`,
      filename: 'file.jsx',
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'a missing label inside a helper component',
      code: IB + `function Copy() { return <IconButton onAction={copy} />; }`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'an aria-label is not the label prop (the type omits it)',
      code: IB + `const a = <IconButton aria-label="Copy" />;`,
      errors: [{ messageId: 'missingLabel' }],
    },
    // emptyLabel
    {
      name: 'an empty string label',
      code: IB + `const a = <IconButton label="" />;`,
      errors: [{ messageId: 'emptyLabel', data: { name: 'IconButton' } }],
    },
    {
      name: 'a whitespace-only string label',
      code: IB + `const a = <IconButton label="   " />;`,
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'an empty string in an expression container',
      code: IB + `const a = <IconButton label={''} />;`,
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'a whitespace template literal without expressions',
      code: IB + 'const a = <IconButton label={`  `} />;',
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'an empty CloseButton label',
      code: CB + `const a = <CloseButton label="" />;`,
      errors: [{ messageId: 'emptyLabel', data: { name: 'CloseButton' } }],
    },
    {
      name: 'an empty label asserted to a type',
      code: IB + `const a = <IconButton label={'' as string} />;`,
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'with two label attributes the last one wins and is reported once',
      code: IB + `const a = <IconButton label="x" label="" />;`,
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'a spread before the empty label does not hide it',
      code: IB + `const a = <IconButton {...props} label="" />;`,
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'an empty label under an aliased import',
      code: `import { CloseButton as X } from '@panux-ui/react';
        const a = <X label=" " />;`,
      errors: [{ messageId: 'emptyLabel', data: { name: 'X' } }],
    },
    // labelNotText
    {
      name: 'a bare label attribute (JSX true)',
      code: IB + `const a = <IconButton label />;`,
      errors: [{ messageId: 'labelNotText', data: { name: 'IconButton', kind: 'a boolean' } }],
    },
    {
      name: 'label={true}',
      code: IB + `const a = <IconButton label={true} />;`,
      errors: [{ messageId: 'labelNotText', data: { name: 'IconButton', kind: 'a boolean' } }],
    },
    {
      name: 'label={false} on a CloseButton',
      code: CB + `const a = <CloseButton label={false} />;`,
      errors: [{ messageId: 'labelNotText', data: { name: 'CloseButton', kind: 'a boolean' } }],
    },
    {
      name: 'label={null}',
      code: IB + `const a = <IconButton label={null} />;`,
      errors: [{ messageId: 'labelNotText', data: { name: 'IconButton', kind: 'null' } }],
    },
    {
      name: 'label={undefined} with the global undefined',
      code: IB + `const a = <IconButton label={undefined} />;`,
      errors: [{ messageId: 'labelNotText', data: { name: 'IconButton', kind: 'undefined' } }],
    },
    {
      name: 'label={0}',
      code: IB + `const a = <IconButton label={0} />;`,
      errors: [{ messageId: 'labelNotText', data: { name: 'IconButton', kind: 'a number' } }],
    },
    {
      name: 'label={42} asserted to a type',
      code: IB + `const a = <IconButton label={42 as never} />;`,
      errors: [{ messageId: 'labelNotText' }],
    },
    {
      name: 'a non-text label before a spread that is not after it',
      code: IB + `const a = <IconButton {...p} label={null} />;`,
      errors: [{ messageId: 'labelNotText' }],
    },
    // iconOnlyButtonNoName
    {
      name: 'an empty aria-label does not name the button',
      code: BT + `const a = <Button aria-label=""><svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a whitespace-only aria-label does not name the button',
      code: BT + `const a = <Button aria-label="   "><svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an empty aria-labelledby does not name the button',
      code: BT + `const a = <Button aria-labelledby=""><svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an empty title does not name the button',
      code: BT + `const a = <Button title={''}><svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'all three name attributes empty on an empty Button',
      code: BT + 'const a = <Button aria-label="" aria-labelledby="" title={``} />;',
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an svg with an empty title element names nothing (self-closing)',
      code: BT + `const a = <Button><svg><title /></svg></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an svg with an empty title element names nothing (open and close)',
      code: BT + `const a = <Button><svg><title></title><path d="M0" /></svg></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an svg with a whitespace-only title names nothing',
      code: BT + `const a = <Button><svg><title>{' '}</title></svg></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a {" "} expression next to the svg is whitespace',
      code: BT + `const a = <Button>{' '}<svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a {""} expression next to the svg is whitespace',
      code: BT + `const a = <Button><svg />{''}</Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button holding only a {" "} expression is empty',
      code: BT + `const a = <Button>{' '}</Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a {" "} expression inside the svg is whitespace',
      code: BT + `const a = <Button><svg>{' '}<path d="M0" /></svg></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button with only an svg and no name',
      code: BT + `const a = <Button><svg aria-hidden="true" /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName', data: { name: 'Button' } }],
    },
    {
      name: 'a Button with an svg whose paths have no title',
      code:
        BT +
        `const a = <Button><svg viewBox="0 0 16 16"><path d="M0 0" /><g><circle /></g></svg></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button with an svg using camelCase child tags',
      code:
        BT +
        `const a = <Button><svg><defs><linearGradient id="g" /></defs><path d="M0 0" /></svg></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an empty self-closing Button',
      code: BT + `const a = <Button />;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an empty Button with whitespace children',
      code: BT + `const a = <Button>   </Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button with asChild={false} and only an svg',
      code: BT + `const a = <Button asChild={false}><svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a multi-line Button whose only child is an svg between whitespace',
      code: BT + `const a = (\n  <Button>\n    <svg />\n  </Button>\n);`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an aliased Button with only an svg',
      code: `import { Button as B } from '@panux-ui/react';
        const a = <B variant="ghost"><svg /></B>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName', data: { name: 'B' } }],
    },
    {
      name: 'a namespace Button with only an svg',
      code: `import * as P from '@panux-ui/react';
        const a = <P.Button><svg /></P.Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName', data: { name: 'P.Button' } }],
    },
    {
      name: 'a subpath Button with only an svg',
      code: `import { Button } from '@panux-ui/react/button';
        const a = <Button><svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button with only an svg in a .jsx file',
      code: BT + `const a = <Button><svg /></Button>;`,
      filename: 'file.jsx',
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'one report per element when several are wrong in one file',
      code:
        "import { Button, IconButton, CloseButton } from '@panux-ui/react';" +
        '\n' +
        `const a = <><Button><svg /></Button><IconButton /><CloseButton label="" /></>;`,
      errors: [
        { messageId: 'iconOnlyButtonNoName' },
        { messageId: 'missingLabel' },
        { messageId: 'emptyLabel' },
      ],
    },
    // iconOnlySubmitNoName
    {
      name: 'a self-closing Form.Submit with no text and no name',
      code: FS + `const a = <Form.Submit />;`,
      errors: [{ messageId: 'iconOnlySubmitNoName', data: { name: 'Form.Submit' } }],
    },
    {
      name: 'a Form.Submit holding only an svg',
      code: FS + `const a = <Form.Submit><svg aria-hidden="true" /></Form.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName', data: { name: 'Form.Submit' } }],
    },
    {
      name: 'a Form.Submit with whitespace children only',
      code: FS + `const a = <Form.Submit>   {' '}</Form.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName' }],
    },
    {
      name: 'a Form.Submit with an empty aria-label and an svg',
      code: FS + `const a = <Form.Submit aria-label=""><svg /></Form.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName' }],
    },
    {
      name: 'a Form.Submit with an svg whose title is empty',
      code: FS + `const a = <Form.Submit><svg><title /></svg></Form.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName' }],
    },
    {
      name: 'a Form.Submit with asChild={false} and only an svg',
      code: FS + `const a = <Form.Submit asChild={false}><svg /></Form.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName' }],
    },
    {
      name: 'a Form.Submit with variant props and only an svg',
      code: FS + `const a = <Form.Submit variant="ghost" size="sm"><svg /></Form.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName' }],
    },
    {
      name: 'a FormSubmit holding only an svg, reporting the written name',
      code: FSF + `const a = <FormSubmit><svg /></FormSubmit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName', data: { name: 'FormSubmit' } }],
    },
    {
      name: 'an aliased FormSubmit',
      code: `import { FormSubmit as Send } from '@panux-ui/react';
        const a = <Send />;`,
      errors: [{ messageId: 'iconOnlySubmitNoName', data: { name: 'Send' } }],
    },
    {
      name: 'an aliased Form namespace',
      code: `import { Form as F } from '@panux-ui/react';
        const a = <F.Submit><svg /></F.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName', data: { name: 'F.Submit' } }],
    },
    {
      name: 'a namespace import reaching P.Form.Submit',
      code: `import * as P from '@panux-ui/react';
        const a = <P.Form.Submit><svg /></P.Form.Submit>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName', data: { name: 'P.Form.Submit' } }],
    },
    {
      name: 'a namespace import reaching P.FormSubmit',
      code: `import * as P from '@panux-ui/react';
        const a = <P.FormSubmit />;`,
      errors: [{ messageId: 'iconOnlySubmitNoName', data: { name: 'P.FormSubmit' } }],
    },
    {
      name: 'subpath imports of Form and FormSubmit',
      code: `import { Form } from '@panux-ui/react/form';
        import { FormSubmit } from '@panux-ui/react/form';
        const a = <><Form.Submit /><FormSubmit /></>;`,
      errors: [{ messageId: 'iconOnlySubmitNoName' }, { messageId: 'iconOnlySubmitNoName' }],
    },
    {
      name: 'a Form.Submit inside a Form.Root in a .jsx file',
      code: FS + `const a = <Form.Root><Form.Submit><svg /></Form.Submit></Form.Root>;`,
      filename: 'file.jsx',
      errors: [{ messageId: 'iconOnlySubmitNoName' }],
    },
  ],
});
