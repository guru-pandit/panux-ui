import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRef, type ComponentType, type CSSProperties } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AspectRatio } from './AspectRatio/AspectRatio';
import { Bleed } from './Bleed/Bleed';
import { Box } from './Box/Box';
import { Center } from './Center/Center';
import { Code } from './Code/Code';
import { Container } from './Container/Container';
import { Em } from './Em/Em';
import { Flex } from './Flex/Flex';
import { Float } from './Float/Float';
import { Grid } from './Grid/Grid';
import { Group } from './Group/Group';
import { Heading } from './Heading/Heading';
import { Link } from './Link/Link';
import { Mark } from './Mark/Mark';
import { SimpleGrid } from './SimpleGrid/SimpleGrid';
import { Stack } from './Stack/Stack';
import { Text } from './Text/Text';
import { Wrap } from './Wrap/Wrap';

/**
 * Library-wide asChild contract (.claude/context/testing-strategy.md): under
 * asChild, a child that declares className, style, data-*, aria-*, or a
 * handler as undefined (or null) must not erase the component's own value.
 * Slot's mergeProps owns that rule (see packages/core/src/Slot/Slot.test.tsx);
 * this matrix proves every asChild component actually inherits it. A new
 * asChild component adds a row to the table below, and the completeness guard
 * at the end of the file fails until it does.
 */
type AnyComponent = ComponentType<Record<string, unknown>>;

interface Row {
  C: AnyComponent;
  props: Record<string, unknown>;
}

const table: Record<string, Row> = {
  Box: { C: Box as unknown as AnyComponent, props: {} },
  Center: { C: Center as unknown as AnyComponent, props: {} },
  Container: { C: Container as unknown as AnyComponent, props: {} },
  Flex: { C: Flex as unknown as AnyComponent, props: {} },
  Stack: { C: Stack as unknown as AnyComponent, props: {} },
  Grid: { C: Grid as unknown as AnyComponent, props: {} },
  SimpleGrid: { C: SimpleGrid as unknown as AnyComponent, props: { columns: 3 } },
  Group: { C: Group as unknown as AnyComponent, props: {} },
  Wrap: { C: Wrap as unknown as AnyComponent, props: {} },
  Bleed: { C: Bleed as unknown as AnyComponent, props: {} },
  Float: { C: Float as unknown as AnyComponent, props: {} },
  AspectRatio: { C: AspectRatio as unknown as AnyComponent, props: { ratio: 2 } },
  'Text (lineClamp)': { C: Text as unknown as AnyComponent, props: { lineClamp: 2 } },
  'Text (truncate)': { C: Text as unknown as AnyComponent, props: { truncate: true } },
  'Heading (lineClamp)': { C: Heading as unknown as AnyComponent, props: { lineClamp: 2 } },
  'Heading (truncate)': { C: Heading as unknown as AnyComponent, props: { truncate: true } },
  Em: { C: Em as unknown as AnyComponent, props: {} },
  Mark: { C: Mark as unknown as AnyComponent, props: {} },
  Code: { C: Code as unknown as AnyComponent, props: {} },
  Link: { C: Link as unknown as AnyComponent, props: { href: '/x', external: true } },
};

const probeStyle = { '--probe': '1' } as CSSProperties;

function dataAttributes(el: Element): Record<string, string> {
  const out: Record<string, string> = {};
  for (const attr of Array.from(el.attributes)) {
    if (attr.name.startsWith('data-')) out[attr.name] = attr.value;
  }
  return out;
}

