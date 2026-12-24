import { iconButtonLabel } from './icon-button-label';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

/**
 * FB1 (Alert): `panux/icon-button-label` also judges `Alert.CloseButton` and the flat
 * `AlertCloseButton`. Like `IconButton` and `CloseButton` the accessible name is the required `label`
 * prop, so the three label message ids apply; it is not a plain `Button`, so the icon-only
 * judgements do not.
 */
const AL = "import { Alert } from '@panux-ui/react';\n";
const ALF = "import { AlertCloseButton } from '@panux-ui/react';\n";

createRuleTester().run('icon-button-label (Alert.CloseButton)', asEslintRule(iconButtonLabel), {
  valid: [
    {
      name: 'Alert.CloseButton with a label',
      code: AL + `const a = <Alert.CloseButton label="Dismiss" />;`,
    },
    {
      name: 'Alert.CloseButton with a label and a callback',
      code: AL + `const a = <Alert.CloseButton label="Dismiss" onDismiss={close} />;`,
    },
    {
      name: 'Alert.CloseButton with a spread that may carry the label',
      code: AL + `const a = <Alert.CloseButton {...props} />;`,
    },
    {
      name: 'Alert.CloseButton with a label the rule cannot read (a variable)',
      code: AL + `const a = <Alert.CloseButton label={text} />;`,
    },
    {
      name: 'Alert.CloseButton with a conditional label is unknown',
      code: AL + `const a = <Alert.CloseButton label={cond ? 'Dismiss' : ''} />;`,
    },
    {
      name: 'Alert.CloseButton with a spread after an empty label may override it',
      code: AL + `const a = <Alert.CloseButton label="" {...props} />;`,
    },
    {
      name: 'the flat AlertCloseButton with a label',
      code: ALF + `const a = <AlertCloseButton label="Dismiss" />;`,
    },
    {
      name: 'a namespace import reaching P.Alert.CloseButton with a label',
      code: `import * as P from '@panux-ui/react'; const a = <P.Alert.CloseButton label="Dismiss" />;`,
    },
    {
      name: 'a subpath import with a label',
      code: `import { Alert, AlertCloseButton } from '@panux-ui/react/alert'; const a = <><Alert.CloseButton label="x" /><AlertCloseButton label="y" /></>;`,
    },
    {
      name: 'the other Alert parts are not judged',
      code:
        AL +
        `const a = <Alert.Root><Alert.Icon /><Alert.Title /><Alert.Description /></Alert.Root>;`,
    },
    {
      name: 'an Alert.CloseButton.Extra member path is not the close button',
      code: AL + `const a = <Alert.CloseButton.Extra />;`,
    },
    {
      name: 'the bare Alert is not the close button',
      code: AL + `const a = <Alert />;`,
    },
    {
      name: 'a close button from another package is ignored',
      code: `import { Alert } from 'other-ui'; const a = <Alert.CloseButton />;`,
    },
    {
      name: 'a local AlertCloseButton is ignored',
      code: `const AlertCloseButton = (p: object) => <button {...p} />; const a = <AlertCloseButton />;`,
    },
    {
      name: 'a type-only import is ignored',
      code: `import type { Alert } from '@panux-ui/react'; const a = <Alert.CloseButton />;`,
    },
    {
      name: 'a shadowing local Alert is ignored',
      code: AL + `function f(Alert: any) { return <Alert.CloseButton />; }`,
    },
    {
      name: 'an Alert.CloseButton with asChild and a label (the child is the button)',
      code:
        AL +
        `const a = <Alert.CloseButton asChild label="Dismiss"><a href="#x">x</a></Alert.CloseButton>;`,
    },
  ],
  invalid: [
    {
      name: 'an Alert.CloseButton with no label',
      code: AL + `const a = <Alert.CloseButton />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'Alert.CloseButton' } }],
    },
    {
      name: 'an Alert.CloseButton with other props and no label',
      code: AL + `const a = <Alert.CloseButton onDismiss={close} className="x" />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'Alert.CloseButton' } }],
    },
    {
      name: 'an Alert.CloseButton with an aria-label instead of the label',
      code: AL + `const a = <Alert.CloseButton aria-label="Dismiss" />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'Alert.CloseButton' } }],
    },
    {
      name: 'an Alert.CloseButton with an empty label',
      code: AL + `const a = <Alert.CloseButton label="" />;`,
      errors: [{ messageId: 'emptyLabel', data: { name: 'Alert.CloseButton' } }],
    },
    {
      name: 'an Alert.CloseButton with a whitespace label in an expression',
      code: AL + `const a = <Alert.CloseButton label={'  '} />;`,
      errors: [{ messageId: 'emptyLabel', data: { name: 'Alert.CloseButton' } }],
    },
    {
      name: 'an Alert.CloseButton with a bare label attribute',
      code: AL + `const a = <Alert.CloseButton label />;`,
      errors: [
        { messageId: 'labelNotText', data: { name: 'Alert.CloseButton', kind: 'a boolean' } },
      ],
    },
    {
      name: 'an Alert.CloseButton with label={null}',
      code: AL + `const a = <Alert.CloseButton label={null} />;`,
      errors: [{ messageId: 'labelNotText', data: { name: 'Alert.CloseButton', kind: 'null' } }],
    },
    {
      name: 'the flat AlertCloseButton with no label',
      code: ALF + `const a = <AlertCloseButton />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'AlertCloseButton' } }],
    },
    {
      name: 'the flat AlertCloseButton with an empty label',
      code: ALF + `const a = <AlertCloseButton label="" />;`,
      errors: [{ messageId: 'emptyLabel', data: { name: 'AlertCloseButton' } }],
    },
    {
      name: 'an aliased import of the flat AlertCloseButton',
      code: `import { AlertCloseButton as Dismiss } from '@panux-ui/react'; const a = <Dismiss />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'Dismiss' } }],
    },
    {
      name: 'an aliased Alert namespace',
      code: `import { Alert as A } from '@panux-ui/react'; const a = <A.CloseButton />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'A.CloseButton' } }],
    },
    {
      name: 'a namespace import reaching P.Alert.CloseButton',
      code: `import * as P from '@panux-ui/react'; const a = <P.Alert.CloseButton />;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'P.Alert.CloseButton' } }],
    },
    {
      name: 'a subpath import of Alert and AlertCloseButton',
      code: `import { Alert, AlertCloseButton } from '@panux-ui/react/alert'; const a = <><Alert.CloseButton /><AlertCloseButton label="" /></>;`,
      errors: [
        { messageId: 'missingLabel', data: { name: 'Alert.CloseButton' } },
        { messageId: 'emptyLabel', data: { name: 'AlertCloseButton' } },
      ],
    },
    {
      name: 'a nested close button inside a full Alert, beside a named one',
      code:
        AL +
        `const a = <Alert.Root><Alert.Icon /><Alert.Title>T</Alert.Title><Alert.CloseButton /></Alert.Root>;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'Alert.CloseButton' } }],
    },
    {
      name: 'an Alert.CloseButton with asChild and no label (the label is still the name)',
      code: AL + `const a = <Alert.CloseButton asChild><a href="#x">x</a></Alert.CloseButton>;`,
      errors: [{ messageId: 'missingLabel', data: { name: 'Alert.CloseButton' } }],
    },
  ],
});
