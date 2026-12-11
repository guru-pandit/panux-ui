import { fieldParts } from './field-parts';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const I =
  "import { Checkbox, Field, Input, NativeSelect, NumberInput, Slider, Switch } from '@panux-ui/react';\n";

const ni = (rootAttrs = '', inner = '<NumberInput.Input />') =>
  `<NumberInput.Root${rootAttrs}>${inner}<NumberInput.Decrement /><NumberInput.Increment /></NumberInput.Root>`;
const sl = (rootAttrs = '', thumb = '<Slider.Thumb />') =>
  `<Slider.Root${rootAttrs}><Slider.Track><Slider.Range /></Slider.Track>${thumb}</Slider.Root>`;
const sw = '<Switch.Root><Switch.Input aria-label="x" /></Switch.Root>';

createRuleTester().run(
  'field-parts (NativeSelect, NumberInput, Slider)',
  asEslintRule(fieldParts),
  {
    valid: [
      // One control per Field.
      {
        name: 'one select, one NumberInput and one Slider, each in its own Field',
        code:
          I +
          `const a = <><Field.Root><Field.Label>A</Field.Label><NativeSelect /></Field.Root><Field.Root><Field.Label>B</Field.Label>${ni()}</Field.Root><Field.Root><Field.Label>C</Field.Label>${sl()}</Field.Root></>;`,
      },
      {
        name: 'a conditional second control is not certain',
        code:
          I +
          'const a = <Field.Root><Field.Label>A</Field.Label><NativeSelect />{x && <Input />}</Field.Root>;',
      },
      {
        name: 'a nested Field holds its own control',
        code:
          I +
          'const a = <Field.Root><NativeSelect /><Field.Root><Slider.Root><Slider.Thumb /></Slider.Root></Field.Root></Field.Root>;',
      },
      {
        name: 'two thumbs of one Slider are one control',
        code:
          I +
          'const a = <Field.Root><Slider.Root><Slider.Thumb /><Slider.Thumb /></Slider.Root></Field.Root>;',
      },
      {
        name: 'the steppers and the Input of one NumberInput are one control',
        code: I + `const a = <Field.Root>${ni()}</Field.Root>;`,
      },
      // Root parts.
      { name: 'a NumberInput with its Input', code: I + `const a = ${ni()};` },
      {
        name: 'a NumberInput with an Input in a wrapper element',
        code:
          I + 'const a = <NumberInput.Root><div><NumberInput.Input /></div></NumberInput.Root>;',
      },
      {
        name: 'a NumberInput with a conditional Input',
        code: I + 'const a = <NumberInput.Root>{x && <NumberInput.Input />}</NumberInput.Root>;',
      },
      { name: 'a Slider with its Thumb', code: I + `const a = ${sl()};` },
      {
        name: 'a Slider with its Thumbs from a map',
        code: I + 'const a = <Slider.Root>{v.map((x) => <Slider.Thumb key={x} />)}</Slider.Root>;',
      },
      {
        name: 'a Slider with a Thumb inside the Track',
        code:
          I + 'const a = <Slider.Root><Slider.Track><Slider.Thumb /></Slider.Track></Slider.Root>;',
      },
      {
        name: 'a NumberInput Root with a component the rules do not know',
        code: I + 'const a = <NumberInput.Root><Wrapped /></NumberInput.Root>;',
      },
      {
        name: 'a NumberInput Root with a child expression',
        code: I + 'const a = <NumberInput.Root>{children}</NumberInput.Root>;',
      },
      {
        name: 'a Slider Root with a spread child',
        code: I + 'const a = <Slider.Root>{...kids}</Slider.Root>;',
      },
      {
        name: 'a Slider Root with a spread attribute',
        code: I + 'const a = <Slider.Root {...p} />;',
      },
      {
        name: 'a Slider Root with a children attribute',
        code: I + 'const a = <Slider.Root children={x} />;',
      },
      {
        name: 'a Slider Root with dangerouslySetInnerHTML',
        code: I + 'const a = <Slider.Root dangerouslySetInnerHTML={h} />;',
      },
      {
        name: 'the Input of a nested NumberInput does not count for the outer one (outer has its own)',
        code: I + `const a = <NumberInput.Root><NumberInput.Input /></NumberInput.Root>;`,
      },
      // Look props: on the Input, and not on the other parts.
      {
        name: 'look props on NumberInput.Input',
        code:
          I +
          `const a = ${ni('', '<NumberInput.Input variant="subtle" size="lg" radius="full" colorScheme="neutral" />')};`,
      },
      {
        name: 'a spread on NumberInput.Root (opaque)',
        code: I + `const a = ${ni(' {...p}')};`,
      },
      {
        name: 'other props on NumberInput.Root',
        code: I + `const a = ${ni(' min={0} max={9} step={1} name="q" disabled')};`,
      },
      {
        name: 'size on Slider.Root (it has a size axis)',
        code: I + `const a = ${sl(' size="lg" radius="full" colorScheme="neutral"')};`,
      },
      { name: 'variant on Input', code: I + 'const a = <Input variant="subtle" size="lg" />;' },
      {
        name: 'size on a stepper',
        code:
          I +
          'const a = <NumberInput.Root><NumberInput.Input /><NumberInput.Increment size="sm" /></NumberInput.Root>;',
      },
      // NativeSelect asChild.
      {
        name: 'a select asChild onto a select',
        code: I + 'const a = <NativeSelect asChild><select><option /></select></NativeSelect>;',
      },
      {
        name: 'a select asChild onto a component (unknown)',
        code: I + 'const a = <NativeSelect asChild><MySelect /></NativeSelect>;',
      },
      {
        name: 'a select asChild onto a member expression',
        code: I + 'const a = <NativeSelect asChild><Lib.Select /></NativeSelect>;',
      },
      {
        name: 'a select asChild onto a hyphenated element',
        code: I + 'const a = <NativeSelect asChild><my-select /></NativeSelect>;',
      },
      {
        name: 'a select asChild with two children (not provable)',
        code: I + 'const a = <NativeSelect asChild><div /><select /></NativeSelect>;',
      },
      {
        name: 'a select asChild with an expression child',
        code: I + 'const a = <NativeSelect asChild>{child}</NativeSelect>;',
      },
      {
        name: 'a select asChild with a spread after it (may override)',
        code: I + 'const a = <NativeSelect asChild {...p}><div /></NativeSelect>;',
      },
      {
        name: 'a select without asChild and with options',
        code: I + 'const a = <NativeSelect><option>a</option></NativeSelect>;',
      },
      {
        name: 'a select asChild={false} with a div child (the child is just an option holder)',
        code: I + 'const a = <NativeSelect asChild={false}><div /></NativeSelect>;',
      },
      // Slider.Thumb asChild.
      {
        name: 'a Thumb asChild onto a span',
        code:
          I + 'const a = <Slider.Root><Slider.Thumb asChild><span /></Slider.Thumb></Slider.Root>;',
      },
      {
        name: 'a Thumb asChild onto a component',
        code:
          I + 'const a = <Slider.Root><Slider.Thumb asChild><Knob /></Slider.Thumb></Slider.Root>;',
      },
      {
        name: 'a Thumb asChild with a spread after it',
        code:
          I +
          'const a = <Slider.Root><Slider.Thumb asChild {...p}><img /></Slider.Thumb></Slider.Root>;',
      },
      {
        name: 'a Thumb with no asChild and an img inside it',
        code: I + 'const a = <Slider.Root><Slider.Thumb><img /></Slider.Thumb></Slider.Root>;',
      },
      // htmlFor.
      {
        name: 'a plain label with htmlFor',
        code: I + 'const a = <label htmlFor="x">A</label>;',
      },
      {
        name: 'a Field.Label without htmlFor next to a select',
        code:
          I + 'const a = <Field.Root><Field.Label>A</Field.Label><NativeSelect /></Field.Root>;',
      },
      // Not Panux.
      {
        name: 'local components with the same names',
        code: 'function NativeSelect() { return null; }\nconst Slider = { Root: 0 };\nconst a = <><NativeSelect asChild><div /></NativeSelect><Slider.Root /></>;',
      },
      {
        name: 'imports from another package',
        code: 'import { NativeSelect, NumberInput } from \'other-ui\';\nconst a = <><NativeSelect asChild><div /></NativeSelect><NumberInput.Root size="lg" /></>;',
      },
      {
        name: 'a type-only import',
        code: 'import type { NumberInput } from \'@panux-ui/react\';\nconst a = <NumberInput.Root size="lg" />;',
      },
    ],
    invalid: [
      // multipleControls.
      {
        name: 'a select and an Input in one Field',
        code: I + 'const a = <Field.Root><NativeSelect /><Input /></Field.Root>;',
        errors: [{ messageId: 'multipleControls', data: { name: 'Input' } }],
      },
      {
        name: 'two selects in one Field',
        code: I + 'const a = <Field.Root><NativeSelect /><NativeSelect /></Field.Root>;',
        errors: [{ messageId: 'multipleControls', data: { name: 'NativeSelect' } }],
      },
      {
        name: 'a NumberInput and a Slider in one Field',
        code: I + `const a = <Field.Root>${ni()}${sl()}</Field.Root>;`,
        errors: [{ messageId: 'multipleControls', data: { name: 'Slider.Root' } }],
      },
      {
        name: 'a Switch and a NumberInput in one Field',
        code: I + `const a = <Field.Root>${sw}${ni()}</Field.Root>;`,
        errors: [{ messageId: 'multipleControls', data: { name: 'NumberInput.Root' } }],
      },
      {
        name: 'a select and a Slider in a fieldset-less wrapper element',
        code:
          I + `const a = <Field.Root><div><NativeSelect /></div><div>${sl()}</div></Field.Root>;`,
        errors: [{ messageId: 'multipleControls' }],
      },
      {
        name: 'two NumberInputs in one Field (the second is reported once)',
        code: I + `const a = <Field.Root>${ni()}${ni()}</Field.Root>;`,
        errors: [{ messageId: 'multipleControls' }],
      },
      // valueControlWithoutPart.
      {
        name: 'a NumberInput with no Input',
        code: I + 'const a = <NumberInput.Root><NumberInput.Increment /></NumberInput.Root>;',
        errors: [
          {
            messageId: 'valueControlWithoutPart',
            data: { name: 'NumberInput.Root', part: 'NumberInput.Input', what: 'text field' },
          },
        ],
      },
      {
        name: 'a self-closing NumberInput',
        code: I + 'const a = <NumberInput.Root />;',
        errors: [{ messageId: 'valueControlWithoutPart' }],
      },
      {
        name: 'a Slider with no Thumb',
        code:
          I + 'const a = <Slider.Root><Slider.Track><Slider.Range /></Slider.Track></Slider.Root>;',
        errors: [
          {
            messageId: 'valueControlWithoutPart',
            data: { name: 'Slider.Root', part: 'Slider.Thumb', what: 'thumb to drag' },
          },
        ],
      },
      {
        name: 'a self-closing Slider',
        code: I + 'const a = <Slider.Root />;',
        errors: [{ messageId: 'valueControlWithoutPart' }],
      },
      {
        name: 'a Slider whose only Thumb is in a nested Slider',
        code:
          I +
          'const a = <Slider.Root><Slider.Track /><Slider.Root><Slider.Thumb /></Slider.Root></Slider.Root>;',
        errors: [{ messageId: 'valueControlWithoutPart' }],
      },
      {
        name: 'a Slider whose Thumb is in a nested Field.Root',
        code: I + 'const a = <Slider.Root><Field.Root><Slider.Thumb /></Field.Root></Slider.Root>;',
        errors: [{ messageId: 'valueControlWithoutPart' }],
      },
      {
        name: 'a NumberInput whose Input is a NumberInput.Increment lookalike (an unknown part is not the Input)',
        code: I + 'const a = <NumberInput.Root><NumberInput.Decrement /></NumberInput.Root>;',
        errors: [{ messageId: 'valueControlWithoutPart' }],
      },
      {
        name: 'a Slider with a Thumb of another compound in it',
        code: I + 'const a = <Slider.Root><Switch.Thumb /></Slider.Root>;',
        errors: [{ messageId: 'valueControlWithoutPart' }],
      },
      // Look props on NumberInput.Root.
      {
        name: 'variant on NumberInput.Root',
        code: I + `const a = ${ni(' variant="subtle"')};`,
        errors: [{ messageId: 'numberInputRootLookProp', data: { prop: 'variant' } }],
      },
      {
        name: 'size, radius and colorScheme on NumberInput.Root (one report each)',
        code: I + `const a = ${ni(' size="lg" radius="full" colorScheme="danger"')};`,
        errors: [
          { messageId: 'numberInputRootLookProp', data: { prop: 'size' } },
          { messageId: 'numberInputRootLookProp', data: { prop: 'radius' } },
          { messageId: 'numberInputRootLookProp', data: { prop: 'colorScheme' } },
        ],
      },
      {
        name: 'a look prop with an expression value',
        code: I + `const a = ${ni(' size={s}')};`,
        errors: [{ messageId: 'numberInputRootLookProp' }],
      },
      {
        name: 'a look prop on a NumberInput.Root that also has no Input',
        code: I + 'const a = <NumberInput.Root size="lg" />;',
        errors: [
          { messageId: 'valueControlWithoutPart' },
          { messageId: 'numberInputRootLookProp' },
        ],
      },
      {
        name: 'a look prop on an asChild NumberInput.Root',
        code: I + `const a = ${ni(' asChild size="lg"')};`,
        errors: [{ messageId: 'numberInputRootLookProp' }],
      },
      {
        name: 'a look prop before a spread still reports',
        code: I + `const a = ${ni(' size="lg" {...p}')};`,
        errors: [{ messageId: 'numberInputRootLookProp' }],
      },
      {
        name: 'a look prop on the aliased and flat NumberInput Roots',
        code: 'import { NumberInput as N, NumberInputRoot, NumberInputInput } from \'@panux-ui/react\';\nconst a = <N.Root radius="full"><N.Input /></N.Root>;\nconst b = <NumberInputRoot colorScheme="danger"><NumberInputInput /></NumberInputRoot>;',
        errors: [
          { messageId: 'numberInputRootLookProp' },
          { messageId: 'numberInputRootLookProp' },
        ],
      },
      // NativeSelect asChild.
      {
        name: 'a select asChild onto a div',
        code: I + 'const a = <NativeSelect asChild><div /></NativeSelect>;',
        errors: [
          {
            messageId: 'nativeSelectAsChildNotSelect',
            data: { name: 'NativeSelect', actual: 'div' },
          },
        ],
      },
      {
        name: 'a select asChild={true} onto an input',
        code: I + 'const a = <NativeSelect asChild={true}><input /></NativeSelect>;',
        errors: [
          {
            messageId: 'nativeSelectAsChildNotSelect',
            data: { name: 'NativeSelect', actual: 'input' },
          },
        ],
      },
      {
        name: 'a select asChild onto a ul with whitespace around it',
        code: I + 'const a = <NativeSelect asChild>\n  <ul><li /></ul>\n</NativeSelect>;',
        errors: [
          {
            messageId: 'nativeSelectAsChildNotSelect',
            data: { name: 'NativeSelect', actual: 'ul' },
          },
        ],
      },
      {
        name: 'an aliased and a namespace NativeSelect asChild onto a span',
        code: "import { NativeSelect as Pick } from '@panux-ui/react';\nimport * as P from '@panux-ui/react';\nconst a = <Pick asChild><span /></Pick>;\nconst b = <P.NativeSelect asChild><span /></P.NativeSelect>;",
        errors: [
          { messageId: 'nativeSelectAsChildNotSelect', data: { name: 'Pick', actual: 'span' } },
          {
            messageId: 'nativeSelectAsChildNotSelect',
            data: { name: 'P.NativeSelect', actual: 'span' },
          },
        ],
      },
      // Slider.Thumb asChild.
      {
        name: 'a Thumb asChild onto an img',
        code:
          I + 'const a = <Slider.Root><Slider.Thumb asChild><img /></Slider.Thumb></Slider.Root>;',
        errors: [
          {
            messageId: 'asChildTagMismatch',
            data: { name: 'Slider.Thumb', expected: 'div', actual: 'img' },
          },
        ],
      },
      {
        name: 'a Thumb asChild onto an input',
        code:
          I +
          'const a = <Slider.Root><Slider.Thumb asChild><input /></Slider.Thumb></Slider.Root>;',
        errors: [
          {
            messageId: 'asChildTagMismatch',
            data: { name: 'Slider.Thumb', expected: 'div', actual: 'input' },
          },
        ],
      },
      {
        name: 'a flat SliderThumb asChild onto a br',
        code: "import { SliderRoot, SliderThumb } from '@panux-ui/react';\nconst a = <SliderRoot><SliderThumb asChild={true}><br /></SliderThumb></SliderRoot>;",
        errors: [
          {
            messageId: 'asChildTagMismatch',
            data: { name: 'SliderThumb', expected: 'div', actual: 'br' },
          },
        ],
      },
      // htmlFor on a Field.Label whose control the Field already points it at.
      {
        name: 'htmlFor on the Field.Label of a select',
        code:
          I +
          'const a = <Field.Root><Field.Label htmlFor="p">A</Field.Label><NativeSelect /></Field.Root>;',
        errors: [{ messageId: 'labelHtmlFor' }],
      },
      {
        name: 'htmlFor on the Field.Label of a NumberInput',
        code:
          I + `const a = <Field.Root><Field.Label htmlFor="q">A</Field.Label>${ni()}</Field.Root>;`,
        errors: [{ messageId: 'labelHtmlFor' }],
      },
      {
        name: 'htmlFor on the Field.Label of a Slider',
        code:
          I + `const a = <Field.Root><Field.Label htmlFor="v">A</Field.Label>${sl()}</Field.Root>;`,
        errors: [{ messageId: 'labelHtmlFor' }],
      },
      {
        name: 'htmlFor on the child of an asChild Field.Label of a select',
        code:
          I +
          'const a = <Field.Root><Field.Label asChild><label htmlFor="p">A</label></Field.Label><NativeSelect /></Field.Root>;',
        errors: [{ messageId: 'labelHtmlFor' }],
      },
    ],
  },
);
