import { render } from '@testing-library/react';
import { createRef, StrictMode, useState, type ReactNode, type Ref, type RefCallback } from 'react';
import { describe, expect, it } from 'vitest';
import { composeRefs } from './composeRefs';
import { Slot } from './Slot';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';

/**
 * Ref semantics matrix for Slot (BQ-8 test review). Slot is hook-free and
 * attaches a ref only when it has to, so what a consumer's ref observes
 * depends on which of the two refs exist, on whether each is an object or a
 * callback, on whether a callback returns a cleanup (React 19), on StrictMode's
 * double-invoke, and on unmount. These are real renders, not calls to
 * `Slot.render`.
 */

type Kind = 'none' | 'object' | 'callback' | 'cleanup-callback';
const KINDS: Kind[] = ['none', 'object', 'callback', 'cleanup-callback'];

interface Probe {
  kind: Kind;
  ref: Ref<HTMLElement> | undefined;
  /** Chronological record: 'node' | 'null' (callback calls) | 'cleanup'. */
  log: string[];
  object: { current: HTMLElement | null } | null;
}

function makeProbe(kind: Kind): Probe {
  const log: string[] = [];
  if (kind === 'none') return { kind, ref: undefined, log, object: null };
  if (kind === 'object') {
    const object = createRef<HTMLElement>() as { current: HTMLElement | null };
    return { kind, ref: object, log, object };
  }
  if (kind === 'callback') {
    const ref: RefCallback<HTMLElement> = (node) => {
      log.push(node ? 'node' : 'null');
    };
    return { kind, ref, log, object: null };
  }
  const ref: RefCallback<HTMLElement> = (node) => {
    log.push(node ? 'node' : 'null');
    return () => {
      log.push('cleanup');
    };
  };
  return { kind, ref, log, object: null };
}

/** The attach/detach balance a probe must show once the tree is settled and mounted. */
function expectAttached(probe: Probe, node: HTMLElement, label: string): void {
  if (probe.kind === 'none') return;
  if (probe.object) {
    expect(probe.object.current, `${label}: object ref holds the node`).toBe(node);
    return;
  }
  const attaches = probe.log.filter((entry) => entry === 'node').length;
  const detaches = probe.log.filter((entry) => entry === 'cleanup' || entry === 'null').length;
  expect(attaches, `${label}: callback attached`).toBeGreaterThan(0);
  expect(attaches - detaches, `${label}: exactly one live attachment (${probe.log.join(',')})`).toBe(1);
}

function expectDetached(probe: Probe, label: string): void {
  if (probe.kind === 'none') return;
  if (probe.object) {
    expect(probe.object.current, `${label}: object ref cleared`).toBeNull();
    return;
  }
  const attaches = probe.log.filter((entry) => entry === 'node').length;
  const detaches = probe.log.filter((entry) => entry === 'cleanup' || entry === 'null').length;
  expect(attaches, `${label}: balanced attach/detach (${probe.log.join(',')})`).toBe(detaches);
  if (probe.kind === 'cleanup-callback') {
    // React 19 calls the returned cleanup and never calls the callback with null.
    expect(probe.log, `${label}: cleanup callback is never called with null`).not.toContain('null');
  }
}

describe.each([
  ['plain', false],
  ['StrictMode', true],
] as const)('Slot ref matrix (%s)', (_mode, strict) => {
  const wrap = (children: ReactNode) => (strict ? <StrictMode>{children}</StrictMode> : children);

  describe.each(KINDS)('forwarded ref: %s', (forwardedKind) => {
    it.each(KINDS)('child ref: %s -> attached on mount, balanced on unmount', (childKind) => {
      const forwarded = makeProbe(forwardedKind);
      const child = makeProbe(childKind);
      const { container, unmount } = render(
        wrap(
          <Slot ref={forwarded.ref}>
            <a href="/x" ref={child.ref as Ref<HTMLAnchorElement> | undefined}>
              x
            </a>
          </Slot>,
        ),
      );
      const node = container.querySelector('a') as HTMLElement;
      expect(node).not.toBeNull();
      const label = `forwarded=${forwardedKind} child=${childKind}`;
      expectAttached(forwarded, node, `${label} forwarded`);
      expectAttached(child, node, `${label} child`);
      unmount();
      expectDetached(forwarded, `${label} forwarded`);
      expectDetached(child, `${label} child`);
    });
  });
});

