import { iconButtonLabel } from './icon-button-label';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

/**
 * Family review (B1) adversarial pins for `panux/icon-button-label`. Each case
 * records a DECISION about what is provable from one file. The rule's policy is
 * to report only provable misuse, so every "unknown" shape below is silent, even
 * where a stricter rule could report (those are named false negatives, kept
 * silent on purpose).
 */
const IB = "import { IconButton } from '@panux-ui/react';\n";
const CB = "import { CloseButton } from '@panux-ui/react';\n";
const BT = "import { Button } from '@panux-ui/react';\n";

createRuleTester().run('icon-button-label (adversarial)', asEslintRule(iconButtonLabel), {
  valid: [
    // label values that are not provably an empty string and not certainly non-text.
    {
      name: 'label={undefined} where undefined is a local binding is unknown',
      code: IB + `const f = (undefined: string) => <IconButton label={undefined} />;`,
    },
    {
      name: 'label={undefined} where undefined is a local const in an enclosing scope is unknown',
      code: IB + `function f() { const undefined = 'x'; return <IconButton label={undefined} />; }`,
    },
    {
      name: 'label={void 0} is unknown (not a literal or the identifier)',
      code: IB + `const a = <IconButton label={void 0} />;`,
    },
    {
      name: 'label={0} before a spread may be overridden',
      code: IB + `const a = <IconButton label={0} {...p} />;`,
    },
    {
      name: 'label={x + ""} is unknown',
      code: IB + `const a = <IconButton label={x + ''} />;`,
    },
    {
      name: 'label={`${x}`} is unknown',
      code: IB + 'const a = <IconButton label={`${x}`} />;',
    },
    {
      name: 'a label given twice: the last one wins and it is fine',
      code: IB + `const a = <IconButton label="" label="Close" />;`,
    },
    {
      name: 'a spread before a good label is fine',
      code: IB + `const a = <IconButton {...p} label="Close" />;`,
    },
    {
      name: 'a spread after an empty label may override it',
      code: CB + `const a = <CloseButton label="" {...p} />;`,
    },
    // Resolution.
    {
      name: 'a shadowing parameter named IconButton is not Panux',
      code: IB + `function f(IconButton: any) { return <IconButton />; }`,
    },
    {
      name: 'a shadowing local const in an inner scope is not Panux',
      code: IB + `function f() { const IconButton = x; return <IconButton />; }`,
    },
    {
      name: 'a re-export alone is silent',
      code: `export { IconButton } from '@panux-ui/react';`,
    },
    { name: 'an export-star is silent', code: `export * from '@panux-ui/react';` },
    {
      name: 'a member path below the component is not the component',
      code: IB + `const a = <IconButton.Foo />;`,
    },
    {
      name: 'a namespace import with an unknown member is silent',
      code: `import * as P from '@panux-ui/react'; const a = <P.Text />;`,
    },
    {
      name: 'a namespace import of another package is ignored',
      code: `import * as P from 'other'; const a = <P.IconButton />;`,
    },
    {
      name: 'a type-only namespace import is not a value',
      code: `import type * as P from '@panux-ui/react'; const a = <P.IconButton />;`,
    },
    // Button naming.
    {
      name: 'an aria-label that is a variable is silent (presence counts when the value is unknown)',
      code: BT + `const a = <Button aria-label={label}><svg /></Button>;`,
    },
    {
      name: 'an aria-labelledby that is a template with an expression is silent',
      code: BT + 'const a = <Button aria-labelledby={`${id}`}><svg /></Button>;',
    },
    {
      name: 'an svg with an aria-label counts as named',
      code: BT + `const a = <Button><svg aria-label="Save" /></Button>;`,
    },
    {
      name: 'an svg with a title that has text is named',
      code: BT + `const a = <Button><svg><title>Save</title></svg></Button>;`,
    },
    {
      name: 'an svg with a title that holds an expression is possibly named',
      code: BT + `const a = <Button><svg><title>{label}</title></svg></Button>;`,
    },
    {
      name: 'an svg whose use element pulls in a title is unknown',
      code: BT + `const a = <Button><svg><use href="#icon" /></svg></Button>;`,
    },
    {
      name: 'a {name} expression next to an svg is a second, unknown child',
      code: BT + `const a = <Button>{name}<svg /></Button>;`,
    },
    { name: 'two svgs are unknown', code: BT + `const a = <Button><svg /><svg /></Button>;` },
    {
      name: 'an svg inside a fragment is unknown',
      code: BT + `const a = <Button><><svg /></></Button>;`,
    },
    {
      name: 'a Button with a children attribute is unknown',
      code: BT + `const a = <Button children="x" />;`,
    },
    {
      name: 'a Button with dangerouslySetInnerHTML is unknown',
      code: BT + `const a = <Button dangerouslySetInnerHTML={{ __html: 'x' }} />;`,
    },
    {
      name: 'a spread before the svg is unknown',
      code: BT + `const a = <Button {...p}><svg /></Button>;`,
    },
    {
      name: 'a named Button in a map callback is fine',
      code: BT + `const a = xs.map((x) => <Button key={x} aria-label={x}><svg /></Button>);`,
    },
    {
      name: 'asChild={cond} is unknown',
      code: BT + `const a = <Button asChild={cond}><svg /></Button>;`,
    },
    {
      name: 'a Button whose svg child holds text is named',
      code: BT + `const a = <Button><svg>Save</svg></Button>;`,
    },
    {
      name: 'an empty foreignObject inside an svg may carry a name, so it is unknown',
      code: BT + `const a = <Button><svg><foreignObject /></svg></Button>;`,
    },
    {
      name: 'an empty text element inside an svg may carry a name, so it is unknown',
      code: BT + `const a = <Button><svg><text /></svg></Button>;`,
    },
    {
      name: 'an svg with a nested component is unknown',
      code: BT + `const a = <Button><svg><Path /></svg></Button>;`,
    },
  ],
  invalid: [
    {
      name: 'label={undefined} with the global undefined: not text',
      code: IB + `const a = <IconButton label={undefined} />;`,
      errors: [{ messageId: 'labelNotText' }],
    },
    {
      name: 'label={null}: not text',
      code: IB + `const a = <IconButton label={null} />;`,
      errors: [{ messageId: 'labelNotText' }],
    },
    {
      name: 'label={0}: not text',
      code: IB + `const a = <IconButton label={0} />;`,
      errors: [{ messageId: 'labelNotText' }],
    },
    {
      name: 'a boolean attribute `label` (JSX true): not text',
      code: IB + `const a = <IconButton label />;`,
      errors: [{ messageId: 'labelNotText' }],
    },
    {
      name: 'aria-label="" on a Button names nothing (the value is checked, not only its presence)',
      code: BT + `const a = <Button aria-label=""><svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'aria-labelledby="" on a Button names nothing',
      code: BT + `const a = <Button aria-labelledby=""><svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'an svg with an EMPTY title element names nothing',
      code: BT + `const a = <Button><svg><title></title></svg></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: '{" "} next to an svg is whitespace, so the svg is the only child',
      code: BT + `const a = <Button>{' '}<svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'IconButton in a conditional branch',
      code: IB + `const a = cond ? <IconButton /> : null;`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'IconButton in a logical expression',
      code: IB + `const a = cond && <IconButton />;`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'IconButton in a map callback',
      code: IB + `const a = xs.map((x) => <IconButton key={x} />);`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'IconButton returned from a helper',
      code: IB + `function make() { return <IconButton onAction={f} />; }`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'IconButton passed as a call argument',
      code: IB + `register(<IconButton />);`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'IconButton as an attribute value',
      code: IB + `const a = <Foo icon={<IconButton />} />;`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'a nested IconButton inside a labelled IconButton is reported on its own',
      code: IB + `const a = <IconButton label="x"><IconButton /></IconButton>;`,
      errors: [{ messageId: 'missingLabel' }],
    },
    {
      name: 'the last of two label attributes wins, and it is empty',
      code: IB + `const a = <IconButton label="Close" label="" />;`,
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'a satisfies wrapper around an empty string',
      code: IB + `const a = <IconButton label={'' satisfies string} />;`,
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'an as-const wrapper around a whitespace string',
      code: CB + `const a = <CloseButton label={'  ' as const} />;`,
      errors: [{ messageId: 'emptyLabel' }],
    },
    {
      name: 'a Button with an svg that has aria-hidden and role img but no name',
      code: BT + `const a = <Button>\n  <svg aria-hidden="true" role="img" />\n</Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button with a path-only svg in a map callback',
      code: BT + `const a = xs.map((x) => <Button key={x}><svg><path d="M0" /></svg></Button>);`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button with a defs and linearGradient svg and no text',
      code: BT + `const a = <Button><svg><defs><linearGradient id="g" /></defs></svg></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a Button with a JSX comment child and an svg',
      code: BT + `const a = <Button>{/* icon */}<svg /></Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
    {
      name: 'a namespace-imported Button',
      code: `import * as P from '@panux-ui/react'; const a = <P.Button><svg /></P.Button>;`,
      errors: [{ messageId: 'iconOnlyButtonNoName' }],
    },
  ],
});
