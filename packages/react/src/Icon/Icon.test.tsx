import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Icon } from './Icon';
import { iconRecipe } from './Icon.css';
import * as barrel from '../index';

const path = <path d="M5 12h14" />;

describe('Icon structure', () => {
  it('renders an svg with the recipe class and the IC-spec default attributes', () => {
    const { container } = render(<Icon>{path}</Icon>);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveClass(iconRecipe());
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('stroke-width')).toBe('1.75');
    expect(svg.getAttribute('stroke-linecap')).toBe('round');
    expect(svg.getAttribute('stroke-linejoin')).toBe('round');
    expect(svg.querySelector('title')).toBeNull();
  });

  it('lets a prop override each default svg attribute', () => {
    const { container } = render(
      <Icon
        viewBox="0 0 16 16"
        fill="red"
        stroke="blue"
        strokeWidth={3}
        strokeLinecap="butt"
        strokeLinejoin="miter"
      >
        {path}
      </Icon>,
    );
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 16 16');
    expect(svg.getAttribute('fill')).toBe('red');
    expect(svg.getAttribute('stroke')).toBe('blue');
    expect(svg.getAttribute('stroke-width')).toBe('3');
    expect(svg.getAttribute('stroke-linecap')).toBe('butt');
    expect(svg.getAttribute('stroke-linejoin')).toBe('miter');
  });

  it('forwards the ref to the svg element', () => {
    const ref = createRef<SVGSVGElement>();
    const { container } = render(<Icon ref={ref}>{path}</Icon>);
    expect(ref.current).toBe(container.querySelector('svg'));
    expect(ref.current).toBeInstanceOf(SVGSVGElement);
  });

  it('spreads DOM props and merges className after the recipe class', () => {
    const onClick = vi.fn();
    const { container } = render(
      <Icon id="i" data-testid="t" className="mine" onClick={onClick} width={40}>
        {path}
      </Icon>,
    );
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('id', 'i');
    expect(svg).toHaveAttribute('data-testid', 't');
    expect(svg).toHaveAttribute('width', '40');
    expect(svg).toHaveClass('mine');
    expect(svg).toHaveClass(iconRecipe());
    svg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is exported from the barrel', () => {
    expect(barrel.Icon).toBe(Icon);
  });
});

describe('Icon accessibility', () => {
  it('is decorative by default: aria-hidden, not focusable, no role, no name', () => {
    const { container } = render(<Icon>{path}</Icon>);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).not.toHaveAttribute('role');
    expect(svg).not.toHaveAttribute('aria-label');
  });

  it('a non-empty label gives role="img" and aria-label and drops aria-hidden', () => {
    render(<Icon label="Save">{path}</Icon>);
    const img = screen.getByRole('img', { name: 'Save' });
    expect(img).toHaveAttribute('aria-label', 'Save');
    expect(img).not.toHaveAttribute('aria-hidden');
  });

  it('an empty string label stays decorative', () => {
    const { container } = render(<Icon label="">{path}</Icon>);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('a consumer aria-hidden or role prop wins over the derived ones', () => {
    const { container } = render(
      <Icon aria-hidden="false" role="presentation">
        {path}
      </Icon>,
    );
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'false');
    expect(svg).toHaveAttribute('role', 'presentation');
  });
});

describe('Icon axes', () => {
  it.each(['inherit', 'sm', 'md', 'lg'] as const)('size="%s" adds its recipe class', (size) => {
    const { container } = render(<Icon size={size}>{path}</Icon>);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveClass(iconRecipe({ size }));
    expect(svg).toHaveClass(iconRecipe.classNames.variants.size[size]);
  });

  it('the default size is inherit (recipe default, not a prop default)', () => {
    const { container } = render(<Icon>{path}</Icon>);
    expect(container.querySelector('svg')).toHaveClass(iconRecipe.classNames.variants.size.inherit);
  });

  it('emits no data-state and no data-mirror by default', () => {
    const { container } = render(<Icon>{path}</Icon>);
    const names = container.querySelector('svg')!.getAttributeNames();
    expect(names.filter((n) => n.startsWith('data-'))).toEqual([]);
  });

  it('mirror sets the public data-mirror attribute', () => {
    const { container } = render(<Icon mirror>{path}</Icon>);
    expect(container.querySelector('svg')).toHaveAttribute('data-mirror', '');
  });

  it('mirror={false} sets no attribute', () => {
    const { container } = render(<Icon mirror={false}>{path}</Icon>);
    expect(container.querySelector('svg')).not.toHaveAttribute('data-mirror');
  });
});