describe.each([
  ['undefined', undefined],
  ['null', null],
])('asChild contract matrix: child props set to %s', (_label, unset) => {
  describe.each(Object.entries(table))('%s', (_name, { C, props }) => {
    const childUnset = {
      className: unset,
      style: unset,
      'data-probe': unset,
      'aria-label': unset,
      onClick: unset,
    } as Record<string, unknown>;

    it('keeps className, style, aria-label, and every data-* attribute of the non-asChild render', () => {
      const plain = render(
        <C
          {...props}
          className="probe"
          data-probe="1"
          aria-label="probe"
          style={probeStyle}
          onClick={() => {}}
          data-testid="host"
        >
          x
        </C>,
      );
      const plainEl = plain.getByTestId('host');
      const plainClass = plainEl.getAttribute('class');
      const plainStyle = plainEl.getAttribute('style');
      const plainData = dataAttributes(plainEl);
      plain.unmount();

      const slotted = render(
        <C
          {...props}
          asChild
          className="probe"
          data-probe="1"
          aria-label="probe"
          style={probeStyle}
          onClick={() => {}}
          data-testid="host"
        >
          <span {...childUnset}>x</span>
        </C>,
      );
      const el = slotted.getByTestId('host');
      expect(el.getAttribute('aria-label')).toBe('probe');
      expect(el.getAttribute('class')).toBe(plainClass);
      expect(el.getAttribute('style')).toBe(plainStyle);
      expect(dataAttributes(el)).toEqual(plainData);
      expect(plainClass).toContain('probe');
      expect(plainData['data-probe']).toBe('1');
    });

    it('fires the component onClick exactly once', async () => {
      const spy = vi.fn();
      const user = userEvent.setup();
      const { getByTestId } = render(
        <C {...props} asChild onClick={spy} data-testid="host">
          <span {...childUnset}>x</span>
        </C>,
      );
      await user.click(getByTestId('host'));
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('points the forwarded ref and the child ref at the same node', () => {
      const ref = createRef<HTMLElement>();
      const childRef = createRef<HTMLElement>();
      const { getByTestId } = render(
        <C {...props} asChild ref={ref} data-testid="host">
          <span {...childUnset} ref={childRef}>
            x
          </span>
        </C>,
      );
      const el = getByTestId('host');
      expect(ref.current).toBe(el);
      expect(childRef.current).toBe(el);
    });
  });
});

describe('asChild contract matrix: composed asChild chains', () => {
  it('keeps both recipe classes for <Text asChild><Link asChild href><a className={undefined}/></Link></Text>', () => {
    const bare = render(
      <>
        <Text data-testid="text">t</Text>
        <Link href="/x" data-testid="link">
          l
        </Link>
      </>,
    );
    const textClasses = Array.from(bare.getByTestId('text').classList);
    const linkClasses = Array.from(bare.getByTestId('link').classList);
    bare.unmount();

    const chain = render(
      <Text asChild>
        <Link asChild href="/x">
          <a className={undefined} data-testid="chain">
            x
          </a>
        </Link>
      </Text>,
    );
    const el = chain.getByTestId('chain');
    expect(textClasses.length).toBeGreaterThan(0);
    expect(linkClasses.length).toBeGreaterThan(0);
    for (const cls of [...textClasses, ...linkClasses]) {
      expect(el.classList.contains(cls)).toBe(true);
    }
  });

  it('keeps the Link recipe, the Text recipe, and data-truncate for the documented truncation pattern', () => {
    const bare = render(
      <>
        <Text truncate data-testid="text">
          t
        </Text>
        <Link href="/x" data-testid="link">
          l
        </Link>
      </>,
    );
    const textClasses = Array.from(bare.getByTestId('text').classList);
    const linkClasses = Array.from(bare.getByTestId('link').classList);
    bare.unmount();

    const chain = render(
      <Link asChild href="/x">
        <Text truncate as="a" className={undefined} data-testid="chain">
          x
        </Text>
      </Link>,
    );
    const el = chain.getByTestId('chain');
    expect(el.tagName).toBe('A');
    for (const cls of [...textClasses, ...linkClasses]) {
      expect(el.classList.contains(cls)).toBe(true);
    }
    expect(el).toHaveAttribute('data-truncate', '');
  });
});

/**
 * Non-vacuity proof for the rows above: the matrix compares an asChild render
 * with a plain render of the same props, so a row whose props were emptied
 * would still pass. This pins what each row's own props must put on the
 * element, asserted on the asChild render with every child prop unset.
 */
describe('asChild contract matrix: rows carry their own component output', () => {
  const unsetChild = { className: undefined, style: undefined, 'data-probe': undefined } as Record<
    string,
    unknown
  >;
  const rowOutput: Record<string, (el: HTMLElement) => void> = {
    'Text (lineClamp)': (el) => {
      expect(el).toHaveAttribute('data-line-clamp', '2');
      expect(el.style.getPropertyValue('--panux-text-line-clamp')).toBe('2');
    },
    'Text (truncate)': (el) => expect(el).toHaveAttribute('data-truncate', ''),
    'Heading (lineClamp)': (el) => {
      expect(el).toHaveAttribute('data-line-clamp', '2');
      expect(el.style.getPropertyValue('--panux-heading-line-clamp')).toBe('2');
    },
    'Heading (truncate)': (el) => expect(el).toHaveAttribute('data-truncate', ''),
    AspectRatio: (el) => expect(el.style.aspectRatio).toBe('2 / 1'),
    SimpleGrid: (el) => expect(el.style.gridTemplateColumns).toBe('repeat(3, minmax(0, 1fr))'),
    Link: (el) => {
      expect(el).toHaveAttribute('data-external', '');
      expect(el).toHaveAttribute('rel', 'noopener noreferrer');
    },
  };

  it.each(Object.entries(rowOutput))(
    '%s keeps its own data attribute, style, or rel under asChild',
    (name, check) => {
      const { C, props } = table[name]!;
      const { getByTestId } = render(
        <C {...props} asChild data-testid="host">
          <span {...unsetChild}>x</span>
        </C>,
      );
      check(getByTestId('host'));
    },
  );

  it('every row except Box (a bare passthrough with no recipe) has a recipe className to lose', () => {
    for (const [name, { C, props }] of Object.entries(table)) {
      if (name === 'Box') continue;
      const { getByTestId, unmount } = render(
        <C {...props} asChild data-testid="host">
          <span className={undefined}>x</span>
        </C>,
      );
      expect(getByTestId('host').className, name).not.toBe('');
      unmount();
    }
  });
});

describe('asChild contract matrix: completeness guard', () => {
  it('has a row for every src/<Component>/<Component>.tsx that renders `asChild ? Slot`', () => {
    const srcDir = resolve(__dirname);
    const withAsChild = readdirSync(srcDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((dir) =>
        readdirSync(resolve(srcDir, dir.name))
          .filter(
            (file) => file.endsWith('.tsx') && !/\.(test|stories|a11y\.test)\.tsx$/.test(file),
          )
          .filter((file) =>
            readFileSync(resolve(srcDir, dir.name, file), 'utf8').includes('asChild ? Slot'),
          )
          .map(() => dir.name),
      );
    const covered = new Set(Object.keys(table).map((key) => key.replace(/ \(.*\)$/, '')));
    expect([...new Set(withAsChild)].sort()).toEqual([...covered].sort());
  });
});
