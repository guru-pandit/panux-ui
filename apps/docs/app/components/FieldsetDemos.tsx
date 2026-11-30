'use client';

// Live demos for fieldset.mdx. A client module: the demos hold state and handlers. The
// server-rendered counterpart (a Fieldset rendered in a Server Component) is
// FormsServerDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`, so this
// file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the Fieldset API: `useControlState` (a readout of how
// many controls inside an element the browser reports as disabled), `useDescribedBy` (a readout
// of an element's aria-describedby, resolved to the text of the elements it lists) and the
// layout classes in FieldsetDemos.module.css. The page prints the DOM's own answer, so what the
// text says is what the browser holds. Every prop, value and handler a reader would copy is in
// the demo's own source.

import { Button } from '@panux-ui/react/button';
import { Field } from '@panux-ui/react/field';
import { Fieldset } from '@panux-ui/react/fieldset';
import { Group } from '@panux-ui/react/group';
import { Input } from '@panux-ui/react/input';
import { Textarea } from '@panux-ui/react/textarea';
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Example } from './Example';
import fieldStyles from './FieldDemos.module.css';
import styles from './FieldsetDemos.module.css';

// How many of the inputs and textareas inside an element the browser reports as disabled
// (`:disabled`), re-read when an attribute changes. Docs scaffolding.
function useControlState(ref: RefObject<HTMLElement | null>): string {
  const [text, setText] = useState('');
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const read = () => {
      const controls = Array.from(element.querySelectorAll('input, textarea'));
      const disabled = controls.filter((control) => control.matches(':disabled')).length;
      setText(`${disabled} of ${controls.length} controls disabled`);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(element, { attributes: true, subtree: true, attributeFilter: ['disabled'] });
    return () => observer.disconnect();
  }, [ref]);
  return text;
}

// The aria-describedby of an element, resolved to the text of the elements it lists, re-read when
// the attribute changes. Docs scaffolding: before hydration the attribute is not there.
function useDescribedBy(ref: RefObject<HTMLElement | null>): string {
  const [text, setText] = useState('');
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const read = () => {
      const ids = (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      const texts = ids.map((id) => document.getElementById(id)?.textContent ?? id);
      setText(texts.length === 0 ? 'none' : texts.map((t) => `"${t}"`).join(', then '));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(element, { attributes: true, attributeFilter: ['aria-describedby'] });
    return () => observer.disconnect();
  }, [ref]);
  return text;
}

export function FieldsetUsageExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Fieldset.Root>
          <Fieldset.Legend>Profile</Fieldset.Legend>
          <Fieldset.Description>Shown on your public page.</Fieldset.Description>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada Lovelace" />
          </Field.Root>
          <Field.Root>
            <Field.Label>Bio</Field.Label>
            <Textarea rows={3} defaultValue="Wrote the first program." />
          </Field.Root>
        </Fieldset.Root>
      </div>
    </Example>
  );
}

export function FieldsetLegendExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Fieldset.Root>
          <Fieldset.Legend>Short legend</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada" />
          </Field.Root>
        </Fieldset.Root>
        <Fieldset.Root>
          <Fieldset.Legend>
            A long legend wraps onto as many lines as it needs and never overflows the group
          </Fieldset.Legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada" />
          </Field.Root>
        </Fieldset.Root>
        <Fieldset.Root>
          <Fieldset.Legend>Legend and description</Fieldset.Legend>
          <Fieldset.Description>The description sits under the legend.</Fieldset.Description>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada" />
          </Field.Root>
        </Fieldset.Root>
      </div>
    </Example>
  );
}

