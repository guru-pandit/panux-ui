import { fieldParts } from './field-parts';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const I = "import { Field, Input, Select, SegmentedControl } from '@panux-ui/react';\n";
const IFLAT =
  "import { SelectRoot, SelectTrigger, SelectItem, SegmentedControlRoot, SegmentedControlItem } from '@panux-ui/react';\n";

/** The four parts a Select needs, in the shape a real one has. */
const parts = (trigger = '<Select.Trigger />') =>
  `${trigger}<Select.Content><Select.Viewport><Select.Item value="a"><Select.ItemText>A</Select.ItemText></Select.Item></Select.Viewport></Select.Content>`;
const select = (rootAttrs = '', trigger?: string) =>
  `<Select.Root${rootAttrs}>${parts(trigger)}</Select.Root>`;
const seg = (rootAttrs = '') =>
  `<SegmentedControl.Root${rootAttrs}><SegmentedControl.Item value="a">A</SegmentedControl.Item></SegmentedControl.Root>`;

createRuleTester().run('field-parts (Select, SegmentedControl)', asEslintRule(fieldParts), {
  valid: [
    // A complete Select.
    { name: 'a Select with all four required parts', code: I + `const a = ${select()};` },
    {
      name: 'a Select with its parts in wrappers and groups',
      code:
        I +
        'const a = <Select.Root><div><Select.Trigger><Select.Value /><Select.Icon /></Select.Trigger></div><Select.Content><Select.Viewport><Select.Group><Select.Label>L</Select.Label><Select.Item value="a">A</Select.Item></Select.Group></Select.Viewport></Select.Content></Select.Root>;',
    },
    {
      name: 'a Select with conditional and mapped items still holds an Item',
      code:
        I +
        'const a = <Select.Root><Select.Trigger /><Select.Content><Select.Viewport>{items.map((i) => <Select.Item key={i} value={i} />)}</Select.Viewport></Select.Content></Select.Root>;',
    },
    {
      name: 'a Select whose Root holds an unknown component is silent',
      code: I + 'const a = <Select.Root><Select.Trigger /><Options /></Select.Root>;',
    },
    {
      name: 'a Select whose Root forwards children is silent',
      code: I + 'const a = <Select.Root>{children}</Select.Root>;',
    },
    {
      name: 'a Select whose Root has a spread is silent',
      code: I + 'const a = <Select.Root {...props}><Select.Trigger /></Select.Root>;',
    },
    {
      name: 'a nested Select.Root is read on its own',
      code:
        I +
        `const a = <Select.Root><Select.Trigger /><Select.Content><Select.Viewport><Select.Item value="a" /></Select.Viewport></Select.Content></Select.Root>;`,
    },
    // Root props.
    {
      name: 'Select.Root with its own props',
      code:
        I + `const a = ${select(' value={v} onValueChange={set} name="fruit" required disabled')};`,
    },
    {
      name: 'the look props on Select.Trigger',
      code:
        I +
        `const a = ${select('', '<Select.Trigger variant="subtle" size="lg" radius="full" colorScheme="accent" />')};`,
    },
    {
      name: 'look props on another compound Root are not this rule',
      code: I + `const a = ${seg(' variant="outline" size="lg"')};`,
    },
    // Trigger asChild.
    {
      name: 'Trigger asChild onto a button',
      code:
        I +
        `const a = ${select('', '<Select.Trigger asChild><button>x</button></Select.Trigger>')};`,
    },
    {
      name: 'Trigger asChild onto a component is unknown',
      code: I + `const a = ${select('', '<Select.Trigger asChild><MyButton /></Select.Trigger>')};`,
    },
    {
      name: 'Trigger asChild onto a member expression is unknown',
      code:
        I + `const a = ${select('', '<Select.Trigger asChild><Ui.Button /></Select.Trigger>')};`,
    },
    {
      name: 'Trigger with asChild off may have any child',
      code:
        I + `const a = ${select('', '<Select.Trigger asChild={false}><div /></Select.Trigger>')};`,
    },
    {
      name: 'Trigger asChild with a later spread may override',
      code:
        I +
        `const a = ${select('', '<Select.Trigger asChild {...rest}><div /></Select.Trigger>')};`,
    },
    {
      name: 'Trigger asChild with two children is not one element',
      code:
        I + `const a = ${select('', '<Select.Trigger asChild><div /><div /></Select.Trigger>')};`,
    },
    // Items in the right Root.
    {
      name: 'a SegmentedControl.Item in its Root',
      code: I + `const a = ${seg()};`,
    },
    {
      name: 'a SegmentedControl.Item in its Root inside wrappers',
      code:
        I +
        'const a = <SegmentedControl.Root><div><SegmentedControl.Item value="a">A</SegmentedControl.Item></div></SegmentedControl.Root>;',
    },
    {
      name: 'an Item with no Root in the file is not provably misplaced',
      code: I + 'const a = <div><Select.Item value="a" /></div>;',
    },
    {
      name: 'a SegmentedControl.Item with no Root in the file',
      code: I + 'const a = <SegmentedControl.Item value="a">A</SegmentedControl.Item>;',
    },
    {
      name: 'an Item under an unknown component between it and the other compound is silent',
      code:
        I +
        'const a = <SegmentedControl.Root><Custom><Select.Item value="a" /></Custom></SegmentedControl.Root>;',
    },
    {
      name: 'a Select.Item in a Select inside a SegmentedControl item is in its own Root',
      code:
        I +
        `const a = <SegmentedControl.Root><SegmentedControl.Item value="a">${select()}</SegmentedControl.Item></SegmentedControl.Root>;`,
    },
    // Not from Panux.
    {
      name: 'a Select from another package is ignored',
      code: 'import { Select } from \'other-ui\'; const a = <Select.Root variant="x"><Select.Trigger asChild><div /></Select.Trigger></Select.Root>;',
    },
    // A Field with a Select and no other control.
    {
      name: 'a Select and a SegmentedControl in their own Fields',
      code:
        I +
        `const a = <><Field.Root><Field.Label>A</Field.Label>${select()}</Field.Root><Field.Root><Field.Label>B</Field.Label>${seg()}</Field.Root></>;`,
    },
    {
      name: 'a conditional second control is not certain',
      code:
        I +
        `const a = <Field.Root><Field.Label>A</Field.Label>${select()}{x && <Input />}</Field.Root>;`,
    },
    {
      name: 'a nested Field holds its own control',
      code: I + `const a = <Field.Root>${select()}<Field.Root>${seg()}</Field.Root></Field.Root>;`,
    },
  ],
  invalid: [
    // selectRootWithoutPart
    {
      name: 'a Select.Root with nothing in it',
      code: I + 'const a = <Select.Root />;',
      errors: [
        {
          messageId: 'selectRootWithoutPart',
          data: {
            name: 'Select.Root',
            missing: 'Select.Trigger, Select.Content, Select.Viewport and Select.Item',
          },
        },
      ],
    },
    {
      name: 'a Select.Root with no Trigger',
      code:
        I +
        'const a = <Select.Root><Select.Content><Select.Viewport><Select.Item value="a" /></Select.Viewport></Select.Content></Select.Root>;',
      errors: [
        {
          messageId: 'selectRootWithoutPart',
          data: { name: 'Select.Root', missing: 'Select.Trigger' },
        },
      ],
    },
    {
      name: 'a Select.Root with no Content',
      code: I + 'const a = <Select.Root><Select.Trigger /></Select.Root>;',
      errors: [
        {
          messageId: 'selectRootWithoutPart',
          data: {
            name: 'Select.Root',
            missing: 'Select.Content, Select.Viewport and Select.Item',
          },
        },
      ],
    },
    {
      name: 'a Select.Root with no Viewport',
      code:
        I +
        'const a = <Select.Root><Select.Trigger /><Select.Content><Select.Item value="a" /></Select.Content></Select.Root>;',
      errors: [
        {
          messageId: 'selectRootWithoutPart',
          data: { name: 'Select.Root', missing: 'Select.Viewport' },
        },
      ],
    },
    {
      name: 'a Select.Root with no Item',
      code:
        I +
        'const a = <Select.Root><Select.Trigger /><Select.Content><Select.Viewport /></Select.Content></Select.Root>;',
      errors: [
        {
          messageId: 'selectRootWithoutPart',
          data: { name: 'Select.Root', missing: 'Select.Item' },
        },
      ],
    },
    {
      name: 'the flat SelectRoot with no parts',
      code: IFLAT + 'const a = <SelectRoot><SelectTrigger /></SelectRoot>;',
      errors: [
        {
          messageId: 'selectRootWithoutPart',
          data: { name: 'SelectRoot', missing: 'Select.Content, Select.Viewport and Select.Item' },
        },
      ],
    },
    {
      name: 'a Select.Root in a Field with a Select nested in another Select is read on its own',
      code:
        I +
        'const a = <Select.Root><Select.Trigger /><Select.Content><Select.Viewport><Select.Item value="a" /><Select.Root><Select.Trigger /></Select.Root></Select.Viewport></Select.Content></Select.Root>;',
      errors: [{ messageId: 'selectRootWithoutPart' }],
    },
    // selectRootLookProp
    ...(['variant', 'size', 'radius', 'colorScheme'] as const).map((prop) => ({
      name: `${prop} on Select.Root`,
      code: I + `const a = ${select(` ${prop}="x"`)};`,
      errors: [{ messageId: 'selectRootLookProp' as const, data: { prop } }],
    })),
    {
      name: 'several look props on Select.Root are each reported',
      code: I + `const a = ${select(' variant="subtle" size="lg"')};`,
      errors: [{ messageId: 'selectRootLookProp' }, { messageId: 'selectRootLookProp' }],
    },
    {
      name: 'a look prop and a missing part are both reported',
      code: I + 'const a = <Select.Root size="lg"><Select.Trigger /></Select.Root>;',
      errors: [{ messageId: 'selectRootWithoutPart' }, { messageId: 'selectRootLookProp' }],
    },
    // selectTriggerAsChildNotButton
    {
      name: 'Trigger asChild onto a div',
      code: I + `const a = ${select('', '<Select.Trigger asChild><div>x</div></Select.Trigger>')};`,
      errors: [
        {
          messageId: 'selectTriggerAsChildNotButton',
          data: { name: 'Select.Trigger', actual: 'div' },
        },
      ],
    },
    {
      name: 'Trigger asChild onto an anchor',
      code:
        I +
        `const a = ${select('', '<Select.Trigger asChild={true}><a href="#">x</a></Select.Trigger>')};`,
      errors: [{ messageId: 'selectTriggerAsChildNotButton' }],
    },
    {
      name: 'Trigger asChild onto an input',
      code: I + `const a = ${select('', '<Select.Trigger asChild><input /></Select.Trigger>')};`,
      errors: [{ messageId: 'selectTriggerAsChildNotButton' }],
    },
    {
      name: 'the flat SelectTrigger asChild onto a span',
      code:
        IFLAT +
        'const a = <SelectRoot><SelectTrigger asChild><span /></SelectTrigger></SelectRoot>;',
      errors: [
        { messageId: 'selectRootWithoutPart' },
        {
          messageId: 'selectTriggerAsChildNotButton',
          data: { name: 'SelectTrigger', actual: 'span' },
        },
      ],
    },
    // itemOutsideRoot
    {
      name: 'a Select.Item inside a SegmentedControl.Root',
      code:
        I +
        'const a = <SegmentedControl.Root><Select.Item value="a">A</Select.Item></SegmentedControl.Root>;',
      errors: [
        {
          messageId: 'itemOutsideRoot',
          data: {
            name: 'Select.Item',
            other: 'SegmentedControl.Root',
            expected: 'Select.Root',
            match: 'SegmentedControl.Item',
          },
        },
      ],
    },
    {
      name: 'a SegmentedControl.Item inside a Select.Viewport',
      code:
        I +
        'const a = <Select.Root><Select.Trigger /><Select.Content><Select.Viewport><SegmentedControl.Item value="a">A</SegmentedControl.Item></Select.Viewport></Select.Content></Select.Root>;',
      errors: [
        { messageId: 'selectRootWithoutPart' },
        {
          messageId: 'itemOutsideRoot',
          data: {
            name: 'SegmentedControl.Item',
            other: 'Select.Viewport',
            expected: 'SegmentedControl.Root',
            match: 'Select.Item',
          },
        },
      ],
    },
    {
      name: 'a Select.Item in a wrapper inside a SegmentedControl.Root',
      code:
        I +
        'const a = <SegmentedControl.Root><div><Select.Item value="a" /></div></SegmentedControl.Root>;',
      errors: [{ messageId: 'itemOutsideRoot' }],
    },
    {
      name: 'the flat exports are judged too',
      code:
        IFLAT + 'const a = <SegmentedControlRoot><SelectItem value="a" /></SegmentedControlRoot>;',
      errors: [{ messageId: 'itemOutsideRoot' }],
    },
    // multipleControls with the new controls
    {
      name: 'a Select and an Input in one Field.Root',
      code:
        I + `const a = <Field.Root><Field.Label>A</Field.Label>${select()}<Input /></Field.Root>;`,
      errors: [{ messageId: 'multipleControls', data: { name: 'Input' } }],
    },
    {
      name: 'a Select and a SegmentedControl in one Field.Root',
      code:
        I + `const a = <Field.Root><Field.Label>A</Field.Label>${select()}${seg()}</Field.Root>;`,
      errors: [{ messageId: 'multipleControls', data: { name: 'SegmentedControl.Root' } }],
    },
  ],
});