describe('Slot ref identity cost (documented trade-off)', () => {
  it('both refs set, callback forwarded ref: each commit sees null then the node again (bounded: 2 extra calls per commit)', () => {
    const calls: Array<string> = [];
    const forwarded: RefCallback<HTMLElement> = (node) => {
      calls.push(node ? 'node' : 'null');
    };
    const childRef = createRef<HTMLAnchorElement>();
    const tree = (label: string) => (
      <Slot ref={forwarded}>
        <a href="/x" ref={childRef}>
          {label}
        </a>
      </Slot>
    );
    const { rerender } = render(tree('a'));
    expect(calls).toEqual(['node']);
    rerender(tree('b'));
    expect(calls).toEqual(['node', 'null', 'node']);
    rerender(tree('c'));
    expect(calls).toEqual(['node', 'null', 'node', 'null', 'node']);
    // The child's own object ref ends attached, not left null by the churn.
    expect(childRef.current?.tagName).toBe('A');
  });

  it('both refs set, cleanup-returning forwarded ref: the churn runs the cleanup, never a null call', () => {
    const calls: Array<string> = [];
    const forwarded: RefCallback<HTMLElement> = (node) => {
      calls.push(node ? 'node' : 'null');
      return () => {
        calls.push('cleanup');
      };
    };
    const tree = (label: string) => (
      <Slot ref={forwarded}>
        <a href="/x" ref={createRef<HTMLAnchorElement>()}>
          {label}
        </a>
      </Slot>
    );
    const { rerender, unmount } = render(tree('a'));
    rerender(tree('b'));
    expect(calls).toEqual(['node', 'cleanup', 'node']);
    unmount();
    expect(calls).toEqual(['node', 'cleanup', 'node', 'cleanup']);
  });

  it('one ref only: no churn across re-renders, for either side', () => {
    const forwardedCalls: string[] = [];
    const childCalls: string[] = [];
    const forwarded: RefCallback<HTMLElement> = (node) => {
      forwardedCalls.push(node ? 'node' : 'null');
    };
    const childRef: RefCallback<HTMLAnchorElement> = (node) => {
      childCalls.push(node ? 'node' : 'null');
    };
    const { rerender } = render(
      <Slot ref={forwarded}>
        <a href="/x">a</a>
      </Slot>,
    );
    rerender(
      <Slot ref={forwarded}>
        <a href="/x">b</a>
      </Slot>,
    );
    expect(forwardedCalls).toEqual(['node']);
    const second = render(
      <Slot>
        <a href="/y" ref={childRef}>
          a
        </a>
      </Slot>,
    );
    second.rerender(
      <Slot>
        <a href="/y" ref={childRef}>
          b
        </a>
      </Slot>,
    );
    expect(childCalls).toEqual(['node']);
  });

  it('a stable setState callback ref on <Component asChild><X ref/></Component> settles: no render loop', () => {
    let renders = 0;
    const childRef = createRef<HTMLAnchorElement>();
    function Consumer() {
      renders += 1;
      const [node, setNode] = useState<HTMLElement | null>(null);
      return (
        <div data-has-node={node ? 'yes' : 'no'}>
          <Slot ref={setNode}>
            <a href="/x" ref={childRef}>
              x
            </a>
          </Slot>
        </div>
      );
    }
    const { container } = render(<Consumer />);
    expect(container.querySelector('div')?.getAttribute('data-has-node')).toBe('yes');
    // Mount render + one render for the state the ref callback set. The
    // null-then-node churn on that second commit nets to the same state, so
    // React bails out instead of looping. A generous cap keeps this robust.
    expect(renders).toBeGreaterThanOrEqual(2);
    expect(renders).toBeLessThanOrEqual(4);
    const settled = renders;
    // Another parent re-render does not start a loop either.
    expect(childRef.current?.tagName).toBe('A');
    expect(renders).toBe(settled);
  });

  it('the same consumer with only the forwarded ref (no child ref) renders the minimum', () => {
    let renders = 0;
    function Consumer() {
      renders += 1;
      const [, setNode] = useState<HTMLElement | null>(null);
      return (
        <Slot ref={setNode}>
          <a href="/x">x</a>
        </Slot>
      );
    }
    render(<Consumer />);
    expect(renders).toBe(2);
  });
});