export function FieldsetDisabledExample() {
  const enabledRef = useRef<HTMLFieldSetElement>(null);
  const disabledRef = useRef<HTMLFieldSetElement>(null);
  const enabledState = useControlState(enabledRef);
  const disabledState = useControlState(disabledRef);
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <Fieldset.Root ref={enabledRef}>
            <Fieldset.Legend>Enabled</Fieldset.Legend>
            <Field.Root>
              <Field.Label>Name</Field.Label>
              <Input defaultValue="Ada Lovelace" />
            </Field.Root>
            <Field.Root>
              <Field.Label>Bio</Field.Label>
              <Textarea rows={2} defaultValue="Wrote the first program." />
            </Field.Root>
          </Fieldset.Root>
          <p className={styles.readout}>{enabledState}</p>
        </div>
        <div className={styles.cell}>
          <Fieldset.Root ref={disabledRef} disabled>
            <Fieldset.Legend>Disabled</Fieldset.Legend>
            <Field.Root>
              <Field.Label>Name</Field.Label>
              <Input defaultValue="Ada Lovelace" />
            </Field.Root>
            <Field.Root>
              <Field.Label>Bio</Field.Label>
              <Textarea rows={2} defaultValue="Wrote the first program." />
            </Field.Root>
          </Fieldset.Root>
          <p className={styles.readout}>{disabledState}</p>
        </div>
      </div>
    </Example>
  );
}

export function FieldsetInvalidExample() {
  const [touched, setTouched] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const missing = touched && email === '' && phone === '';
  return (
    <Example>
      <div className={styles.grid}>
        <Fieldset.Root>
          <Fieldset.Legend>Valid</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Email</Field.Label>
            <Input type="email" defaultValue="ada@example.com" />
          </Field.Root>
          <Fieldset.Error>Never shown while the group is valid.</Fieldset.Error>
        </Fieldset.Root>
        <Fieldset.Root invalid>
          <Fieldset.Legend>Invalid</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Email</Field.Label>
            <Input type="email" />
          </Field.Root>
          <Fieldset.Error>Give at least one way to reach you.</Fieldset.Error>
        </Fieldset.Root>
        <Fieldset.Root invalid={missing}>
          <Fieldset.Legend>Contact (at least one)</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Email</Field.Label>
            <Input type="email" onValueChange={setEmail} />
          </Field.Root>
          <Field.Root>
            <Field.Label>Phone</Field.Label>
            <Input type="tel" onValueChange={setPhone} />
          </Field.Root>
          <Fieldset.Error>Give an email or a phone number.</Fieldset.Error>
          <Group>
            <Button size="sm" variant="outline" colorScheme="neutral" onClick={() => setTouched(true)}>
              Check
            </Button>
          </Group>
        </Fieldset.Root>
      </div>
    </Example>
  );
}

export function FieldsetDescriptionExample() {
  const plainRef = useRef<HTMLFieldSetElement>(null);
  const invalidRef = useRef<HTMLFieldSetElement>(null);
  const plain = useDescribedBy(plainRef);
  const invalid = useDescribedBy(invalidRef);
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <Fieldset.Root ref={plainRef}>
            <Fieldset.Legend>With a description</Fieldset.Legend>
            <Fieldset.Description>Shown on your public page.</Fieldset.Description>
            <Field.Root>
              <Field.Label>Name</Field.Label>
              <Input defaultValue="Ada Lovelace" />
            </Field.Root>
          </Fieldset.Root>
          <p className={styles.readout}>
            Group <code>aria-describedby</code>: {plain}
          </p>
        </div>
        <div className={styles.cell}>
          <Fieldset.Root ref={invalidRef} invalid>
            <Fieldset.Legend>With a description and an error</Fieldset.Legend>
            <Fieldset.Description>Shown on your public page.</Fieldset.Description>
            <Field.Root>
              <Field.Label>Name</Field.Label>
              <Input defaultValue="Ada Lovelace" />
            </Field.Root>
            <Fieldset.Error>Check the name.</Fieldset.Error>
          </Fieldset.Root>
          <p className={styles.readout}>
            Group <code>aria-describedby</code>: {invalid}
          </p>
        </div>
      </div>
    </Example>
  );
}

