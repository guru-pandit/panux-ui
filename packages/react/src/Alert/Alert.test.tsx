import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import * as barrel from '../index';
import { STATUSES } from '../styles/statusScheme';
import {
  Alert,
  AlertCloseButton,
  AlertDescription,
  AlertIcon,
  AlertRoot,
  AlertTitle,
} from './Alert';
import { ALERT_DEFAULTS, alertRootRecipe } from './Alert.css';

const glyphOf = (el: Element) => el.querySelector('svg[data-panux-status-glyph]');

describe('Alert structure', () => {
  it('renders a div root with the recipe class and data-status, and no role by default', () => {
    render(
      <Alert.Root data-testid="root">
        <Alert.Title>Saved</Alert.Title>
      </Alert.Root>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('DIV');
    expect(root).toHaveClass(alertRootRecipe());
    expect(root).toHaveAttribute('data-status', 'info');
    expect(root).not.toHaveAttribute('role');
    expect(root).not.toHaveAttribute('aria-live');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('renders each part as its element with its reserved marker', () => {
    render(
      <Alert.Root>
        <Alert.Icon data-testid="icon" />
        <Alert.Title data-testid="title">T</Alert.Title>
        <Alert.Description data-testid="desc">D</Alert.Description>
        <Alert.CloseButton label="Dismiss" />
      </Alert.Root>,
    );
    expect(screen.getByTestId('icon').tagName).toBe('SPAN');
    expect(screen.getByTestId('icon')).toHaveAttribute('data-panux-alert-icon', '');
    expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('title').tagName).toBe('DIV');
    expect(screen.getByTestId('desc').tagName).toBe('DIV');
    const button = screen.getByRole('button', { name: 'Dismiss' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-panux-alert-close', '');
    expect(button.querySelector('svg[data-panux-close-glyph]')).not.toBeNull();
  });

  it('exposes the compound namespace and the flat exports from the barrel', () => {
    expect(Object.keys(Alert)).toEqual(['Root', 'Icon', 'Title', 'Description', 'CloseButton']);
    expect(Alert).toEqual({
      Root: AlertRoot,
      Icon: AlertIcon,
      Title: AlertTitle,
      Description: AlertDescription,
      CloseButton: AlertCloseButton,
    });
    expect(barrel.Alert).toBe(Alert);
    expect(barrel.AlertRoot).toBe(AlertRoot);
    expect(barrel.AlertIcon).toBe(AlertIcon);
    expect(barrel.AlertTitle).toBe(AlertTitle);
    expect(barrel.AlertDescription).toBe(AlertDescription);
    expect(barrel.AlertCloseButton).toBe(AlertCloseButton);
  });

  it('keeps every default in the recipe', () => {
    expect(ALERT_DEFAULTS).toEqual({
      status: 'info',
      variant: 'subtle',
      size: 'md',
      radius: 'md',
    });
    render(<Alert.Root data-testid="root" />);
    const classes = alertRootRecipe.classNames.variants;
    expect(screen.getByTestId('root')).toHaveClass(
      classes.variant.subtle,
      classes.size.md,
      classes.radius.md,
    );
  });
});

describe('Alert axes', () => {
  it.each(['subtle', 'solid', 'outline'] as const)(
    'variant="%s" adds its recipe class',
    (variant) => {
      render(<Alert.Root variant={variant} data-testid="a" />);
      expect(screen.getByTestId('a')).toHaveClass(
        alertRootRecipe.classNames.variants.variant[variant],
      );
    },
  );
  it.each(['sm', 'md', 'lg'] as const)('size="%s" adds its recipe class', (size) => {
    render(<Alert.Root size={size} data-testid="a" />);
    expect(screen.getByTestId('a')).toHaveClass(alertRootRecipe.classNames.variants.size[size]);
  });
  it.each(['none', 'sm', 'md', 'lg'] as const)('radius="%s" adds its recipe class', (radius) => {
    render(<Alert.Root radius={radius} data-testid="a" />);
    expect(screen.getByTestId('a')).toHaveClass(alertRootRecipe.classNames.variants.radius[radius]);
  });
  it.each(STATUSES)('status="%s" sets data-status', (status) => {
    render(<Alert.Root status={status} data-testid="a" />);
    expect(screen.getByTestId('a')).toHaveAttribute('data-status', status);
  });
  it('has no colorScheme axis and no full radius', () => {
    expect(Object.keys(alertRootRecipe.classNames.variants).sort()).toEqual([
      'radius',
      'size',
      'variant',
    ]);
    expect(Object.keys(alertRootRecipe.classNames.variants.radius).sort()).toEqual([
      'lg',
      'md',
      'none',
      'sm',
    ]);
  });
  it('emits no data-state', () => {
    render(<Alert.Root data-testid="a" />);
    expect(
      screen
        .getByTestId('a')
        .getAttributeNames()
        .filter((n) => n === 'data-state'),
    ).toEqual([]);
  });
});

describe('Alert.Icon glyph', () => {
  const shape = (status: (typeof STATUSES)[number]) => {
    const { container, unmount } = render(
      <Alert.Root status={status}>
        <Alert.Icon />
      </Alert.Root>,
    );
    const html = glyphOf(container)?.innerHTML;
    unmount();
    return html;
  };

  it('draws the glyph of the Root status by default, each with its own shape', () => {
    const shapes = STATUSES.map(shape);
    for (const html of shapes) expect(html).toBeTruthy();
    expect(new Set(shapes).size).toBe(STATUSES.length);
  });

  it('wires a direct Icon and an Icon inside one Fragment, not one nested deeper', () => {
    const warning = shape('warning');
    const { container } = render(
      <Alert.Root status="warning">
        <>
          <Alert.Icon data-testid="frag" />
        </>
        <div>
          <Alert.Icon data-testid="deep" />
        </div>
      </Alert.Root>,
    );
    expect(glyphOf(screen.getByTestId('frag'))?.innerHTML).toBe(warning);
    // Nested deeper: no context, so the info default unless given a status.
    expect(glyphOf(screen.getByTestId('deep'))?.innerHTML).toBe(shape('info'));
    expect(container).toBeTruthy();
  });

  it('an explicit status on the Icon wins over the Root', () => {
    render(
      <Alert.Root status="error">
        <Alert.Icon status="success" data-testid="i" />
      </Alert.Root>,
    );
    expect(glyphOf(screen.getByTestId('i'))?.innerHTML).toBe(shape('success'));
  });

  it('an unknown Icon status draws the info glyph', () => {
    const { container } = render(<Alert.Icon status={'bogus' as unknown as 'info'} />);
    expect(glyphOf(container)?.innerHTML).toBe(shape('info'));
  });

  it('children replace the default glyph, and the box stays aria-hidden', () => {
    render(
      <Alert.Root>
        <Alert.Icon data-testid="i">
          <b data-testid="custom" />
        </Alert.Icon>
      </Alert.Root>,
    );
    expect(screen.getByTestId('custom')).toBeInTheDocument();
    expect(glyphOf(screen.getByTestId('i'))).toBeNull();
    expect(screen.getByTestId('i')).toHaveAttribute('aria-hidden', 'true');
  });

  it('an Alert with no Icon part draws no glyph', () => {
    const { container } = render(
      <Alert.Root>
        <Alert.Title>Only a title</Alert.Title>
      </Alert.Root>,
    );
    expect(glyphOf(container)).toBeNull();
  });
});

describe('Alert role pass-through', () => {
  it.each(['alert', 'status'] as const)('forwards role="%s" as written', (role) => {
    render(<Alert.Root role={role} data-testid="a" />);
    expect(screen.getByTestId('a')).toHaveAttribute('role', role);
    expect(screen.getByRole(role)).toBe(screen.getByTestId('a'));
  });
});

describe('Alert refs, DOM props and asChild', () => {
  it('forwards refs to every part', () => {
    const root = createRef<HTMLDivElement>();
    const icon = createRef<HTMLSpanElement>();
    const title = createRef<HTMLDivElement>();
    const description = createRef<HTMLDivElement>();
    const button = createRef<HTMLButtonElement>();
    render(
      <Alert.Root ref={root}>
        <Alert.Icon ref={icon} />
        <Alert.Title ref={title}>t</Alert.Title>
        <Alert.Description ref={description}>d</Alert.Description>
        <Alert.CloseButton ref={button} label="x" />
      </Alert.Root>,
    );
    expect(root.current?.tagName).toBe('DIV');
    expect(icon.current?.tagName).toBe('SPAN');
    expect(title.current?.tagName).toBe('DIV');
    expect(description.current?.tagName).toBe('DIV');
    expect(button.current?.tagName).toBe('BUTTON');
  });

  it('spreads DOM props and merges className after the recipe class on every part', () => {
    render(
      <Alert.Root className="r" id="r" title="t" data-x="1">
        <Alert.Icon className="i" id="i" />
        <Alert.Title className="ti" id="ti">
          x
        </Alert.Title>
        <Alert.Description className="d" id="d">
          y
        </Alert.Description>
        <Alert.CloseButton className="b" id="b" label="Dismiss" name="n" />
      </Alert.Root>,
    );
    for (const [id, cls] of [
      ['r', 'r'],
      ['i', 'i'],
      ['ti', 'ti'],
      ['d', 'd'],
      ['b', 'b'],
    ] as const) {
      expect(document.getElementById(id)).toHaveClass(cls);
    }
    expect(document.getElementById('r')).toHaveClass(alertRootRecipe());
    expect(document.getElementById('r')).toHaveAttribute('title', 't');
    expect(document.getElementById('r')).toHaveAttribute('data-x', '1');
    expect(document.getElementById('b')).toHaveAttribute('name', 'n');
  });

  it('renders onto the child with asChild on every part', () => {
    const refs = {
      root: createRef<HTMLElement>(),
      icon: createRef<HTMLElement>(),
      title: createRef<HTMLHeadingElement>(),
      desc: createRef<HTMLParagraphElement>(),
      close: createRef<HTMLAnchorElement>(),
    };
    render(
      <Alert.Root asChild status="success" variant="solid">
        <section ref={refs.root} data-testid="root">
          <Alert.Icon asChild>
            <i ref={refs.icon} data-testid="icon" />
          </Alert.Icon>
          <Alert.Title asChild>
            <h3 ref={refs.title}>Title</h3>
          </Alert.Title>
          <Alert.Description asChild>
            <p ref={refs.desc}>Body</p>
          </Alert.Description>
          <Alert.CloseButton asChild label="Dismiss">
            <a href="#x" ref={refs.close}>
              x
            </a>
          </Alert.CloseButton>
        </section>
      </Alert.Root>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('SECTION');
    expect(root).toHaveClass(alertRootRecipe({ variant: 'solid' }));
    expect(root).toHaveAttribute('data-status', 'success');
    expect(screen.getByTestId('icon').tagName).toBe('I');
    expect(screen.getByTestId('icon')).toHaveAttribute('data-panux-alert-icon', '');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Title');
    expect(screen.getByText('Body').tagName).toBe('P');
    const link = screen.getByRole('link', { name: 'Dismiss' });
    expect(link).toHaveAttribute('data-panux-alert-close', '');
    expect(link.querySelector('svg')).toBeNull();
    expect(refs.root.current).toBe(root);
    expect(refs.icon.current?.tagName).toBe('I');
    expect(refs.title.current?.tagName).toBe('H3');
    expect(refs.desc.current?.tagName).toBe('P');
    expect(refs.close.current).toBe(link);
  });

  it('asChild on the Root keeps the child own className and merges the recipe class', () => {
    render(
      <Alert.Root asChild>
        <aside className="mine" data-testid="a" />
      </Alert.Root>,
    );
    expect(screen.getByTestId('a')).toHaveClass('mine', alertRootRecipe());
  });
});

describe('Alert.CloseButton: dismissal', () => {
  it('calls onClick, then onDismiss, in that order, with the click event', async () => {
    const calls: string[] = [];
    const onDismiss = vi.fn((_event: unknown) => calls.push('dismiss'));
    render(
      <Alert.Root>
        <Alert.CloseButton
          label="Dismiss"
          onClick={() => calls.push('click')}
          onDismiss={onDismiss}
        />
      </Alert.Root>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(calls).toEqual(['click', 'dismiss']);
    expect(onDismiss.mock.calls[0]?.[0]).toMatchObject({ type: 'click' });
  });

  it('a preventDefault in onClick stops onDismiss', async () => {
    const onDismiss = vi.fn();
    render(
      <Alert.CloseButton
        label="Dismiss"
        onClick={(e) => e.preventDefault()}
        onDismiss={onDismiss}
      />,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('Enter and Space activate it, and Tab and Shift+Tab reach it', async () => {
    const onDismiss = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <button>before</button>
        <Alert.Root>
          <Alert.CloseButton label="Dismiss" onDismiss={onDismiss} />
        </Alert.Root>
        <button>after</button>
      </>,
    );
    await user.tab();
    await user.tab();
    const close = screen.getByRole('button', { name: 'Dismiss' });
    expect(close).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onDismiss).toHaveBeenCalledTimes(2);
    await user.tab({ shift: true });
    expect(screen.getByText('before')).toHaveFocus();
  });

  it('does not move focus on dismissal', async () => {
    render(
      <Alert.Root>
        <Alert.CloseButton label="Dismiss" onDismiss={() => {}} />
      </Alert.Root>,
    );
    const close = screen.getByRole('button');
    await userEvent.click(close);
    expect(close).toHaveFocus();
  });

  it('attaches no click handler without a callback: a click does nothing', async () => {
    const outer = vi.fn();
    render(
      <div onClick={outer}>
        <Alert.CloseButton label="Dismiss" />
      </div>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it('onClick alone still runs', async () => {
    const onClick = vi.fn();
    render(<Alert.CloseButton label="Dismiss" onClick={onClick} />);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a disabled button is not activated and sets data-disabled', async () => {
    const onDismiss = vi.fn();
    render(<Alert.CloseButton label="Dismiss" disabled onDismiss={onDismiss} />);
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('data-disabled', '');
    await userEvent.click(button);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('an enabled button has no data-disabled, and children replace the X', () => {
    const { container, rerender } = render(<Alert.CloseButton label="Dismiss" />);
    expect(screen.getByRole('button')).not.toHaveAttribute('data-disabled');
    rerender(
      <Alert.CloseButton label="Dismiss">
        <b data-testid="custom" />
      </Alert.CloseButton>,
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByTestId('custom')).toBeInTheDocument();
  });

  it('is stateless: the consumer unmounts the Alert and it is gone', async () => {
    const App = () => {
      const [open, setOpen] = useState(true);
      return open ? (
        <Alert.Root data-testid="a">
          <Alert.CloseButton label="Dismiss" onDismiss={() => setOpen(false)} />
        </Alert.Root>
      ) : null;
    };
    render(<App />);
    await userEvent.click(screen.getByRole('button'));
    expect(screen.queryByTestId('a')).toBeNull();
  });
});

describe('Alert compound misuse', () => {
  it('parts used outside a Root degrade to the default look and do not throw', () => {
    const parts: ReactNode = (
      <>
        <Alert.Icon data-testid="i" />
        <Alert.Title>solo title</Alert.Title>
        <Alert.Description>solo description</Alert.Description>
        <Alert.CloseButton label="solo close" />
      </>
    );
    expect(() => render(parts)).not.toThrow();
    expect(screen.getByText('solo title')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'solo close' })).toBeInTheDocument();
    // The Icon outside a Root draws the info glyph.
    expect(glyphOf(screen.getByTestId('i'))).not.toBeNull();
  });
});