describe('Icon asChild', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it('merges the recipe class, defaults and decorative state onto a child svg', () => {
    const { container } = render(
      <Icon asChild size="lg" className="mine">
        <svg className="own">{path}</svg>
      </Icon>,
    );
    const svg = container.querySelector('svg')!;
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(svg).toHaveClass('own', 'mine', iconRecipe({ size: 'lg' }));
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
  });

  it('a child attribute wins over the default (child wins)', () => {
    const { container } = render(
      <Icon asChild>
        <svg viewBox="0 0 10 10">{path}</svg>
      </Icon>,
    );
    expect(container.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 10 10');
  });

  it('applies the label to a child svg', () => {
    render(
      <Icon asChild label="Search">
        <svg>{path}</svg>
      </Icon>,
    );
    expect(screen.getByRole('img', { name: 'Search' })).toBeInTheDocument();
    expect(warn).not.toHaveBeenCalled();
  });

  it('forwards the ref to the child svg', () => {
    const ref = createRef<SVGSVGElement>();
    const { container } = render(
      <Icon asChild ref={ref}>
        <svg>{path}</svg>
      </Icon>,
    );
    expect(ref.current).toBe(container.querySelector('svg'));
  });

  it('sets data-mirror on the child with mirror, and keeps a child data-panux-icon-mirror', () => {
    const { container } = render(
      <>
        <Icon asChild mirror>
          <svg>{path}</svg>
        </Icon>
        <Icon asChild>
          <svg data-panux-icon-mirror="">{path}</svg>
        </Icon>
      </>,
    );
    const [a, b] = Array.from(container.querySelectorAll('svg'));
    expect(a).toHaveAttribute('data-mirror', '');
    expect(b).toHaveAttribute('data-panux-icon-mirror', '');
    expect(b).not.toHaveAttribute('data-mirror');
  });

  it('works with a component child that forwards props', () => {
    const Glyph = (props: React.SVGProps<SVGSVGElement>) => <svg {...props}>{path}</svg>;
    const { container } = render(
      <Icon asChild size="sm">
        <Glyph />
      </Icon>,
    );
    expect(container.querySelector('svg')).toHaveClass(iconRecipe({ size: 'sm' }));
  });
});

describe('Icon development warnings', () => {
  it('Icon:label-hidden-child warns when a label meets an aria-hidden asChild child', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { Icon: Fresh } = await import('./Icon');
    const { container } = render(
      <Fresh asChild label="Search">
        <svg aria-hidden="true">{path}</svg>
      </Fresh>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('aria-hidden');
    // child wins: the icon stays hidden, which is exactly what the warning says.
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    warn.mockRestore();
  });

  it('Icon:empty-label warns for a whitespace-only label and renders decorative', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { Icon: Fresh } = await import('./Icon');
    const { container } = render(<Fresh label="   ">{path}</Fresh>);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('whitespace-only');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    warn.mockRestore();
  });

  it('does not warn for a normal label, an empty string or no label', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { Icon: Fresh } = await import('./Icon');
    render(
      <>
        <Fresh label="Ok">{path}</Fresh>
        <Fresh label="">{path}</Fresh>
        <Fresh>{path}</Fresh>
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('Icon gap tests: warnings, child-wins and RTL', () => {
  it('warns once per message, not on every render', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { Icon: Fresh } = await import('./Icon');
    const { rerender } = render(<Fresh label=" ">{path}</Fresh>);
    rerender(<Fresh label="  ">{path}</Fresh>);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('warns for a boolean aria-hidden child with a label, not without a label', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { Icon: Fresh } = await import('./Icon');
    render(
      <Fresh asChild>
        <svg aria-hidden>{path}</svg>
      </Fresh>,
    );
    expect(warn).not.toHaveBeenCalled();
    render(
      <Fresh asChild label="Go">
        <svg aria-hidden>{path}</svg>
      </Fresh>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('does not warn when the labelled child sets aria-hidden="false"', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { Icon: Fresh } = await import('./Icon');
    render(
      <Fresh asChild label="Go">
        <svg aria-hidden="false">{path}</svg>
      </Fresh>,
    );
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('a child aria-label wins over the Icon label (child wins)', () => {
    render(
      <Icon asChild label="Outer">
        <svg aria-label="Inner">{path}</svg>
      </Icon>,
    );
    expect(screen.getByRole('img', { name: 'Inner' })).toBeInTheDocument();
  });

  it('a label is trimmed for the decision but kept verbatim as the name', () => {
    render(<Icon label=" Save ">{path}</Icon>);
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', ' Save ');
  });

  it('mirror in an RTL container only sets the attribute; the DOM and children are unchanged', () => {
    const { container } = render(
      <div dir="rtl">
        <Icon mirror label="Next">
          {path}
        </Icon>
      </div>,
    );
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('data-mirror', '');
    expect(svg.querySelectorAll('path')).toHaveLength(1);
  });

  it('a consumer data-mirror prop wins over the mirror prop', () => {
    const { container } = render(
      <Icon mirror data-mirror="x">
        {path}
      </Icon>,
    );
    expect(container.querySelector('svg')).toHaveAttribute('data-mirror', 'x');
  });

  it('decorative inside a named button keeps the button name and hides the icon', () => {
    render(
      <button type="button" aria-label="Save">
        <Icon>{path}</Icon>
      </button>,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });
});
