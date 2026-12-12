import { iconButtonLabel } from './icon-button-label';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const SC = "import { SegmentedControl } from '@panux-ui/react';\n";
const SCF = "import { SegmentedControlItem } from '@panux-ui/react';\n";
const ICON = '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M0 0" /></svg>';
const item = (attrs: string, inner: string) =>
  `const a = <SegmentedControl.Item value="a"${attrs}>${inner}</SegmentedControl.Item>;`;

createRuleTester().run('icon-button-label (SegmentedControl.Item)', asEslintRule(iconButtonLabel), {
  valid: [
    { name: 'a segment with text', code: SC + item('', 'Grid') },
    { name: 'a segment with an icon and text', code: SC + item('', `${ICON} Grid`) },
    { name: 'an icon segment with aria-label', code: SC + item(' aria-label="Grid"', ICON) },
    {
      name: 'an icon segment with aria-labelledby',
      code: SC + item(' aria-labelledby="grid-name"', ICON),
    },
    {
      name: 'an icon segment with a spread that may carry the name',
      code: SC + item(' {...props}', ICON),
    },
    {
      name: 'an icon segment with asChild (the child is the segment)',
      code: SC + item(' asChild', ICON),
    },
    {
      name: 'an icon segment with a children attribute',
      code: SC + item(' children={x}', ICON),
    },
    {
      name: 'an icon segment whose svg has a title with content',
      code: SC + item('', '<svg><title>Grid</title></svg>'),
    },
    {
      name: 'an icon segment whose svg has an aria-label',
      code: SC + item('', '<svg aria-label="Grid" />'),
    },
    {
      name: 'an icon segment whose icon is a component (unknown)',
      code: SC + item('', '<GridIcon />'),
    },
    {
      name: 'a segment whose child is an expression (unknown)',
      code: SC + item('', '{label}'),
    },
    {
      name: 'a SegmentedControl.Root is not judged',
      code: SC + 'const a = <SegmentedControl.Root />;',
    },
    {
      name: 'a SegmentedControl.Item.Extra member path is not an Item',
      code: SC + 'const a = <SegmentedControl.Item.Extra />;',
    },
    {
      name: 'an Item from another package is ignored',
      code: `import { SegmentedControl } from 'other-ui'; const a = <SegmentedControl.Item>${ICON}</SegmentedControl.Item>;`,
    },
    {
      name: 'a local SegmentedControlItem is ignored',
      code: `const SegmentedControlItem = (p: object) => <span {...p} />; const a = <SegmentedControlItem />;`,
    },
    {
      name: 'a type-only import is not a binding',
      code: `import type { SegmentedControl } from '@panux-ui/react'; const a = <SegmentedControl.Item />;`,
    },
  ],
  invalid: [
    {
      name: 'an icon-only segment with no name',
      code: SC + item('', ICON),
      errors: [{ messageId: 'iconOnlySegmentNoName', data: { name: 'SegmentedControl.Item' } }],
    },
    {
      name: 'a segment with no children at all',
      code: SC + 'const a = <SegmentedControl.Item value="a" />;',
      errors: [{ messageId: 'iconOnlySegmentNoName' }],
    },
    {
      name: 'an icon segment with an empty aria-label',
      code: SC + item(' aria-label=""', ICON),
      errors: [{ messageId: 'iconOnlySegmentNoName' }],
    },
    {
      name: 'an icon segment with only a title is still unnamed (the title is on the span, not the radio)',
      code: SC + item(' title="Grid"', ICON),
      errors: [{ messageId: 'iconOnlySegmentNoName' }],
    },
    {
      name: 'an icon segment whose svg has an empty title',
      code: SC + item('', '<svg><title /><path d="M0 0" /></svg>'),
      errors: [{ messageId: 'iconOnlySegmentNoName' }],
    },
    {
      name: 'an icon segment with blank children around the svg',
      code: SC + item('', `{' '}${ICON}{''}`),
      errors: [{ messageId: 'iconOnlySegmentNoName' }],
    },
    {
      name: 'an icon segment with asChild explicitly off',
      code: SC + item(' asChild={false}', ICON),
      errors: [{ messageId: 'iconOnlySegmentNoName' }],
    },
    {
      name: 'the flat SegmentedControlItem',
      code: SCF + `const a = <SegmentedControlItem value="a">${ICON}</SegmentedControlItem>;`,
      errors: [{ messageId: 'iconOnlySegmentNoName', data: { name: 'SegmentedControlItem' } }],
    },
    {
      name: 'a namespace import is resolved',
      code:
        "import * as P from '@panux-ui/react';\n" +
        `const a = <P.SegmentedControl.Item value="a">${ICON}</P.SegmentedControl.Item>;`,
      errors: [{ messageId: 'iconOnlySegmentNoName', data: { name: 'P.SegmentedControl.Item' } }],
    },
    {
      name: 'a subpath import is resolved',
      code:
        "import { SegmentedControl } from '@panux-ui/react/segmented-control';\n" + item('', ICON),
      errors: [{ messageId: 'iconOnlySegmentNoName' }],
    },
    {
      name: 'two icon segments are reported separately',
      code:
        SC +
        `const a = <SegmentedControl.Root aria-label="View"><SegmentedControl.Item value="a">${ICON}</SegmentedControl.Item><SegmentedControl.Item value="b" aria-label="List">${ICON}</SegmentedControl.Item><SegmentedControl.Item value="c">${ICON}</SegmentedControl.Item></SegmentedControl.Root>;`,
      errors: [{ messageId: 'iconOnlySegmentNoName' }, { messageId: 'iconOnlySegmentNoName' }],
    },
  ],
});
