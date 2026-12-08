import { fieldParts } from './field-parts';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const I = "import { Checkbox, Field, Input, Radio, Switch } from '@panux-ui/react';\n";

const cb = (inner = '', attrs = '') =>
  `<Checkbox.Root${attrs}><Checkbox.Input />${inner}<Checkbox.Control /></Checkbox.Root>`;
const sw = (inner = '', attrs = '') =>
  `<Switch.Root${attrs}><Switch.Input />${inner}<Switch.Control /></Switch.Root>`;
const ri = (value: string | undefined, inner = '') =>
  `<Radio.Item${value === undefined ? '' : ` value="${value}"`}><Radio.Input />${inner}</Radio.Item>`;

createRuleTester().run('field-parts (toggles)', asEslintRule(fieldParts), {
  valid: [
    {
      name: 'a Radio.Item with the same value inside a Checkbox.Group is another compound, not a repeat',
      code: I + `const a = <Checkbox.Group>${cb('', ' value="a"')}${ri('a')}</Checkbox.Group>;`,
    },
    {
      name: 'a Checkbox.Root defaulting to on inside a Radio.Group does not repeat the radio value on',
      code: I + `const a = <Radio.Group>${ri('on')}${cb()}</Radio.Group>;`,
    },
    // Controls in a Field.
    {
      name: 'one single checkbox in a Field',
      code: I + `const a = <Field.Root><Field.Label>A</Field.Label>${cb()}</Field.Root>;`,
    },
    {
      name: 'a Checkbox.Group is one control, however many items it holds',
      code:
        I +
        `const a = <Field.Root><Field.Label>A</Field.Label><Checkbox.Group>${cb('', ' value="a"')}${cb('', ' value="b"')}</Checkbox.Group></Field.Root>;`,
    },
    {
      name: 'a Radio.Group is one control, however many items it holds',
      code:
        I + `const a = <Field.Root><Radio.Group>${ri('a')}${ri('b')}</Radio.Group></Field.Root>;`,
    },
    {
      name: 'two checkboxes where one is conditional (not certain)',
      code: I + `const a = <Field.Root>${cb()}{x && ${cb()}}</Field.Root>;`,
    },
    {
      name: 'a checkbox in each of two Fields',
      code: I + `const a = <><Field.Root>${cb()}</Field.Root><Field.Root>${sw()}</Field.Root></>;`,
    },
    // Input part.
    { name: 'a root with an Input', code: I + `const a = ${cb()};` },
    {
      name: 'a root with a spread (the Input may come from it)',
      code: I + `const a = <Switch.Root {...p}><Switch.Control /></Switch.Root>;`,
    },
    {
      name: 'a root with an unknown component inside',
      code: I + `const a = <Switch.Root><Row /></Switch.Root>;`,
    },
    {
      name: 'a root with a child expression',
      code: I + `const a = <Radio.Item value="a">{children}</Radio.Item>;`,
    },
    {
      name: 'an Input wrapped in an intrinsic element',
      code: I + `const a = <Switch.Root><div><Switch.Input /></div></Switch.Root>;`,
    },
    // Labels.
    { name: 'one own label', code: I + `const a = ${cb('<Checkbox.Label>A</Checkbox.Label>')};` },
    {
      name: 'a single checkbox with its own label and no Field.Label',
      code: I + `const a = <Field.Root>${cb('<Checkbox.Label>A</Checkbox.Label>')}</Field.Root>;`,
    },
    {
      name: 'a Field.Label and an item label of a Radio.Group (the Field names the group)',
      code:
        I +
        `const a = <Field.Root><Field.Label>Plan</Field.Label><Radio.Group>${ri('a', '<Radio.Label>A</Radio.Label>')}</Radio.Group></Field.Root>;`,
    },
    {
      name: 'a Field.Label and an item label of a Checkbox.Group',
      code:
        I +
        `const a = <Field.Root><Field.Label>Toppings</Field.Label><Checkbox.Group>${cb('<Checkbox.Label>Ham</Checkbox.Label>', ' value="ham"')}</Checkbox.Group></Field.Root>;`,
    },
    {
      name: 'a conditional Field.Label is not certain',
      code:
        I +
        `const a = <Field.Root>{x && <Field.Label>A</Field.Label>}${cb('<Checkbox.Label>A</Checkbox.Label>')}</Field.Root>;`,
    },
    {
      name: 'an asChild Field.Label (aria-labelledby, not a native label)',
      code:
        I +
        `const a = <Field.Root><Field.Label asChild><span>A</span></Field.Label>${cb('<Checkbox.Label>A</Checkbox.Label>')}</Field.Root>;`,
    },
    {
      name: 'an asChild own label next to a Field.Label',
      code:
        I +
        `const a = <Field.Root><Field.Label>A</Field.Label>${cb('<Checkbox.Label asChild><span>A</span></Checkbox.Label>')}</Field.Root>;`,
    },
    {
      name: 'a conditional own label next to a Field.Label',
      code:
        I +
        `const a = <Field.Root><Field.Label>A</Field.Label>${cb('{x && <Checkbox.Label>A</Checkbox.Label>}')}</Field.Root>;`,
    },
    {
      name: 'a single checkbox inside an unknown component in a Field (it may be a group)',
      code:
        I +
        `const a = <Field.Root><Field.Label>A</Field.Label><Row>${cb('<Checkbox.Label>A</Checkbox.Label>')}</Row></Field.Root>;`,
    },
    {
      name: 'labels of two different toggles',
      code:
        I +
        `const a = <>${cb('<Checkbox.Label>A</Checkbox.Label>')}${sw('<Switch.Label>B</Switch.Label>')}</>;`,
    },
    // htmlFor and asChild.
    { name: 'an htmlFor on a plain label', code: I + `const a = <label htmlFor="x">A</label>;` },
    {
      name: 'an asChild label onto a span',
      code: I + `const a = ${cb('<Checkbox.Label asChild><span>A</span></Checkbox.Label>')};`,
    },
    {
      name: 'a Root with asChild onto a span',
      code: I + `const a = <Switch.Root asChild><span><Switch.Input /></span></Switch.Root>;`,
    },
    {
      name: 'an asChild with a spread after it (may override)',
      code: I + `const a = <Switch.Root asChild {...p}><input /></Switch.Root>;`,
    },
    // Duplicate values.
    {
      name: 'distinct radio values',
      code: I + `const a = <Radio.Group>${ri('a')}${ri('b')}</Radio.Group>;`,
    },
    {
      name: 'distinct checkbox values',
      code:
        I +
        `const a = <Checkbox.Group>${cb('', ' value="a"')}${cb('', ' value="b"')}</Checkbox.Group>;`,
    },
    {
      name: 'a variable value is not provable',
      code:
        I +
        `const a = <Radio.Group>${ri('a')}<Radio.Item value={v}><Radio.Input /></Radio.Item></Radio.Group>;`,
    },
    {
      name: 'two radio items without a static value',
      code: I + `const a = <Radio.Group>${ri(undefined)}${ri(undefined)}</Radio.Group>;`,
    },
    {
      name: 'the same value in a conditional item',
      code: I + `const a = <Radio.Group>${ri('a')}{x && ${ri('a')}}</Radio.Group>;`,
    },
    {
      name: 'items in a mapped list are not counted (values come from the data)',
      code: I + `const a = <Radio.Group>{xs.map((x) => ${ri('a')})}</Radio.Group>;`,
    },
    {
      name: 'the same value in two different groups',
      code:
        I +
        `const a = <><Radio.Group>${ri('a')}</Radio.Group><Radio.Group>${ri('a')}</Radio.Group></>;`,
    },
    {
      name: 'the same value in a nested group',
      code:
        I +
        `const a = <Checkbox.Group>${cb('', ' value="a"')}<Checkbox.Group>${cb('', ' value="a"')}</Checkbox.Group></Checkbox.Group>;`,
    },
    {
      name: 'a checkbox with a spread may carry any value',
      code:
        I +
        `const a = <Checkbox.Group>${cb()}<Checkbox.Root {...p}><Checkbox.Input /></Checkbox.Root></Checkbox.Group>;`,
    },
    {
      name: 'a toggle that is not imported from @panux-ui/react',
      code: `import { Checkbox } from './mine';\nconst a = <Checkbox.Root><Checkbox.Label>A</Checkbox.Label><Checkbox.Label>B</Checkbox.Label></Checkbox.Root>;`,
    },
  ],
  invalid: [
    // multipleControls with toggles.
    {
      name: 'two single checkboxes in one Field',
      code: I + `const a = <Field.Root><Field.Label>A</Field.Label>${cb()}${cb()}</Field.Root>;`,
      errors: [{ messageId: 'multipleControls' }],
    },
    {
      name: 'an Input and a Switch in one Field',
      code: I + `const a = <Field.Root><Input />${sw()}</Field.Root>;`,
      errors: [{ messageId: 'multipleControls' }],
    },
    {
      name: 'a Checkbox.Group and a Radio.Group in one Field',
      code:
        I +
        `const a = <Field.Root><Checkbox.Group>${cb('', ' value="a"')}</Checkbox.Group><Radio.Group>${ri('a')}</Radio.Group></Field.Root>;`,
      errors: [{ messageId: 'multipleControls' }],
    },
    // toggleWithoutInput.
    {
      name: 'a Checkbox.Root with no Input',
      code: I + `const a = <Checkbox.Root><Checkbox.Control /></Checkbox.Root>;`,
      errors: [{ messageId: 'toggleWithoutInput' }],
    },
    {
      name: 'a Radio.Item with no Input',
      code:
        I +
        `const a = <Radio.Group><Radio.Item value="a"><Radio.Label>A</Radio.Label></Radio.Item></Radio.Group>;`,
      errors: [{ messageId: 'toggleWithoutInput' }],
    },
    {
      name: "a Switch.Root that holds only another toggle's Input",
      code: I + `const a = <Switch.Root><Checkbox.Input /></Switch.Root>;`,
      errors: [{ messageId: 'toggleWithoutInput' }],
    },
    {
      name: 'an empty self-closing Switch.Root',
      code: I + `const a = <Switch.Root />;`,
      errors: [{ messageId: 'toggleWithoutInput' }],
    },
    // Two labels.
    {
      name: 'two own labels on one checkbox',
      code:
        I +
        `const a = ${cb('<Checkbox.Label>A</Checkbox.Label><Checkbox.Label>B</Checkbox.Label>')};`,
      errors: [{ messageId: 'toggleLabelTwice' }],
    },
    {
      name: 'two own labels on one radio item, one wrapped in a div',
      code:
        I +
        `const a = <Radio.Group>${ri('a', '<Radio.Label>A</Radio.Label><div><Radio.Label>B</Radio.Label></div>')}</Radio.Group>;`,
      errors: [{ messageId: 'toggleLabelTwice' }],
    },
    {
      name: 'a Field.Label and the own label of a single checkbox',
      code:
        I +
        `const a = <Field.Root><Field.Label>A</Field.Label>${cb('<Checkbox.Label>A</Checkbox.Label>')}</Field.Root>;`,
      errors: [{ messageId: 'toggleLabelTwice' }],
    },
    {
      name: 'a Field.Label after the single switch and its own label',
      code:
        I +
        `const a = <Field.Root>${sw('<Switch.Label>A</Switch.Label>')}<Field.Label>A</Field.Label></Field.Root>;`,
      errors: [{ messageId: 'toggleLabelTwice' }],
    },
    {
      name: 'the label of a switch in an intrinsic wrapper inside the Field',
      code:
        I +
        `const a = <Field.Root><Field.Label>A</Field.Label><div>${sw('<Switch.Label>A</Switch.Label>')}</div></Field.Root>;`,
      errors: [{ messageId: 'toggleLabelTwice' }],
    },
    // htmlFor.
    {
      name: 'htmlFor on a Checkbox.Label',
      code: I + `const a = ${cb('<Checkbox.Label htmlFor="x">A</Checkbox.Label>')};`,
      errors: [{ messageId: 'toggleLabelHtmlFor' }],
    },
    {
      name: 'htmlFor on the child of an asChild Switch.Label',
      code:
        I + `const a = ${sw('<Switch.Label asChild><label htmlFor="x">A</label></Switch.Label>')};`,
      errors: [{ messageId: 'toggleLabelHtmlFor' }],
    },
    {
      name: 'htmlFor on a Radio.Label',
      code:
        I +
        `const a = <Radio.Group>${ri('a', '<Radio.Label htmlFor="x">A</Radio.Label>')}</Radio.Group>;`,
      errors: [{ messageId: 'toggleLabelHtmlFor' }],
    },
    // asChild tag.
    {
      name: 'a Checkbox.Label asChild onto an input',
      code: I + `const a = ${cb('<Checkbox.Label asChild><input /></Checkbox.Label>')};`,
      errors: [{ messageId: 'asChildTagMismatch' }],
    },
    {
      name: 'a Switch.Root asChild onto an img',
      code: I + `const a = <Switch.Root asChild><img /></Switch.Root>;`,
      // The img cannot hold an Input either, so the Root is reported for both.
      errors: [{ messageId: 'toggleWithoutInput' }, { messageId: 'asChildTagMismatch' }],
    },
    {
      name: 'a Radio.Group asChild onto a br',
      code: I + `const a = <Radio.Group asChild={true}><br /></Radio.Group>;`,
      errors: [{ messageId: 'asChildTagMismatch' }],
    },
    // Duplicate values.
    {
      name: 'two radio items with the same value',
      code: I + `const a = <Radio.Group>${ri('a')}${ri('a')}</Radio.Group>;`,
      errors: [{ messageId: 'duplicateItemValue' }],
    },
    {
      name: 'two checkboxes with no value (both on)',
      code: I + `const a = <Checkbox.Group>${cb()}${cb()}</Checkbox.Group>;`,
      errors: [{ messageId: 'duplicateItemValue' }],
    },
    {
      name: 'an explicit on and an absent value',
      code: I + `const a = <Checkbox.Group>${cb('', ' value="on"')}${cb()}</Checkbox.Group>;`,
      errors: [{ messageId: 'duplicateItemValue' }],
    },
    {
      name: 'three items with one repeated value are reported once per repeat',
      code:
        I +
        `const a = <Radio.Group>${ri('a')}${ri('b')}<div>${ri('a')}</div>${ri('a')}</Radio.Group>;`,
      errors: [{ messageId: 'duplicateItemValue' }, { messageId: 'duplicateItemValue' }],
    },
  ],
});