export function FieldsetWithFieldsExample() {
  const placements = ['stacked', 'floating', 'inline', 'inside'] as const;
  return (
    <Example>
      <div className={styles.wide}>
        <Fieldset.Root>
          <Fieldset.Legend>Label placements</Fieldset.Legend>
          <Fieldset.Description>
            Each Field keeps its own placement inside the group.
          </Fieldset.Description>
          {placements.map((placement) => (
            <Field.Root key={placement} labelPlacement={placement}>
              <Field.Label>Name ({placement})</Field.Label>
              <Input defaultValue="Ada Lovelace" />
            </Field.Root>
          ))}
          <Field.Root labelPlacement="floating">
            <Field.Label>Bio</Field.Label>
            <Textarea rows={2} defaultValue="Wrote the first program." />
          </Field.Root>
        </Fieldset.Root>
      </div>
    </Example>
  );
}

export function FieldsetControlInLegendExample() {
  const ref = useRef<HTMLFieldSetElement>(null);
  const legendRef = useRef<HTMLLegendElement>(null);
  const state = useControlState(ref);
  const legendState = useControlState(legendRef);
  return (
    <Example>
      <div className={styles.stack}>
        <Fieldset.Root ref={ref} disabled>
          <Fieldset.Legend ref={legendRef}>
            <Input aria-label="Group name" defaultValue="Billing" />
          </Fieldset.Legend>
          <Field.Root>
            <Field.Label>Card holder</Field.Label>
            <Input defaultValue="Ada Lovelace" />
          </Field.Root>
        </Fieldset.Root>
        <p className={styles.readout}>
          Whole group: {state}. Inside the legend: {legendState}.
        </p>
      </div>
    </Example>
  );
}

export function FieldsetNestedExample() {
  const outerRef = useRef<HTMLFieldSetElement>(null);
  const innerRef = useRef<HTMLFieldSetElement>(null);
  const enabledOuterRef = useRef<HTMLFieldSetElement>(null);
  const disabledInnerRef = useRef<HTMLFieldSetElement>(null);
  const outer = useControlState(outerRef);
  const inner = useControlState(innerRef);
  const enabledOuter = useControlState(enabledOuterRef);
  const disabledInner = useControlState(disabledInnerRef);
  return (
    <Example>
      <div className={styles.grid}>
        <div className={styles.cell}>
          <Fieldset.Root ref={outerRef} disabled>
            <Fieldset.Legend>Disabled outer group</Fieldset.Legend>
            <Field.Root>
              <Field.Label>Email</Field.Label>
              <Input defaultValue="ada@example.com" />
            </Field.Root>
            <Fieldset.Root ref={innerRef}>
              <Fieldset.Legend>Inner group, not disabled itself</Fieldset.Legend>
              <Field.Root>
                <Field.Label>Billing name</Field.Label>
                <Input defaultValue="Ada Lovelace" />
              </Field.Root>
            </Fieldset.Root>
          </Fieldset.Root>
          <p className={styles.readout}>
            Outer: {outer}. Inner: {inner}.
          </p>
        </div>
        <div className={styles.cell}>
          <Fieldset.Root ref={enabledOuterRef}>
            <Fieldset.Legend>Enabled outer group</Fieldset.Legend>
            <Field.Root>
              <Field.Label>Email</Field.Label>
              <Input defaultValue="ada@example.com" />
            </Field.Root>
            <Fieldset.Root ref={disabledInnerRef} disabled>
              <Fieldset.Legend>Disabled inner group</Fieldset.Legend>
              <Field.Root>
                <Field.Label>Billing name</Field.Label>
                <Input defaultValue="Ada Lovelace" />
              </Field.Root>
            </Fieldset.Root>
          </Fieldset.Root>
          <p className={styles.readout}>
            Outer: {enabledOuter}. Inner: {disabledInner}.
          </p>
        </div>
      </div>
    </Example>
  );
}

