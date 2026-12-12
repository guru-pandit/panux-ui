import { controlName } from './control-name';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const I = "import { Field, Select, SegmentedControl } from '@panux-ui/react';\n";
const IFLAT =
  "import { Field, SelectRoot, SelectTrigger, SegmentedControlRoot, SegmentedControlItem } from '@panux-ui/react';\n";

/** A Select with the parts a real one has; `triggerAttrs` land on the Trigger. */
const select = (triggerAttrs = '', rootAttrs = '') =>
  `<Select.Root${rootAttrs}><Select.Trigger${triggerAttrs}><Select.Value /></Select.Trigger><Select.Content><Select.Viewport><Select.Item value="a"><Select.ItemText>A</Select.ItemText></Select.Item></Select.Viewport></Select.Content></Select.Root>`;
const seg = (rootAttrs = '') =>
  `<SegmentedControl.Root${rootAttrs}><SegmentedControl.Item value="a">A</SegmentedControl.Item></SegmentedControl.Root>`;
const field = (inner: string, label = '') => `const a = <Field.Root>${label}${inner}</Field.Root>;`;
const L = '<Field.Label>Name</Field.Label>';

createRuleTester().run('control-name (Select, SegmentedControl)', asEslintRule(controlName), {
  valid: [
    { name: 'a Select with a Field.Label', code: I + field(select(), L) },
    { name: 'a SegmentedControl with a Field.Label', code: I + field(seg(), L) },
    {
      name: 'a Select Trigger with aria-label',
      code: I + field(select(' aria-label="Fruit"')),
    },
    {
      name: 'a Select Trigger with aria-labelledby',
      code: I + field(select(' aria-labelledby="x"')),
    },
    {
      name: 'a Select Trigger with a title',
      code: I + field(select(' title="Fruit"')),
    },
    {
      name: 'a Select Trigger with an id (an external label may point at it)',
      code: I + field(select(' id="fruit"')),
    },
    {
      name: 'a Select Trigger with a spread may carry the name',
      code: I + field(select(' {...props}')),
    },
    {
      name: 'a Select Trigger with asChild may carry the name on its child',
      code:
        I + field('<Select.Root><Select.Trigger asChild><button /></Select.Trigger></Select.Root>'),
    },
    {
      name: 'a SegmentedControl with aria-label',
      code: I + field(seg(' aria-label="View"')),
    },
    {
      name: 'a SegmentedControl with aria-labelledby',
      code: I + field(seg(' aria-labelledby="x"')),
    },
    {
      name: 'a SegmentedControl with an id',
      code: I + field(seg(' id="view"')),
    },
    {
      name: 'a SegmentedControl with a spread',
      code: I + field(seg(' {...props}')),
    },
    {
      name: 'a SegmentedControl with asChild',
      code: I + field(seg(' asChild')),
    },
    // Outside a Field the rule says nothing (a caller's Field may name it).
    { name: 'a Select outside any Field', code: I + `const a = ${select()};` },
    { name: 'a SegmentedControl outside any Field', code: I + `const a = ${seg()};` },
    // A native label wrapped around it names it.
    {
      name: 'a SegmentedControl wrapped by a native label',
      code: I + field(`<label>View ${seg()}</label>`),
    },
    {
      name: 'a Select wrapped by a native label',
      code: I + field(`<label>Fruit ${select()}</label>`),
    },
    // The Field holds something the rule cannot see.
    {
      name: 'a Select in a Field that holds an unknown component',
      code: I + field(`<Custom />${select()}`),
    },
    {
      name: 'a SegmentedControl in a Field that holds a child expression',
      code: I + field(`{children}${seg()}`),
    },
    // The Select content is not fully visible: the Trigger may be inside a component.
    {
      name: 'a Select whose Root holds an unknown component is silent',
      code: I + field('<Select.Root><Custom /></Select.Root>'),
    },
    {
      name: 'a Select whose Root forwards children is silent',
      code: I + field('<Select.Root>{children}</Select.Root>'),
    },
    {
      name: 'a Select whose Trigger is conditional is not certain, so it is not judged unnamed',
      code: I + field('<Select.Root>{x && <Select.Trigger aria-label="a" />}</Select.Root>'),
    },
    // A Select with two Triggers is an unusual shape and silent.
    {
      name: 'a Select with two Triggers is silent',
      code: I + field('<Select.Root><Select.Trigger /><Select.Trigger /></Select.Root>'),
    },
    // A nested Field names its own control.
    {
      name: 'a nested Field with its own label names its Select',
      code: I + `const a = <Field.Root><Field.Root>${L}${select()}</Field.Root></Field.Root>;`,
    },
    // Not from Panux.
    {
      name: 'a Select from another package is ignored',
      code:
        "import { Select } from 'other-ui'; import { Field } from '@panux-ui/react';\n" +
        field('<Select.Root><Select.Trigger /></Select.Root>'),
    },
    {
      name: 'a local SegmentedControl is ignored',
      code: `import { Field } from '@panux-ui/react'; const SegmentedControl = {}; ${field('<SegmentedControl.Root />')}`,
    },
    {
      name: 'flat exports with a label are named',
      code: IFLAT + field('<SelectRoot><SelectTrigger /></SelectRoot><SegmentedControlRoot />', L),
    },
  ],
  invalid: [
    {
      name: 'a Select with no Field.Label',
      code: I + field(select()),
      errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'Select.Root' } }],
    },
    {
      name: 'a Select with a placeholder and no label',
      code: I + field(select(), '<Field.Description>d</Field.Description>'),
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a Select with only an empty Field.Label',
      code: I + field(select(), '<Field.Label />'),
      errors: [{ messageId: 'emptyFieldLabel', data: { name: 'Select.Root' } }],
    },
    {
      name: 'a Select with a label of only an aria-hidden required star',
      code: I + field(select(), '<Field.Label><span aria-hidden="true">*</span></Field.Label>'),
      errors: [{ messageId: 'emptyFieldLabel' }],
    },
    {
      name: 'a Select with an empty aria-label on the Trigger is unnamed',
      code: I + field(select(' aria-label=""')),
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a Select whose Trigger sits in a wrapper element',
      code:
        I +
        field(
          '<Select.Root><div><Select.Trigger /></div><Select.Content><Select.Viewport /></Select.Content></Select.Root>',
        ),
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a SegmentedControl with no Field.Label',
      code: I + field(seg()),
      errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'SegmentedControl.Root' } }],
    },
    {
      name: 'a SegmentedControl with only an empty Field.Label',
      code: I + field(seg(), '<Field.Label />'),
      errors: [{ messageId: 'emptyFieldLabel', data: { name: 'SegmentedControl.Root' } }],
    },
    {
      name: 'a SegmentedControl with an empty aria-label is unnamed',
      code: I + field(seg(' aria-label=""')),
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'a SegmentedControl in a nested Field with no label',
      code: I + `const a = <Field.Root>${L}<Field.Root>${seg()}</Field.Root></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
    {
      name: 'the flat exports are reported too',
      code:
        IFLAT +
        'const a = <Field.Root><SelectRoot><SelectTrigger /></SelectRoot></Field.Root>;' +
        'const b = <Field.Root><SegmentedControlRoot><SegmentedControlItem value="a">A</SegmentedControlItem></SegmentedControlRoot></Field.Root>;',
      errors: [
        { messageId: 'fieldWithoutLabel', data: { name: 'SelectRoot' } },
        { messageId: 'fieldWithoutLabel', data: { name: 'SegmentedControlRoot' } },
      ],
    },
    {
      name: 'a namespace import is resolved',
      code:
        "import * as P from '@panux-ui/react';\n" +
        'const a = <P.Field.Root><P.Select.Root><P.Select.Trigger /></P.Select.Root></P.Field.Root>;',
      errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'P.Select.Root' } }],
    },
    {
      name: 'an aliased import is resolved',
      code:
        "import { Field, Select as S } from '@panux-ui/react';\n" +
        'const a = <Field.Root><S.Root><S.Trigger /></S.Root></Field.Root>;',
      errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'S.Root' } }],
    },
  ],
});