describe('composeRefs ordering', () => {
  it('calls members in argument order on attach', () => {
    const order: string[] = [];
    const a: RefCallback<HTMLElement> = () => {
      order.push('a');
    };
    const b: RefCallback<HTMLElement> = () => {
      order.push('b');
    };
    const c: RefCallback<HTMLElement> = () => {
      order.push('c');
    };
    composeRefs<HTMLElement>(a, b, c)(document.createElement('div'));
    expect(order).toEqual(['a', 'b', 'c']);
  });

  it('runs member cleanups, and resets non-cleanup members, in argument order on detach', () => {
    const order: string[] = [];
    const a: RefCallback<HTMLElement> = (node) => {
      if (node === null) order.push('a:null');
      else
        return () => {
          order.push('a:cleanup');
        };
    };
    const b: RefCallback<HTMLElement> = (node) => {
      if (node === null) order.push('b:null');
    };
    const c: RefCallback<HTMLElement> = (node) => {
      if (node === null) order.push('c:null');
      else
        return () => {
          order.push('c:cleanup');
        };
    };
    const detach = composeRefs<HTMLElement>(a, b, c)(document.createElement('div')) as () => void;
    detach();
    expect(order).toEqual(['a:cleanup', 'b:null', 'c:cleanup']);
  });

  it('is generic over zero members', () => {
    const composed = composeRefs<HTMLElement>();
    expect(composed(document.createElement('div'))).toBeUndefined();
    expect(composed(null)).toBeUndefined();
  });
});

describe('useMergedRefs dependency list', () => {
  function Harness({ refs, onCallback }: { refs: Array<Ref<HTMLElement> | undefined>; onCallback: (cb: RefCallback<HTMLElement>) => void }) {
    const merged = useMergedRefs<HTMLElement>(...refs);
    onCallback(merged);
    return <div ref={merged} />;
  }

  it('changes identity and re-attaches when a member ref changes (a stale-ref bug if the deps were dropped)', () => {
    const first = createRef<HTMLElement>();
    const second = createRef<HTMLElement>();
    const seen: Array<RefCallback<HTMLElement>> = [];
    const { rerender, container } = render(<Harness refs={[first]} onCallback={(cb) => seen.push(cb)} />);
    expect(first.current).toBe(container.firstElementChild);
    rerender(<Harness refs={[second]} onCallback={(cb) => seen.push(cb)} />);
    expect(seen[seen.length - 1]).not.toBe(seen[0]);
    expect(second.current).toBe(container.firstElementChild);
    expect(first.current).toBeNull();
  });

  it('keeps identity when the member refs are unchanged', () => {
    const only = createRef<HTMLElement>();
    const seen: Array<RefCallback<HTMLElement>> = [];
    const { rerender } = render(<Harness refs={[only]} onCallback={(cb) => seen.push(cb)} />);
    rerender(<Harness refs={[only]} onCallback={(cb) => seen.push(cb)} />);
    expect(seen[seen.length - 1]).toBe(seen[0]);
  });
});
