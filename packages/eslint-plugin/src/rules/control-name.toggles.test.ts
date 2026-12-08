import { controlName } from './control-name';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const I = "import { Checkbox, Field, Fieldset, Radio, Switch } from '@panux-ui/react';\n";

/** A Checkbox, Radio item or Switch with its parts. */
const cb = (inner: string, attrs = '') =>
  `<Checkbox.Root${attrs}><Checkbox.Input />${inner}<Checkbox.Control /></Checkbox.Root>`;
const sw = (inner: string, attrs = '') =>
  `<Switch.Root${attrs}><Switch.Input />${inner}<Switch.Control /></Switch.Root>`;
const ri = (inner: string, attrs = ' value="a"') =>
  `<Radio.Item${attrs}><Radio.Input />${inner}<Radio.Control /></Radio.Item>`;

createRuleTester().run('control-name (toggles)', asEslintRule(controlName), {
  valid: [
    // Named by its own label.
    {
      name: 'a checkbox with its own label',
      code: I + `const a = ${cb('<Checkbox.Label>Accept</Checkbox.Label>')};`,
    },
    {
      name: 'a switch with its own label',
      code: I + `const a = ${sw('<Switch.Label>Wi-Fi</Switch.Label>')};`,
    },
    {
      name: 'a radio item with its own label in a group',
      code: I + `const a = <Radio.Group>${ri('<Radio.Label>One</Radio.Label>')}</Radio.Group>;`,
    },
    {
      name: 'a label whose text is an expression',
      code: I + `const a = ${cb('<Checkbox.Label>{t}</Checkbox.Label>')};`,
    },
    {
      name: 'a label with a spread (may carry children)',
      code: I + `const a = ${cb('<Checkbox.Label {...p} />')};`,
    },
    {
      name: 'a label that is an asChild child',
      code: I + `const a = ${cb('<Checkbox.Label asChild><span>x</span></Checkbox.Label>')};`,
    },
    {
      name: 'one empty and one non-empty label',
      code: I + `const a = ${cb('<Checkbox.Label /><Checkbox.Label>Accept</Checkbox.Label>')};`,
    },
    // Named by the input.
    {
      name: 'aria-label on the input',
      code:
        I +
        `const a = <Switch.Root><Switch.Input aria-label="Wi-Fi" /><Switch.Control /></Switch.Root>;`,
    },
    {
      name: 'aria-labelledby on the input',
      code: I + `const a = <Checkbox.Root><Checkbox.Input aria-labelledby="x" /></Checkbox.Root>;`,
    },
    {
      name: 'a title on the input',
      code:
        I +
        `const a = <Radio.Group><Radio.Item value="a"><Radio.Input title="A" /></Radio.Item></Radio.Group>;`,
    },
    {
      name: 'an id on the input (an outside label may point at it)',
      code:
        I +
        `const a = <Radio.Group><Radio.Item value="a"><Radio.Input id="a" /></Radio.Item></Radio.Group>;`,
    },
    {
      name: 'a spread on the input',
      code: I + `const a = <Checkbox.Root><Checkbox.Input {...p} /></Checkbox.Root>;`,
    },
    // Named by the Field.
    {
      name: 'a single checkbox named by the Field.Label',
      code: I + `const a = <Field.Root><Field.Label>Accept</Field.Label>${cb('')}</Field.Root>;`,
    },
    {
      name: 'a single switch named by a Field.Label after it',
      code: I + `const a = <Field.Root>${sw('')}<Field.Label>Wi-Fi</Field.Label></Field.Root>;`,
    },
    // Silent: not provable.
    {
      name: 'a standalone single checkbox (a caller Field may name it)',
      code: I + `const a = ${cb('')};`,
    },
    { name: 'a standalone single switch', code: I + `const a = ${sw('')};` },
    {
      name: 'a root with a spread (may carry children)',
      code: I + `const a = <Checkbox.Root {...p}><Checkbox.Input /></Checkbox.Root>;`,
    },
    {
      name: 'a root with a children attribute',
      code: I + `const a = <Radio.Group><Radio.Item value="a" children={x} /></Radio.Group>;`,
    },
    {
      name: 'a root holding an unknown component',
      code:
        I +
        `const a = <Radio.Group><Radio.Item value="a"><Radio.Input /><Row /></Radio.Item></Radio.Group>;`,
    },
    {
      name: 'a root holding a child expression',
      code:
        I +
        `const a = <Radio.Group><Radio.Item value="a"><Radio.Input />{children}</Radio.Item></Radio.Group>;`,
    },
    {
      name: 'an asChild root (the child may be the label)',
      code:
        I +
        `const a = <Radio.Group><Radio.Item asChild value="a"><label><Radio.Input />One</label></Radio.Item></Radio.Group>;`,
    },
    {
      name: 'a toggle wrapped by a native label',
      code: I + `const a = <label>Accept {${cb('')}}</label>;`,
    },
    {
      name: 'an item wrapped by a native label inside the group',
      code:
        I +
        `const a = <Radio.Group><label>One <${'Radio.Item'} value="a"><Radio.Input /></Radio.Item></label></Radio.Group>;`,
    },
    {
      name: 'an item inside a component the rules do not know',
      code:
        I +
        `const a = <Radio.Group><Row><Radio.Item value="a"><Radio.Input /></Radio.Item></Row></Radio.Group>;`,
    },
    {
      name: 'a Field.Root that holds an unknown component (it may render the label)',
      code: I + `const a = <Field.Root><Header />${cb('')}</Field.Root>;`,
    },
    {
      name: 'a root with no Input (field-parts reports that)',
      code: I + `const a = <Switch.Root><Switch.Control /></Switch.Root>;`,
    },
    {
      name: 'a toggle not imported from @panux-ui/react',
      code: `import { Checkbox, Field } from './mine';\nconst a = <Field.Root><Checkbox.Root><Checkbox.Input /></Checkbox.Root></Field.Root>;`,
    },
    // Groups.
    {
      name: 'a Checkbox.Group named by the Field.Label',
      code:
        I +
        `const a = <Field.Root><Field.Label>Toppings</Field.Label><Checkbox.Group>${cb('<Checkbox.Label>Ham</Checkbox.Label>')}</Checkbox.Group></Field.Root>;`,
    },
    {
      name: 'a Radio.Group with aria-labelledby',
      code:
        I +
        `const a = <Field.Root><Radio.Group aria-labelledby="x">${ri('<Radio.Label>A</Radio.Label>')}</Radio.Group></Field.Root>;`,
    },
    {
      name: 'a group outside any Field (the caller may name it)',
      code: I + `const a = <Radio.Group>${ri('<Radio.Label>A</Radio.Label>')}</Radio.Group>;`,
    },
    {
      name: 'a group in a Fieldset (not a Field.Root)',
      code:
        I +
        `const a = <Fieldset.Root><Fieldset.Legend>Pick</Fieldset.Legend><Radio.Group>${ri('<Radio.Label>A</Radio.Label>')}</Radio.Group></Fieldset.Root>;`,
    },
    {
      name: 'a Field.Label inside a Fieldset inside the Field still names the group',
      code:
        I +
        `const a = <Field.Root><Fieldset.Root><Field.Label>Pick</Field.Label><Radio.Group>${ri('<Radio.Label>A</Radio.Label>')}</Radio.Group></Fieldset.Root></Field.Root>;`,
    },
    {
      name: 'flat exports and aliases resolve',
      code:
        `import { CheckboxRoot, CheckboxInput, CheckboxLabel } from '@panux-ui/react/checkbox';\n` +
        `const a = <CheckboxRoot><CheckboxInput /><CheckboxLabel>Accept</CheckboxLabel></CheckboxRoot>;`,
    },
    {
      name: 'a namespace import',
      code:
        `import * as P from '@panux-ui/react';\n` +
        `const a = <P.Radio.Group><P.Radio.Item value="a"><P.Radio.Input /><P.Radio.Label>A</P.Radio.Label></P.Radio.Item></P.Radio.Group>;`,
    },
  ],
  invalid: [
    {
      name: 'an item with no label in a Radio.Group',
      code: I + `const a = <Radio.Group>${ri('')}</Radio.Group>;`,
      errors: [
        {
          messageId: 'toggleWithoutName',
          data: {
            name: 'Radio.Item',
            kind: 'radio button',
            label: 'Radio.Label',
            input: 'Radio.Input',
          },
        },
      ],
    },
    {
      name: 'a Radio.Item the Field.Label cannot name (the Field names the group)',
      code:
        I +
        `const a = <Field.Root><Field.Label>Plan</Field.Label><Radio.Group>${ri('')}</Radio.Group></Field.Root>;`,
      errors: [{ messageId: 'toggleWithoutName' }],
    },
    {
      name: 'a Radio.Item in a Field with no Radio.Group in this file',
      code: I + `const a = <Field.Root><Field.Label>Plan</Field.Label>${ri('')}</Field.Root>;`,
      errors: [{ messageId: 'toggleWithoutName' }],
    },
    {
      name: 'a checkbox in a Checkbox.Group with no label (the Field.Label names the group)',
      code:
        I +
        `const a = <Field.Root><Field.Label>Toppings</Field.Label><Checkbox.Group>${cb('')}</Checkbox.Group></Field.Root>;`,
      errors: [
        {
          messageId: 'toggleWithoutName',
          data: {
            name: 'Checkbox.Root',
            kind: 'checkbox',
            label: 'Checkbox.Label',
            input: 'Checkbox.Input',
          },
        },
      ],
    },
    {
      name: 'a checkbox in a Checkbox.Group with no label and no Field',
      code: I + `const a = <Checkbox.Group>${cb('')}</Checkbox.Group>;`,
      errors: [{ messageId: 'toggleWithoutName' }],
    },
    {
      name: 'a single checkbox in a Field with no Field.Label',
      code:
        I +
        `const a = <Field.Root><Field.Description>Terms</Field.Description>${cb('')}</Field.Root>;`,
      errors: [{ messageId: 'toggleWithoutName' }],
    },
    {
      name: 'a single switch in a Field with no label at all',
      code: I + `const a = <Field.Root>${sw('')}</Field.Root>;`,
      errors: [
        {
          messageId: 'toggleWithoutName',
          data: {
            name: 'Switch.Root',
            kind: 'switch',
            label: 'Switch.Label',
            input: 'Switch.Input',
          },
        },
      ],
    },
    {
      name: 'a single checkbox in a Field whose Field.Label is empty',
      code: I + `const a = <Field.Root><Field.Label />${cb('')}</Field.Root>;`,
      errors: [{ messageId: 'emptyToggleLabel' }],
    },
    {
      name: 'a Field.Label that holds only the required indicator',
      code:
        I +
        `const a = <Field.Root required><Field.Label><span aria-hidden="true">*</span></Field.Label>${sw('')}</Field.Root>;`,
      errors: [{ messageId: 'emptyToggleLabel' }],
    },
    {
      name: 'an empty own label on an item',
      code: I + `const a = <Radio.Group>${ri('<Radio.Label />')}</Radio.Group>;`,
      errors: [
        {
          messageId: 'emptyToggleLabel',
          data: { name: 'Radio.Item', label: 'Radio.Label', input: 'Radio.Input' },
        },
      ],
    },
    {
      name: 'empty own label and empty Field.Label on a single switch',
      code:
        I +
        `const a = <Field.Root><Field.Label>{''}</Field.Label>${sw('<Switch.Label>{null}</Switch.Label>')}</Field.Root>;`,
      errors: [{ messageId: 'emptyToggleLabel' }],
    },
    {
      name: 'an aria-label on the Root does not name the input',
      code: I + `const a = <Radio.Group>${ri('', ' value="a" aria-label="One"')}</Radio.Group>;`,
      errors: [{ messageId: 'toggleWithoutName' }],
    },
    {
      name: 'an empty aria-label on the input counts as absent',
      code:
        I +
        `const a = <Radio.Group><Radio.Item value="a"><Radio.Input aria-label="" /></Radio.Item></Radio.Group>;`,
      errors: [{ messageId: 'toggleWithoutName' }],
    },
    {
      name: "a label in a nested Checkbox.Root is not this checkbox's",
      code:
        I +
        `const a = <Checkbox.Group><Checkbox.Root value="a"><Checkbox.Input /><Checkbox.Root value="b"><Checkbox.Input /><Checkbox.Label>B</Checkbox.Label></Checkbox.Root></Checkbox.Root></Checkbox.Group>;`,
      errors: [{ messageId: 'toggleWithoutName' }],
    },
    {
      name: 'a conditional label does not hide a missing one (none present)',
      code: I + `const a = <Radio.Group>${ri('{show && <span>x</span>}')}</Radio.Group>;`,
      errors: [{ messageId: 'toggleWithoutName' }],
    },
    {
      name: 'a Field.Root with a conditional non-empty label stays silent but an unrelated one is reported',
      code:
        I +
        `const a = <><Field.Root>{show && <Field.Label>A</Field.Label>}${sw('')}</Field.Root><Field.Root>${sw('')}</Field.Root></>;`,
      errors: [{ messageId: 'toggleWithoutName', line: 2 }],
    },
    // Groups of toggles in a Field.
    {
      name: 'a Radio.Group in a Field with no Field.Label',
      code:
        I +
        `const a = <Field.Root><Radio.Group>${ri('<Radio.Label>A</Radio.Label>')}</Radio.Group></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'Radio.Group' } }],
    },
    {
      name: 'a Checkbox.Group in a Field whose Field.Label is empty',
      code:
        I +
        `const a = <Field.Root><Field.Label /><Checkbox.Group>${cb('<Checkbox.Label>A</Checkbox.Label>')}</Checkbox.Group></Field.Root>;`,
      errors: [{ messageId: 'emptyFieldLabel', data: { name: 'Checkbox.Group' } }],
    },
    {
      name: 'a nested Field.Root: the inner group is judged by its own Root',
      code:
        I +
        `const a = <Field.Root><Field.Label>Outer</Field.Label><Field.Root><Radio.Group>${ri('<Radio.Label>A</Radio.Label>')}</Radio.Group></Field.Root></Field.Root>;`,
      errors: [{ messageId: 'fieldWithoutLabel' }],
    },
  ],
});
