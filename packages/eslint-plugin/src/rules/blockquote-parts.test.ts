import { blockquoteParts } from './blockquote-parts';
import { asEslintRule, createRuleTester } from '../testing/ruleTester';

const BQ = "import { Blockquote } from '@panux-ui/react';\n";

createRuleTester().run('blockquote-parts', asEslintRule(blockquoteParts), {
  valid: [
    // Correct usage, in either order.
    {
      name: 'a Root with Content and Caption',
      code:
        BQ +
        `const a = (
          <Blockquote.Root>
            <Blockquote.Content>Quote</Blockquote.Content>
            <Blockquote.Caption>Author</Blockquote.Caption>
          </Blockquote.Root>
        );`,
    },
    {
      name: 'Caption before Content',
      code:
        BQ +
        `const a = <Blockquote.Root><Blockquote.Caption>A</Blockquote.Caption><Blockquote.Content>Q</Blockquote.Content></Blockquote.Root>;`,
    },
    // Import shapes.
    {
      name: 'an aliased named import',
      code: `import { Blockquote as Quote } from '@panux-ui/react';
        const a = <Quote.Root><Quote.Content>Q</Quote.Content><Quote.Caption>A</Quote.Caption></Quote.Root>;`,
    },
    {
      name: 'the flat part exports, aliased',
      code: `import { BlockquoteRoot as R, BlockquoteCaption, BlockquoteContent } from '@panux-ui/react';
        const a = <R><BlockquoteContent>Q</BlockquoteContent><BlockquoteCaption>A</BlockquoteCaption></R>;`,
    },
    {
      name: 'a namespace import',
      code: `import * as P from '@panux-ui/react';
        const a = <P.Blockquote.Root><P.Blockquote.Caption>A</P.Blockquote.Caption></P.Blockquote.Root>;
        const b = <P.BlockquoteRoot><P.BlockquoteCaption>A</P.BlockquoteCaption></P.BlockquoteRoot>;`,
    },
    {
      name: 'a subpath import',
      code: `import { Blockquote } from '@panux-ui/react/blockquote';
        const a = <Blockquote.Root><Blockquote.Caption>A</Blockquote.Caption></Blockquote.Root>;`,
    },
    // Not Panux.
    {
      name: 'a local component named Blockquote is ignored',
      code: `const Blockquote = { Caption: (p: object) => <i {...p} /> };
        const a = <div><Blockquote.Caption /></div>;`,
    },
    {
      name: 'a Blockquote imported from another package is ignored',
      code: `import { Blockquote } from 'some-other-ui';
        const a = <div><Blockquote.Caption /><Blockquote.Content /></div>;`,
    },
    {
      name: 'a type-only import is not a binding',
      code: `import type { Blockquote } from '@panux-ui/react';
        const a = <div><Blockquote.Caption /></div>;`,
    },
    {
      name: 'a shadowing parameter is not the import',
      code:
        BQ +
        `function X({ Blockquote }: { Blockquote: any }) { return <div><Blockquote.Caption /></div>; }`,
    },
    // Fragments are transparent.
    {
      name: 'Fragments between Root and a part',
      code:
        BQ +
        `const a = <Blockquote.Root><><Blockquote.Content>Q</Blockquote.Content><><Blockquote.Caption>A</Blockquote.Caption></></></Blockquote.Root>;`,
    },
    {
      name: 'a Fragment at the top with no parent to judge',
      code:
        BQ +
        `const a = <><Blockquote.Caption>A</Blockquote.Caption><Blockquote.Content>Q</Blockquote.Content></>;`,
    },
    // Conditionals and maps inside a Root are still inside the Root.
    {
      name: 'conditional and logical expressions inside a Root',
      code:
        BQ +
        `const a = (ok: boolean) => (
          <Blockquote.Root>
            {ok ? <Blockquote.Caption>A</Blockquote.Caption> : null}
            {ok && <Blockquote.Content>Q</Blockquote.Content>}
          </Blockquote.Root>
        );`,
    },
    {
      name: 'a map callback inside a Root',
      code:
        BQ +
        `const a = (xs: string[]) => <Blockquote.Root>{xs.map((x) => <Blockquote.Caption key={x}>{x}</Blockquote.Caption>)}</Blockquote.Root>;
         const b = (xs: string[]) => <Blockquote.Root>{xs.map((x) => { return <Blockquote.Caption key={x}>{x}</Blockquote.Caption>; })}</Blockquote.Root>;`,
    },
    // Provable-only: no JSX parent to judge, so silent.
    {
      name: 'a part returned from a helper component',
      code:
        BQ +
        `function Cap() { return <Blockquote.Caption>A</Blockquote.Caption>; }
         const Quote = () => <Blockquote.Content>Q</Blockquote.Content>;
         const Cond = (ok: boolean) => (ok ? <Blockquote.Caption>A</Blockquote.Caption> : null);
         export default () => <Blockquote.Caption>A</Blockquote.Caption>;`,
    },
    {
      name: 'a Content inside intrinsic elements that a helper component returns (the caller may add the Root)',
      code:
        BQ +
        `function Quote() { return <div><Blockquote.Content>Q</Blockquote.Content></div>; }
         const Arrow = () => <section><div><Blockquote.Content>Q</Blockquote.Content></div></section>;
         function Block({ ok }: { ok: boolean }) { if (ok) { return <div><Blockquote.Content>Q</Blockquote.Content></div>; } return null; }
         const Mapped = ({ xs }: { xs: string[] }) => <div>{xs.map((x) => <Blockquote.Content key={x}>{x}</Blockquote.Content>)}</div>;`,
    },
    {
      name: 'a part as a prop value, array element or stored directly in a variable',
      code:
        BQ +
        `const cap = <Blockquote.Caption>A</Blockquote.Caption>;
         const list = [<Blockquote.Content key="a">Q</Blockquote.Content>];
         const a = <Card footer={<div><Blockquote.Content>Q</Blockquote.Content></div>} render={() => <div><Blockquote.Content /></div>} />;`,
    },
    {
      name: 'a part under a component this rule does not know',
      code:
        BQ +
        `const a = <Wrapper><Blockquote.Caption>A</Blockquote.Caption><Blockquote.Content>Q</Blockquote.Content></Wrapper>;
         const b = <Layout.Stack><div><Blockquote.Content>Q</Blockquote.Content></div></Layout.Stack>;`,
    },
    {
      name: 'a Caption in a plain figure',
      code: BQ + `const a = <figure><Blockquote.Caption>A</Blockquote.Caption></figure>;`,
    },
    {
      name: 'a Root inside a Content, and a Root nested in a Root, report nothing',
      code:
        BQ +
        `const a = <Blockquote.Root><Blockquote.Content><Blockquote.Root><Blockquote.Content>Q</Blockquote.Content></Blockquote.Root></Blockquote.Content></Blockquote.Root>;`,
    },
    // asChild.
    {
      name: 'asChild with the matching tag on each part',
      code:
        BQ +
        `const a = (
          <Blockquote.Root asChild>
            <figure>
              <Blockquote.Content asChild><blockquote>Q</blockquote></Blockquote.Content>
              <Blockquote.Caption asChild><figcaption>A</figcaption></Blockquote.Caption>
            </figure>
          </Blockquote.Root>
        );`,
    },
    {
      name: 'asChild with a capitalised child is unknown and silent',
      code:
        BQ +
        `const a = (
          <Blockquote.Root asChild><Figure><Blockquote.Content asChild><Quote>Q</Quote></Blockquote.Content></Figure></Blockquote.Root>
        );
        const b = <Blockquote.Root><Blockquote.Caption asChild><ui.Caption>A</ui.Caption></Blockquote.Caption></Blockquote.Root>;`,
    },
    {
      name: 'asChild={false} and an expression value are not judged',
      code:
        BQ +
        `const a = <Blockquote.Root><Blockquote.Content asChild={false}><div>Q</div></Blockquote.Content><Blockquote.Content asChild={flag}><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
    },
    {
      name: 'asChild with several children is not judged',
      code:
        BQ +
        `const a = <Blockquote.Root><Blockquote.Content asChild><div /><div /></Blockquote.Content></Blockquote.Root>;`,
    },
    {
      name: 'a part inside the single child of an asChild Root (the child stands in for the figure)',
      code:
        BQ +
        `const a = <Blockquote.Root asChild><figure><Blockquote.Caption>A</Blockquote.Caption></figure></Blockquote.Root>;`,
    },
    {
      name: 'a Content inside the figure child of an asChild Root has a Root above it',
      code:
        BQ +
        `const a = <Blockquote.Root asChild><figure><div><Blockquote.Content>Q</Blockquote.Content></div></figure></Blockquote.Root>;`,
    },
    // A Content is never reported: only a Caption's parent and an asChild child can be proved wrong.
    {
      name: 'a Content in a div with no Root',
      code: BQ + `const a = <div><Blockquote.Content>Q</Blockquote.Content></div>;`,
    },
    {
      name: 'a Content in a plain figure',
      code: BQ + `const a = <figure><Blockquote.Content>Q</Blockquote.Content></figure>;`,
    },
    {
      name: 'a Content in a map callback inside a div passed to a call',
      code:
        BQ +
        `render(<div>{xs.map((x) => <Blockquote.Content key={x}>{x}</Blockquote.Content>)}</div>);`,
    },
    {
      name: 'a Content in a div held in a variable and returned',
      code:
        BQ +
        `function f() { const el = <div><Blockquote.Content>Q</Blockquote.Content></div>; return el; }`,
    },
    {
      name: 'a Content under a div through a namespace import',
      code: `import * as P from '@panux-ui/react';
        const a = <div><P.Blockquote.Content>Q</P.Blockquote.Content></div>;`,
    },
    // A tree handed off by a statement or expression the walk does not follow is silent.
    {
      name: 'an unbraced if and else return',
      code:
        BQ +
        `function A(ok: boolean) { if (!ok) return <div><Blockquote.Content /></div>; else return <p><Blockquote.Content /></p>; }`,
    },
    {
      name: 'a return inside a switch case',
      code:
        BQ +
        `function A(k: string) { switch (k) { case 'q': return <div><Blockquote.Content /></div>; default: return null; } }`,
    },
    {
      name: 'a yielded tree',
      code: BQ + `function* A() { yield <div><Blockquote.Content /></div>; }`,
    },
    {
      name: 'returns inside try, catch, finally and loop bodies',
      code:
        BQ +
        `function A(xs: string[]) {
          try { return <div><Blockquote.Content /></div>; } catch { return <div><Blockquote.Content /></div>; } finally { void 0; }
        }
        function B(xs: string[]) {
          for (const x of xs) return <div><Blockquote.Content /></div>;
          while (true) return <div><Blockquote.Content /></div>;
        }`,
    },
    {
      name: 'a labelled return',
      code: BQ + `function A() { out: { return <div><Blockquote.Content /></div>; } }`,
    },
    {
      name: 'call arguments: render(...) and useState(...)',
      code:
        BQ +
        `render(<div><Blockquote.Content /></div>);
         function A() { const [s] = useState(<div><Blockquote.Content /></div>); return s; }`,
    },
    {
      name: 'an object property value and an array element',
      code:
        BQ +
        `const items = [{ id: 1, body: <div><Blockquote.Content>Q</Blockquote.Content></div> }];
         const list = [<div key="a"><Blockquote.Content /></div>];`,
    },
    {
      name: 'a tree held in a variable and placed in a Root later',
      code:
        BQ +
        `function A() { const body = <div><Blockquote.Content>Q</Blockquote.Content></div>; return <Blockquote.Root>{body}</Blockquote.Root>; }`,
    },
    {
      name: 'a Caption handed off with no enclosing element, in each of those positions',
      code:
        BQ +
        `render(<Blockquote.Caption />);
         const o = { c: <Blockquote.Caption /> };
         function A() { if (x) return <Blockquote.Caption />; else return <Blockquote.Caption />; }
         function* G() { yield <Blockquote.Caption />; }`,
    },
    {
      name: 'a Caption in a Root held in a variable',
      code: BQ + `const el = <Blockquote.Root><Blockquote.Caption /></Blockquote.Root>;`,
    },
    // asChild: the last attribute wins, so a later spread makes it unknown.
    {
      name: 'asChild followed by a spread that may override it is unknown',
      code:
        BQ +
        `const a = (p: object) => <Blockquote.Root><Blockquote.Content asChild {...p}><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
    },
    {
      name: 'a spread alone on the part is unknown',
      code:
        BQ +
        `const a = (p: object) => <Blockquote.Root><Blockquote.Content {...p}><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
    },
    {
      name: 'asChild={false} written after an asChild is false',
      code:
        BQ +
        `const a = (p: object) => <Blockquote.Root><Blockquote.Content asChild {...p} asChild={false}><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
    },
    {
      name: 'a spread on the parent Content may set asChild: the parent is unknown for a Caption',
      code:
        BQ +
        `const a = (p: object) => <Blockquote.Root><Blockquote.Content {...p}><Blockquote.Caption /></Blockquote.Content></Blockquote.Root>;`,
    },
    // Intrinsic means lowercase letters and digits only.
    {
      name: 'a Caption under a hyphenated custom element, which may render a figure around its slot',
      code: BQ + `const a = <my-figure><Blockquote.Caption /></my-figure>;`,
    },
    {
      name: 'a hyphenated, namespaced or member child of an asChild part is unknown',
      code:
        BQ +
        `const a = <Blockquote.Root><Blockquote.Content asChild><my-quote>Q</my-quote></Blockquote.Content><Blockquote.Caption asChild><svg:g /></Blockquote.Caption><Blockquote.Caption asChild><ui.Cap /></Blockquote.Caption></Blockquote.Root>;`,
    },
  ],
  invalid: [
    // captionOutsideRoot
    {
      name: 'a Caption in a div',
      code: BQ + `const a = <div><Blockquote.Caption>A</Blockquote.Caption></div>;`,
      errors: [
        { messageId: 'captionOutsideRoot', data: { name: 'Blockquote.Caption', parent: '<div>' } },
      ],
    },
    {
      name: 'a Caption wrapped in a div inside a Root',
      code:
        BQ +
        `const a = <Blockquote.Root><div><Blockquote.Caption>A</Blockquote.Caption></div></Blockquote.Root>;`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'a Caption in Fragments under a div is judged by the div',
      code: BQ + `const a = <div><><Blockquote.Caption>A</Blockquote.Caption></></div>;`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'a Caption directly inside a Content',
      code:
        BQ +
        `const a = <Blockquote.Root><Blockquote.Content>Q<Blockquote.Caption>A</Blockquote.Caption></Blockquote.Content></Blockquote.Root>;`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'a Caption in a conditional inside a section',
      code:
        BQ +
        `const a = (ok: boolean) => <section>{ok && <Blockquote.Caption>A</Blockquote.Caption>}</section>;`,
      errors: [
        {
          messageId: 'captionOutsideRoot',
          data: { name: 'Blockquote.Caption', parent: '<section>' },
        },
      ],
    },
    {
      name: 'a Caption in a map callback inside a list',
      code:
        BQ +
        `const a = (xs: string[]) => <ul>{xs.map((x) => <Blockquote.Caption key={x}>{x}</Blockquote.Caption>)}</ul>;`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'an aliased import',
      code: `import { Blockquote as Quote } from '@panux-ui/react';
        const a = <div><Quote.Caption>A</Quote.Caption></div>;`,
      errors: [
        { messageId: 'captionOutsideRoot', data: { name: 'Quote.Caption', parent: '<div>' } },
      ],
    },
    {
      name: 'an aliased flat part import',
      code: `import { BlockquoteCaption as Cap } from '@panux-ui/react';
        const a = <div><Cap>A</Cap></div>;`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'a namespace import, both shapes',
      code: `import * as P from '@panux-ui/react';
        const a = <div><P.Blockquote.Caption>A</P.Blockquote.Caption></div>;
        const b = <div><P.BlockquoteCaption>A</P.BlockquoteCaption></div>;`,
      errors: [{ messageId: 'captionOutsideRoot' }, { messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'a subpath import',
      code: `import { Blockquote } from '@panux-ui/react/blockquote';
        const a = <div><Blockquote.Caption>A</Blockquote.Caption></div>;`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'a Caption in a div still reports when the tree is held in a variable',
      code: BQ + `const el = <div><Blockquote.Caption>A</Blockquote.Caption></div>;`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'a Caption in a div still reports when the tree is returned from an unbraced if',
      code:
        BQ +
        `function A(ok: boolean) { if (ok) return <div><Blockquote.Caption /></div>; return null; }`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'a Caption in a div still reports when the tree is passed to a call',
      code: BQ + `render(<div><Blockquote.Caption /></div>);`,
      errors: [{ messageId: 'captionOutsideRoot' }],
    },
    {
      name: 'asChild after a spread is true again and reports a mismatch',
      code:
        BQ +
        `const a = (p: object) => <Blockquote.Root><Blockquote.Content {...p} asChild><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
      errors: [{ messageId: 'asChildTagMismatch' }],
    },
    {
      name: 'a Caption in a figure is fine but the same Caption in a div beside it reports',
      code:
        BQ +
        `const a = <><figure><Blockquote.Caption /></figure><div><Blockquote.Caption /></div></>;`,
      errors: [
        { messageId: 'captionOutsideRoot', data: { name: 'Blockquote.Caption', parent: '<div>' } },
      ],
    },
    // asChildTagMismatch
    {
      name: 'a Root asChild with a section child',
      code: BQ + `const a = <Blockquote.Root asChild><section /></Blockquote.Root>;`,
      errors: [
        {
          messageId: 'asChildTagMismatch',
          data: { name: 'Blockquote.Root', expected: 'figure', actual: 'section' },
        },
      ],
    },
    {
      name: 'a Content asChild with a div child',
      code:
        BQ +
        `const a = <Blockquote.Root><Blockquote.Content asChild><div>Q</div></Blockquote.Content></Blockquote.Root>;`,
      errors: [
        {
          messageId: 'asChildTagMismatch',
          data: { name: 'Blockquote.Content', expected: 'blockquote', actual: 'div' },
        },
      ],
    },
    {
      name: 'a Caption asChild with a p child, written asChild={true}',
      code:
        BQ +
        `const a = <Blockquote.Root><Blockquote.Caption asChild={true}><p>A</p></Blockquote.Caption></Blockquote.Root>;`,
      errors: [
        {
          messageId: 'asChildTagMismatch',
          data: { name: 'Blockquote.Caption', expected: 'figcaption', actual: 'p' },
        },
      ],
    },
    {
      name: 'asChild mismatch with an aliased flat import and whitespace around the child',
      code: `import { BlockquoteContent as C } from '@panux-ui/react';
        const a = <div><C asChild>
          <span>Q</span>
        </C></div>;`,
      errors: [{ messageId: 'asChildTagMismatch' }],
    },
    {
      name: 'a Root asChild with a div child: the Caption inside it is not reported twice',
      code:
        BQ +
        `const a = <Blockquote.Root asChild><div><Blockquote.Caption>A</Blockquote.Caption></div></Blockquote.Root>;`,
      errors: [{ messageId: 'asChildTagMismatch' }],
    },
  ],
});