export function FieldsetAsChildExample() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [labelledBy, setLabelledBy] = useState('');
  const state = useControlState(hostRef);
  useEffect(() => {
    const element = hostRef.current;
    if (!element) return undefined;
    const read = () => {
      const id = element.getAttribute('aria-labelledby');
      const target = id ? document.getElementById(id) : null;
      setLabelledBy(target?.textContent ? `"${target.textContent}"` : 'none');
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(element, { attributes: true, attributeFilter: ['aria-labelledby'] });
    return () => observer.disconnect();
  }, [hostRef]);
  return (
    <Example>
      <div className={styles.stack}>
        <Fieldset.Root asChild disabled>
          <div role="group" ref={hostRef}>
            <Fieldset.Legend asChild>
              <h4 className={styles.heading}>Shipping address</h4>
            </Fieldset.Legend>
            <Field.Root>
              <Field.Label>Street</Field.Label>
              <Input defaultValue="12 Ada Street" />
            </Field.Root>
          </div>
        </Fieldset.Root>
        <p className={styles.readout}>
          The div is named by <code>aria-labelledby</code>: {labelledBy}. {state}. The div carries no{' '}
          <code>disabled</code> attribute; the controls are disabled through context.
        </p>
      </div>
    </Example>
  );
}

export function FieldsetStylingExample() {
  return (
    <Example>
      <div className={styles.grid}>
        <Fieldset.Root
          style={{ '--panux-fieldset-gap': 'var(--panux-space-5)' } as CSSProperties}
        >
          <Fieldset.Legend>Roomy group</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada" />
          </Field.Root>
          <Field.Root>
            <Field.Label>Email</Field.Label>
            <Input defaultValue="ada@example.com" />
          </Field.Root>
        </Fieldset.Root>
        <Fieldset.Root
          invalid
          style={
            {
              '--panux-fieldset-legend-color': 'var(--panux-accent-text)',
              '--panux-fieldset-legend-font-size': 'var(--panux-font-size-lg)',
              '--panux-fieldset-error-color': 'var(--panux-danger-solid)',
            } as CSSProperties
          }
        >
          <Fieldset.Legend>Larger accent legend</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input defaultValue="Ada" />
          </Field.Root>
          <Fieldset.Error>Only the legend and the message changed.</Fieldset.Error>
        </Fieldset.Root>
      </div>
    </Example>
  );
}

export function FieldsetClassNameStylingExample() {
  return (
    <Example>
      <div className={styles.stack}>
        <Fieldset.Root className={styles.card}>
          <Fieldset.Legend>Invite</Fieldset.Legend>
          <Field.Root>
            <Field.Label>Code</Field.Label>
            <Input defaultValue="PNX-2048" />
          </Field.Root>
        </Fieldset.Root>
      </div>
    </Example>
  );
}

export function FieldsetCompositionExample() {
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  return (
    <Example>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmitted(`${String(data.get('name'))} / ${String(data.get('bio')).length} characters`);
        }}
      >
        <Fieldset.Root disabled={locked}>
          <Fieldset.Legend>Profile</Fieldset.Legend>
          <Fieldset.Description>Shown on your public page.</Fieldset.Description>
          <Field.Root required>
            <Field.Label>Name</Field.Label>
            <Input name="name" autoComplete="name" />
            <Field.Error />
          </Field.Root>
          <Field.Root>
            <Field.Label>Bio</Field.Label>
            <Textarea name="bio" rows={3} />
          </Field.Root>
        </Fieldset.Root>
        <Group>
          <Button type="submit">Save</Button>
          <Button
            type="button"
            variant="outline"
            colorScheme="neutral"
            onClick={() => setLocked((previous) => !previous)}
          >
            {locked ? 'Unlock the group' : 'Lock the group'}
          </Button>
        </Group>
        <p className={fieldStyles.readout} aria-live="polite">
          {submitted === null ? 'Nothing submitted yet.' : `Submitted: ${submitted}`}
        </p>
      </form>
    </Example>
  );
}
