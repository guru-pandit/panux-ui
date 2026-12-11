import { controlName } from './control-name';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const I = "import { Field, NativeSelect, NumberInput, Slider } from '@panux-ui/react';\n";

/** A NumberInput and a Slider with the parts a real one has. */
const ni = (inputAttrs = '', rootAttrs = '') =>
  `<NumberInput.Root${rootAttrs}><NumberInput.Input${inputAttrs} /><NumberInput.Decrement /><NumberInput.Increment /></NumberInput.Root>`;
const sl = (thumbAttrs = '', rootAttrs = '') =>
  `<Slider.Root${rootAttrs}><Slider.Track><Slider.Range /></Slider.Track><Slider.Thumb${thumbAttrs} /></Slider.Root>`;
const field = (inner: string, label = '') => `const a = <Field.Root>${label}${inner}</Field.Root>;`;
const L = '<Field.Label>Name</Field.Label>';

createRuleTester().run(
  'control-name (NativeSelect, NumberInput, Slider)',
  asEslintRule(controlName),
  {
    valid: [
      // Named by the Field label.
      { name: 'a select with a Field.Label', code: I + field('<NativeSelect />', L) },
      { name: 'a NumberInput with a Field.Label', code: I + field(ni(), L) },
      { name: 'a Slider with a Field.Label', code: I + field(sl(), L) },
      // Named on the control.
      { name: 'a select with aria-label', code: I + field('<NativeSelect aria-label="Plan" />') },
      {
        name: 'a select with aria-labelledby',
        code: I + field('<NativeSelect aria-labelledby="x" />'),
      },
      { name: 'a select with a title', code: I + field('<NativeSelect title="Plan" />') },
      {
        name: 'a select with an id (a label elsewhere may point at it)',
        code: I + field('<NativeSelect id="p" />'),
      },
      {
        name: 'a NumberInput whose Input has aria-label',
        code: I + field(ni(' aria-label="Qty"')),
      },
      {
        name: 'a NumberInput whose Input has aria-labelledby',
        code: I + field(ni(' aria-labelledby="x"')),
      },
      {
        name: 'a NumberInput whose Root has aria-label',
        code: I + field(ni('', ' aria-label="Qty"')),
      },
      { name: 'a Slider whose Thumb has aria-label', code: I + field(sl(' aria-label="Volume"')) },
      {
        name: 'a Slider whose Thumb has aria-labelledby',
        code: I + field(sl(' aria-labelledby="x"')),
      },
      {
        name: 'a Slider whose Root has aria-labelledby',
        code: I + field(sl('', ' aria-labelledby="x"')),
      },
      // Spreads, asChild, ids.
      { name: 'a select with a spread', code: I + field('<NativeSelect {...p} />') },
      {
        name: 'a select with asChild',
        code: I + field('<NativeSelect asChild><select /></NativeSelect>'),
      },
      { name: 'a NumberInput Root with a spread', code: I + field(ni('', ' {...p}')) },
      { name: 'a NumberInput Input with a spread', code: I + field(ni(' {...p}')) },
      { name: 'a NumberInput Input with asChild', code: I + field(ni(' asChild')) },
      { name: 'a NumberInput Input with an id', code: I + field(ni(' id="q"')) },
      { name: 'a NumberInput Root with asChild', code: I + field(ni('', ' asChild')) },
      { name: 'a Slider Root with a spread', code: I + field(sl('', ' {...p}')) },
      { name: 'a Slider Thumb with a spread', code: I + field(sl(' {...p}')) },
      { name: 'a Slider Thumb with an id', code: I + field(sl(' id="v"')) },
      { name: 'a Slider Root with asChild', code: I + field(sl('', ' asChild')) },
      // Unknown descendants: they may render the Input, the Thumb or a name.
      {
        name: 'a NumberInput holding a component the rules do not know',
        code: I + field('<NumberInput.Root><Wrapped /></NumberInput.Root>'),
      },
      {
        name: 'a NumberInput with a child expression',
        code: I + field('<NumberInput.Root>{children}</NumberInput.Root>'),
      },
      {
        name: 'a Slider holding a component the rules do not know',
        code: I + field('<Slider.Root><Slider.Track /><Thumbs /></Slider.Root>'),
      },
      {
        name: 'a Slider with a children attribute',
        code: I + field('<Slider.Root children={x} />'),
      },
      // Range sliders: the thumb count is a runtime value.
      {
        name: 'a Slider with two thumbs',
        code:
          I + field('<Slider.Root><Slider.Track /><Slider.Thumb /><Slider.Thumb /></Slider.Root>'),
      },
      {
        name: 'a Slider with its thumbs from a map',
        code:
          I +
          field(
            '<Slider.Root><Slider.Track />{values.map((v, i) => <Slider.Thumb key={i} />)}</Slider.Root>',
          ),
      },
      {
        name: 'a Slider with its thumbs from a block-body map',
        code:
          I + field('<Slider.Root>{values.map((v) => { return <Slider.Thumb />; })}</Slider.Root>'),
      },
      {
        name: 'a Slider with a conditional thumb',
        code: I + field('<Slider.Root>{two && <Slider.Thumb />}</Slider.Root>'),
      },
      {
        name: 'a Slider with a two-number defaultValue',
        code: I + field(sl('', ' defaultValue={[20, 80]}')),
      },
      {
        name: 'a Slider with a two-number controlled value',
        code: I + field(sl('', ' value={[20, 80]}')),
      },
      // Where the Field does not say.
      { name: 'a select outside any Field', code: I + 'const a = <NativeSelect />;' },
      { name: 'a NumberInput outside any Field', code: I + `const a = ${ni()};` },
      { name: 'a Slider outside any Field', code: I + `const a = ${sl()};` },
      {
        name: 'a select in a Field with an unknown component (it may render the label)',
        code: I + 'const a = <Field.Root><Wrapped /><NativeSelect /></Field.Root>;',
      },
      {
        name: 'a select wrapped by a native label',
        code: I + 'const a = <Field.Root><label>Plan <NativeSelect /></label></Field.Root>;',
      },
      {
        name: 'a NumberInput wrapped by a native label',
        code: I + `const a = <Field.Root><label>Qty ${ni()}</label></Field.Root>;`,
      },
      {
        name: 'a select in a nested Field that has a label',
        code:
          I +
          'const a = <Field.Root><Field.Root><Field.Label>A</Field.Label><NativeSelect /></Field.Root></Field.Root>;',
      },
      {
        name: 'a Field.Label whose text is an expression',
        code: I + field('<NativeSelect />', '<Field.Label>{t}</Field.Label>'),
      },
      {
        name: 'an asChild Field.Label (it names by aria-labelledby)',
        code: I + field('<NativeSelect />', '<Field.Label asChild><span>x</span></Field.Label>'),
      },
      // Not Panux.
      {
        name: 'local components with the same names',
        code: 'function NativeSelect() { return null; }\nconst NumberInput = { Root: 0 };\nconst a = <Field.Root><NativeSelect /></Field.Root>;',
      },
      {
        name: 'a type-only import',
        code: "import type { NativeSelect } from '@panux-ui/react';\nconst a = <Field.Root><NativeSelect /></Field.Root>;",
      },
      {
        name: 'imports from another package',
        code: "import { NativeSelect, Field } from 'other-ui';\nconst a = <Field.Root><NativeSelect /></Field.Root>;",
      },
      // An unknown part of the compound.
      {
        name: 'an unknown part of NumberInput',
        code: I + 'const a = <Field.Root><NumberInput.Wheel /></Field.Root>;',
      },
    ],
    invalid: [
      {
        name: 'a select with no Field.Label',
        code: I + field('<NativeSelect />'),
        errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'NativeSelect' } }],
      },
      {
        name: 'a select with a placeholder and no label',
        code:
          I +
          field('<NativeSelect placeholder="Pick" />', '<Field.Description>d</Field.Description>'),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a select with only an empty Field.Label',
        code: I + field('<NativeSelect />', '<Field.Label />'),
        errors: [{ messageId: 'emptyFieldLabel', data: { name: 'NativeSelect' } }],
      },
      {
        name: 'a select with a label of only an aria-hidden required star',
        code:
          I +
          field('<NativeSelect />', '<Field.Label><span aria-hidden="true">*</span></Field.Label>'),
        errors: [{ messageId: 'emptyFieldLabel' }],
      },
      {
        name: 'a select with empty aria-label',
        code: I + field('<NativeSelect aria-label="" />'),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a select with asChild provably off',
        code: I + field('<NativeSelect asChild={false} />'),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a select inside intrinsic elements',
        code: I + field('<div><NativeSelect /></div>'),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a NumberInput with no Field.Label',
        code: I + field(ni()),
        errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'NumberInput.Root' } }],
      },
      {
        name: 'a NumberInput with an empty Field.Label',
        code: I + field(ni(), '<Field.Label>{""}</Field.Label>'),
        errors: [{ messageId: 'emptyFieldLabel', data: { name: 'NumberInput.Root' } }],
      },
      {
        name: 'a NumberInput without steppers',
        code: I + field('<NumberInput.Root><NumberInput.Input /></NumberInput.Root>'),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a NumberInput with its Input in a wrapper element',
        code: I + field('<NumberInput.Root><div><NumberInput.Input /></div></NumberInput.Root>'),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a NumberInput with asChild provably off on the Root and the Input',
        code: I + field(ni(' asChild={false}', ' asChild={false}')),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a Slider with no Field.Label',
        code: I + field(sl()),
        errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'Slider.Root' } }],
      },
      {
        name: 'a Slider with an empty Field.Label',
        code: I + field(sl(), '<Field.Label> </Field.Label>'),
        errors: [{ messageId: 'emptyFieldLabel', data: { name: 'Slider.Root' } }],
      },
      {
        name: 'a Slider with a one-number defaultValue',
        code: I + field(sl('', ' defaultValue={[20]}')),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a Slider with a thumb and no Track',
        code: I + field('<Slider.Root><Slider.Thumb /></Slider.Root>'),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a Slider whose Thumb sits in a Track',
        code: I + field('<Slider.Root><Slider.Track><Slider.Thumb /></Slider.Track></Slider.Root>'),
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      // Import forms: aliases, flat exports, namespace and subpath imports.
      {
        name: 'an aliased NativeSelect',
        code: "import { Field, NativeSelect as Pick } from '@panux-ui/react';\nconst a = <Field.Root><Pick /></Field.Root>;",
        errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'Pick' } }],
      },
      {
        name: 'the namespace import',
        code: "import * as P from '@panux-ui/react';\nconst a = <P.Field.Root><P.NativeSelect /><P.Field.Description>d</P.Field.Description></P.Field.Root>;",
        errors: [{ messageId: 'fieldWithoutLabel', data: { name: 'P.NativeSelect' } }],
      },
      {
        name: 'the flat exports of NumberInput and Slider',
        code: "import { FieldRoot, NumberInputRoot, NumberInputInput, SliderRoot, SliderThumb } from '@panux-ui/react';\nconst a = <FieldRoot><NumberInputRoot><NumberInputInput /></NumberInputRoot></FieldRoot>;\nconst b = <FieldRoot><SliderRoot><SliderThumb /></SliderRoot></FieldRoot>;",
        errors: [{ messageId: 'fieldWithoutLabel' }, { messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'an aliased compound and a namespace import of the parts',
        code: "import { NumberInput as N, Slider as S } from '@panux-ui/react';\nimport { Field } from '@panux-ui/react/field';\nconst a = <Field.Root><N.Root><N.Input /></N.Root></Field.Root>;\nconst b = <Field.Root><S.Root><S.Thumb /></S.Root></Field.Root>;",
        errors: [{ messageId: 'fieldWithoutLabel' }, { messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'the subpath imports',
        code: "import { NativeSelect } from '@panux-ui/react/native-select';\nimport { Field } from '@panux-ui/react/field';\nconst a = <Field.Root><NativeSelect /></Field.Root>;",
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
      {
        name: 'a label in a nested Field does not name the outer control',
        code:
          I +
          'const a = <Field.Root><Field.Root><Field.Label>x</Field.Label><NativeSelect aria-label="y" /></Field.Root><NativeSelect /></Field.Root>;',
        errors: [{ messageId: 'fieldWithoutLabel' }],
      },
    ],
  },
);
