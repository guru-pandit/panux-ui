'use client';

import {
  Children,
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type MutableRefObject,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { anchorPosition } from '../anchorPosition';
import { getFieldStateProps, joinIds, type FieldStateProps } from '../fieldState/fieldState';
import { useFieldCompositeControl, useFieldContext } from '../Field/Field';
import {
  mergeItemFlags,
  useControlFlags,
  useFormReset,
  useRequiredContext,
  type ControlFlags,
} from '../controlShared';
import {
  EMPTY_TYPEAHEAD,
  firstEnabledIndex,
  lastEnabledIndex,
  nextEnabledIndex,
  pageEnabledIndex,
  previousEnabledIndex,
  foldText,
  typeahead,
  type TypeaheadState,
} from '../listShared';
import { Portal } from '../Portal/Portal';
import { Slot } from '../Slot/Slot';
import { resolveStreamedChild } from '../Slot/streamedChild';
import { useControllableState } from '../useControllableState/useControllableState';
import { useDismissable } from '../useDismissable/useDismissable';
import { useMergedRefs } from '../useMergedRefs/useMergedRefs';
import { visuallyHiddenStyle } from '../VisuallyHidden/visuallyHiddenStyle';
import { warnOnce } from '../warn/warn';

/** One registered `Select.Item`, as the collection holds it. */
interface ItemRecord {
  element: HTMLElement;
  value: string;
  /** The text typeahead matches and `Select.Value` shows. */
  text: string;
  disabled: boolean;
}

/** Where the highlight starts when the list opens. */
type OpenTarget = 'first' | 'last' | 'selected-first' | 'selected-last' | { value: string };

/** The state of a select, as the parts below the Root read it. */
export interface SelectContextValue {
  /** The selected value, `''` when nothing is selected. */
  value: string;
  /** Whether the list is open. */
  open: boolean;
  disabled: boolean;
  required: boolean;
  readOnly: boolean;
  invalid: boolean;
}

interface FieldEvents {
  onBlur(): void;
  onChange(): void;
}

interface SelectInternalContext extends SelectContextValue {
  flags: ControlFlags;
  stateProps: FieldStateProps;
  name: string | undefined;
  triggerRef: RefObject<HTMLButtonElement | null>;
  hiddenRef: RefObject<HTMLSelectElement | null>;
  contentRef: MutableRefObject<HTMLElement | null>;
  contentEl: HTMLElement | null;
  setContentEl(element: HTMLElement | null): void;
  viewportEl: HTMLElement | null;
  setViewportEl(element: HTMLElement | null): void;
  highlighted: string | null;
  setHighlighted(value: string | null): void;
  getItems(): ItemRecord[];
  upsertItem(element: HTMLElement, record: Omit<ItemRecord, 'element'>): void;
  removeItem(element: HTMLElement): void;
  /** Asks the Root to look at the items' document order once this batch of renders is done (a keyed reorder moves DOM nodes without registering anything). */
  checkOrder(): void;
  /** Selects `value` and closes the list (a no-op while read-only or disabled). */
  commit(value: string): void;
  /** Opens or closes the list; closing may hand focus back to the Trigger. */
  setOpen(next: boolean, restoreFocus?: boolean): void;
  /** Opens the list with the highlight placed by `target`. */
  openWith(target: OpenTarget): void;
  fieldEvents: MutableRefObject<FieldEvents>;
  latestValue: MutableRefObject<string>;
  typeaheadState: MutableRefObject<TypeaheadState>;
  /** The folded (`foldText`) label of an item, computed once per item record (a record is replaced when its text changes). */
  foldedLabel(item: ItemRecord): string;
}

const SelectContext = createContext<SelectInternalContext | null>(null);

/** The state of the surrounding `Select.Root`. It throws outside one, naming `part`. */
export function useSelectContext(part = 'useSelectContext'): SelectContextValue {
  const { value, open, disabled, required, readOnly, invalid } = useRequiredContext(
    SelectContext,
    part,
    'Select.Root',
  );
  return { value, open, disabled, required, readOnly, invalid };
}

interface GroupContextValue {
  flags: ControlFlags;
  labelId: string;
  setLabelId(id: string | undefined): void;
}

const GroupContext = createContext<GroupContextValue | null>(null);

interface ItemContextValue {
  selected: boolean;
  textRef: MutableRefObject<HTMLElement | null>;
}

const ItemContext = createContext<ItemContextValue | null>(null);

const MAX_HEIGHT_VARIABLE = '--panux-select-content-max-height';
const CSS_KEYWORD = /^(?:none|auto|inherit|initial|unset|revert|revert-layer|fit-content|max-content|min-content)$/i;
// The server-side fallback (no CSS.supports): linear, no overlapping quantifiers, no `;`, `{` or `}`, and a length cap.
const MAX_HEIGHT_LENGTH = 64;
const CSS_LENGTH =
  /^(?:(?:\d+|\d*\.\d+)(?:px|r?em|ch|ex|cm|mm|in|pt|pc|%|[dsl]?v(?:h|w|min|max)|cqh|cqw)|(?:calc|min|max|clamp|var|env)\([^;{}]+\))$/i;

/** Whether `value` is a CSS length a `max-height` can take (a keyword such as `none` is not: the recipe wraps it in `min()`). */
function isValidMaxHeight(value: string): boolean {
  const text = value.trim();
  if (text === '' || text.length > MAX_HEIGHT_LENGTH || /[;{}]/.test(text) || CSS_KEYWORD.test(text)) return false;
  if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
    return CSS.supports('max-height', text);
  }
  return CSS_LENGTH.test(text);
}

/** The CSS value for `maxHeight`, or `undefined` when none was given; `invalid` is true when one was given and cannot be used. */
function resolveMaxHeight(maxHeight: number | string | undefined): { css: string | undefined; invalid: boolean } {
  if (maxHeight === undefined) return { css: undefined, invalid: false };
  if (typeof maxHeight === 'number') {
    return Number.isFinite(maxHeight) && maxHeight > 0
      ? { css: `${maxHeight}px`, invalid: false }
      : { css: undefined, invalid: true };
  }
  return isValidMaxHeight(maxHeight)
    ? { css: maxHeight.trim(), invalid: false }
    : { css: undefined, invalid: true };
}

function compareItems(a: ItemRecord, b: ItemRecord): number {
  if (a.element === b.element) return 0;
  return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

function cleanText(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

export interface SelectRootProps {
  /** The selected value, which makes the select controlled. `''` means nothing is selected. */
  value?: string;
  /**
   * The starting value of an uncontrolled select, which a form reset returns to.
   * @default ''
   */
  defaultValue?: string;
  /** Called with the new value when an item is chosen (or the browser autofills the hidden select). Not called for a form reset or a prop change. */
  onValueChange?: (value: string) => void;
  /** Whether the list is open, which makes the open state controlled. */
  open?: boolean;
  /**
   * Whether an uncontrolled select starts open.
   * @default false
   */
  defaultOpen?: boolean;
  /** Called when the list opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** The `name` the hidden native `<select>` submits the value under. */
  name?: string;
  /** The id of the `<form>` the hidden select belongs to, when it is not inside it. */
  form?: string;
  /** The `autocomplete` token of the hidden select, so a browser can autofill it (for example `country`). */
  autoComplete?: string;
  /** Disables the trigger and the list. A disabled Field or Fieldset disables it too. */
  disabled?: boolean;
  /** Makes the select required, so an empty value blocks a native submit. */
  required?: boolean;
  /** Keeps the list closed and sets `aria-readonly`; the value still submits. */
  readOnly?: boolean;
  /** Marks the select invalid on its own, OR-ed with the surrounding Field's state. */
  invalid?: boolean;
  children?: ReactNode;
}

/**
 * Owns the state of one select and renders no element of its own: it provides
 * the context to `Select.Trigger` and `Select.Content`, and renders the hidden
 * native `<select>` that carries the form value. That makes it a documented
 * exception to the ref and DOM-props rule: there is nothing for a `ref` or a
 * `className` to land on.
 *
 * The value is a string (`''` is none) through `useControllableState`
 * (`value` / `defaultValue` / `onValueChange`), the open state is controlled or
 * uncontrolled the same way (`open` / `defaultOpen` / `onOpenChange`), and an
 * uncontrolled select returns to its default when its form resets. The hidden
 * `<select>` is rendered by the server with the current value (so a form has
 * the value from first paint), mirrors every item after hydration, and is the
 * element that carries `name`, `form`, `autoComplete`, `required` and the
 * native validity; a browser autofill changes it and the select follows. It is
 * visually hidden, out of the tab order and `aria-hidden`, and focusing it
 * (a blocked submit does) moves focus to the Trigger.
 */
export function SelectRoot({
  value: valueProp,
  defaultValue = '',
  onValueChange,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  name,
  form,
  autoComplete,
  disabled,
  required,
  readOnly,
  invalid,
  children,
}: SelectRootProps) {
  const flags = useControlFlags({ disabled, required, readOnly, invalid });
  const stateProps = getFieldStateProps({
    invalid: flags.invalid,
    validating: flags.validating,
    required: flags.required,
    disabled: flags.disabled,
    readOnly: flags.readOnly,
  });
  const [version, bump] = useReducer((count: number) => count + 1, 0);
  const silent = useRef(false);
  const [value, setValueRaw] = useControllableState<string>({
    value: valueProp,
    defaultValue,
    onChange: (next) => {
      if (!silent.current) onValueChange?.(next);
    },
    name: 'Select',
  });
  const [open, setOpenRaw] = useControllableState<boolean>({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    name: 'Select (open)',
  });
  const [highlighted, setHighlightedState] = useState<string | null>(null);
  const [contentEl, setContentEl] = useState<HTMLElement | null>(null);
  const [viewportEl, setViewportEl] = useState<HTMLElement | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const hiddenRef = useRef<HTMLSelectElement | null>(null);
  const contentRef = useRef<HTMLElement | null>(null);
  const fieldEvents = useRef<FieldEvents>({ onBlur: () => {}, onChange: () => {} });
  const latestValue = useRef(value);
  const typeaheadState = useRef<TypeaheadState>(EMPTY_TYPEAHEAD);
  const records = useRef(new Map<HTMLElement, ItemRecord>());
  const folded = useRef(new WeakMap<ItemRecord, string>());
  const foldedLabel = useCallback((item: ItemRecord) => {
    let text = folded.current.get(item);
    if (text === undefined) {
      text = foldText(item.text);
      folded.current.set(item, text);
    }
    return text;
  }, []);

  // Everything the stable callbacks below read, refreshed after every render.
  const latest = useRef({ open, value, highlighted, flags, setOpenRaw, setValueRaw });
  useLayoutEffect(() => {
    latest.current = { open, value, highlighted, flags, setOpenRaw, setValueRaw };
    latestValue.current = value;
  });

  const getItems = useCallback(
    () => [...records.current.values()].sort(compareItems),
    [],
  );
  const upsertItem = useCallback((element: HTMLElement, next: Omit<ItemRecord, 'element'>) => {
    const existing = records.current.get(element);
    if (
      existing &&
      existing.value === next.value &&
      existing.text === next.text &&
      existing.disabled === next.disabled
    ) {
      return;
    }
    records.current.set(element, { element, ...next });
    bump();
  }, []);
  const removeItem = useCallback((element: HTMLElement) => {
    if (records.current.delete(element)) bump();
  }, []);

  // A keyed reorder moves DOM nodes and registers nothing, so the order the hidden select was rendered with is compared with the DOM once per batch.
  const renderedOrder = useRef('');
  const orderCheckPending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const orderOf = useCallback(
    () => getItems().map((item) => item.value).join('\u0000'),
    [getItems],
  );
  const checkOrder = useCallback(() => {
    if (orderCheckPending.current) return;
    orderCheckPending.current = true;
    queueMicrotask(() => {
      orderCheckPending.current = false;
      if (mounted.current && orderOf() !== renderedOrder.current) bump();
    });
  }, [orderOf]);

  const setHighlighted = useCallback((next: string | null) => {
    latest.current.highlighted = next;
    setHighlightedState(next);
  }, []);

  const restoreTriggerFocus = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const active = document.activeElement;
    if (active === trigger) return;
    // Focus that is still inside the list or lost to the page is brought back; focus that moved to another control stays there.
    if (!active || active === document.body || contentRef.current?.contains(active)) {
      trigger.focus({ preventScroll: true });
    }
  }, []);

  const setOpen = useCallback(
    (next: boolean, restoreFocus = false) => {
      const current = latest.current;
      if (next && (current.flags.disabled || current.flags.readOnly)) return;
      if (next !== current.open) {
        current.open = next;
        current.setOpenRaw(next);
      }
      if (!next) {
        setHighlighted(null);
        if (restoreFocus) restoreTriggerFocus();
      }
    },
    [restoreTriggerFocus, setHighlighted],
  );

  const openWith = useCallback(
    (target: OpenTarget) => {
      const current = latest.current;
      if (current.flags.disabled || current.flags.readOnly) return;
      const items = getItems();
      const disabledFlags = items.map((item) => item.disabled);
      const selectedIndex = items.findIndex((item) => item.value === current.value && !item.disabled);
      let index: number;
      if (typeof target === 'object') index = items.findIndex((item) => item.value === target.value);
      else if (target === 'first') index = firstEnabledIndex(disabledFlags);
      else if (target === 'last') index = lastEnabledIndex(disabledFlags);
      else if (selectedIndex >= 0) index = selectedIndex;
      else index = target === 'selected-first' ? firstEnabledIndex(disabledFlags) : lastEnabledIndex(disabledFlags);
      setHighlighted(index >= 0 ? (items[index] as ItemRecord).value : null);
      setOpen(true);
    },
    [getItems, setHighlighted, setOpen],
  );

  const commit = useCallback(
    (next: string) => {
      const current = latest.current;
      if (current.flags.disabled || current.flags.readOnly) return;
      if (next !== latestValue.current) {
        latestValue.current = next;
        current.value = next;
        current.setValueRaw(next);
        fieldEvents.current.onChange();
      }
      setOpen(false, true);
    },
    [setOpen],
  );

  // An open list always has a highlight on an enabled item (a controlled `open`, a `defaultOpen` or late items arrive without `openWith`), a closed one has none.
  useLayoutEffect(() => {
    if (!open) {
      if (latest.current.highlighted !== null) setHighlighted(null);
      return;
    }
    const items = getItems();
    const current = latest.current.highlighted;
    if (current !== null && items.some((item) => item.value === current && !item.disabled)) return;
    const disabledFlags = items.map((item) => item.disabled);
    const selectedIndex = items.findIndex((item) => item.value === value && !item.disabled);
    const index = selectedIndex >= 0 ? selectedIndex : firstEnabledIndex(disabledFlags);
    const next = index >= 0 ? (items[index] as ItemRecord).value : null;
    if (next !== current) setHighlighted(next);
  }, [open, version, value, getItems, setHighlighted]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const seen = new Set<string>();
    for (const item of getItems()) {
      if (seen.has(item.value)) {
        warnOnce(
          'Select:duplicate-value',
          `Select has two items with the value "${item.value}". Item values must be unique: only the first is shown as selected by Select.Value, and the hidden select lists the value once.`,
        );
        break;
      }
      seen.add(item.value);
    }
  }, [version, getItems]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const items = getItems();
    if (value !== '' && items.length > 0 && !items.some((item) => item.value === value)) {
      warnOnce(
        'Select:value-not-found',
        `Select \`value\` "${value}" matches no Select.Item, so Select.Value shows nothing. The value still submits with the form. Give an item that value or set the value to ''.`,
      );
    }
  }, [version, value, getItems]);

  const handleHiddenChange = (event: ChangeEvent<HTMLSelectElement>) => {
    // Autofill (and a script) set the hidden select: follow it when it names an item, drop anything else.
    const next = event.target.value;
    if (flags.disabled || flags.readOnly) return;
    if (next !== '') {
      // A disabled item cannot be chosen, so autofill or a script cannot choose it either.
      const target = getItems().find((item) => item.value === next);
      if (!target || target.disabled) return;
    }
    commit(next);
  };

  useFormReset(
    () => hiddenRef.current,
    valueProp === undefined
      ? () => {
          silent.current = true;
          latestValue.current = defaultValue;
          setValueRaw(defaultValue);
          silent.current = false;
        }
      : undefined,
    () => {
      if (hiddenRef.current) hiddenRef.current.value = latestValue.current;
    },
  );

  const items = getItems();
  // What this render's hidden select was built from, kept for the order check above.
  const itemOrder = items.map((candidate) => candidate.value).join('\u0000');
  useLayoutEffect(() => {
    renderedOrder.current = itemOrder;
  });
  const listed = new Set<string>();
  const options: ReactNode[] = [];
  for (const item of items) {
    if (listed.has(item.value)) continue;
    listed.add(item.value);
    options.push(
      // A disabled option is not submitted when selected, so the current value stays enabled even on a disabled item.
      <option key={item.value} value={item.value} disabled={item.disabled && item.value !== value}>
        {item.text}
      </option>,
    );
  }
  // The current value is always an option, so the form submits it before (and without) its item mounting.
  if (value !== '' && !listed.has(value)) {
    options.push(
      <option key={value} value={value}>
        {value}
      </option>,
    );
  }

  const context: SelectInternalContext = {
    value,
    open,
    disabled: flags.disabled,
    required: flags.required,
    readOnly: flags.readOnly,
    invalid: flags.invalid,
    flags,
    stateProps,
    name,
    triggerRef,
    hiddenRef,
    contentRef,
    contentEl,
    setContentEl,
    viewportEl,
    setViewportEl,
    highlighted,
    setHighlighted,
    getItems,
    upsertItem,
    removeItem,
    checkOrder,
    commit,
    setOpen,
    openWith,
    fieldEvents,
    latestValue,
    typeaheadState,
    foldedLabel,
  };

  return (
    <SelectContext.Provider value={context}>
      {children}
      <select
        ref={hiddenRef}
        data-panux-select-native=""
        aria-hidden="true"
        tabIndex={-1}
        style={visuallyHiddenStyle}
        name={name}
        form={form}
        autoComplete={autoComplete}
        value={value}
        required={flags.required && !flags.readOnly}
        disabled={flags.disabled}
        onChange={handleHiddenChange}
        onFocus={() => triggerRef.current?.focus()}
      >
        <option value="" />
        {options}
      </select>
    </SelectContext.Provider>
  );
}

export interface SelectTriggerProps extends Omit<ComponentPropsWithoutRef<'button'>, 'type' | 'role'> {
  /** Render the single child element in place of the `<button>`, merging this component's props and ref onto it. Pass a `button` element: the component sets its type, role and state attributes. */
  asChild?: boolean;
}

/**
 * The `<button type="button" role="combobox">` that shows the selected value and
 * opens the list. It must be rendered inside `Select.Root`, otherwise it throws.
 * Focus stays on it while the list is open (`aria-activedescendant` names the
 * highlighted option, written after hydration, as `aria-controls` is). A mouse
 * or pen opens the list on press, a touch on tap, and a click that comes from a
 * `Field.Label` only focuses it. Inside a `Field.Root` it registers with the
 * Field (the label's `for` points at it), the hidden select is the element that
 * is validated, and a blocked form submit focuses it. Read-only keeps it closed.
 * It carries the Forms attributes (`data-invalid`, `data-validating`,
 * `data-required`, `data-disabled`, `data-readonly`), `data-state` (`open` or `closed`) and
 * `data-placeholder` while nothing is selected.
 *
 * @keyboard Enter => Opens the list with the selected item highlighted; while open, selects the highlighted item and closes.
 * @keyboard Space => Same as Enter, except that it joins the search while a typeahead search is under way.
 * @keyboard ArrowDown => Opens the list; while open, highlights the next enabled item.
 * @keyboard ArrowUp => Opens the list; while open, highlights the previous enabled item.
 * @keyboard Alt+ArrowUp => While open, selects the highlighted item and closes.
 * @keyboard Home => Opens the list on the first enabled item; while open, highlights it.
 * @keyboard End => Opens the list on the last enabled item; while open, highlights it.
 * @keyboard PageDown => While open, moves the highlight 10 enabled items down.
 * @keyboard PageUp => While open, moves the highlight 10 enabled items up.
 * @keyboard Escape => Closes the list without changing the value (the topmost layer only).
 * @keyboard Tab => Closes the list without choosing the highlighted item and moves focus on.
 */
export const SelectTrigger = forwardRef<HTMLButtonElement, SelectTriggerProps>(
  function SelectTrigger(
    {
      asChild,
      id,
      onKeyDown,
      onKeyUp,
      onPointerDown,
      onClick,
      onBlur,
      'aria-describedby': describedByProp,
      ...rest
    },
    ref,
  ) {
    const context = useRequiredContext(SelectContext, 'Select.Trigger', 'Select.Root');
    const merged = useMergedRefs<HTMLButtonElement>(ref, context.triggerRef as Ref<HTMLButtonElement>);
    const consumerId = id || undefined;
    const pressed = useRef(false);
    const labelClick = useRef(false);

    const composite = useFieldCompositeControl({
      elementRef: context.triggerRef,
      id: consumerId,
      labelMode: 'for',
      value: () => context.latestValue.current,
      validityTarget: () => context.hiddenRef.current,
      focus: () => context.triggerRef.current?.focus(),
      name: () => context.name,
      readOnly: () => context.readOnly,
    });
    const { fieldEvents } = context;
    useLayoutEffect(() => {
      fieldEvents.current = composite.events;
    });

    // `aria-controls` and `aria-activedescendant` are written to the DOM, never rendered: the server markup holds no element they could name, and React does not patch an attribute that differs at hydration.
    useLayoutEffect(() => {
      const element = context.triggerRef.current;
      if (!element) return;
      const listboxId = context.viewportEl?.id;
      if (listboxId) element.setAttribute('aria-controls', listboxId);
      else element.removeAttribute('aria-controls');
      const activeId =
        context.open && context.highlighted !== null
          ? context.getItems().find((item) => item.value === context.highlighted)?.element.id
          : undefined;
      if (activeId) element.setAttribute('aria-activedescendant', activeId);
      else element.removeAttribute('aria-activedescendant');
    });

    useEffect(() => {
      if (process.env.NODE_ENV === 'production') return;
      const element = context.triggerRef.current;
      if (element && element.tagName !== 'BUTTON') {
        warnOnce(
          'Select:trigger-asChild-not-button',
          'Select.Trigger `asChild` needs a <button> child. Another element is not focusable by default, is not activated by Enter and Space, and is not a labelable form control, so a Field.Label cannot name it.',
        );
      }
    }, [context.triggerRef]);

    // A `<label for>` click is forwarded to the trigger as a click with no press before it: it must only focus.
    useEffect(() => {
      const onDocumentClick = (event: globalThis.MouseEvent) => {
        const trigger = context.triggerRef.current;
        const target = event.target;
        if (!trigger || !(target instanceof Element) || trigger.contains(target)) return;
        const label = target.closest('label');
        if (label && label.control === trigger) {
          labelClick.current = true;
          setTimeout(() => {
            labelClick.current = false;
          }, 0);
        }
      };
      document.addEventListener('click', onDocumentClick, true);
      return () => document.removeEventListener('click', onDocumentClick, true);
    }, [context.triggerRef]);

    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || context.disabled) return;
      // An IME composition is never a command (keyCode 229 covers browsers that fire keydown around it).
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      const { key } = event;
      if (key === 'Tab') {
        // Focus moves on and the highlighted item is NOT chosen.
        if (context.open) context.setOpen(false);
        return;
      }
      if (event.ctrlKey || event.metaKey) return;
      const items = context.getItems();
      const disabledFlags = items.map((item) => item.disabled);
      const highlightedIndex =
        context.highlighted === null ? -1 : items.findIndex((item) => item.value === context.highlighted);
      const selectedIndex = items.findIndex((item) => item.value === context.value);

      const search = () => {
        const now = Date.now();
        const result = typeahead(
          context.typeaheadState.current,
          { key, ctrlKey: event.ctrlKey, metaKey: event.metaKey, altKey: event.altKey, isComposing: event.nativeEvent.isComposing },
          now,
          items.map((item) => item.text),
          disabledFlags,
          context.open ? highlightedIndex : selectedIndex,
          items.map((item) => context.foldedLabel(item)),
        );
        context.typeaheadState.current = result.state;
        return result;
      };

      if (!context.open) {
        if (context.readOnly) return;
        switch (key) {
          case 'Enter':
          case ' ':
            event.preventDefault();
            context.openWith('selected-first');
            return;
          case 'ArrowDown':
            event.preventDefault();
            context.openWith('selected-first');
            return;
          case 'ArrowUp':
            if (event.altKey) return;
            event.preventDefault();
            context.openWith('selected-last');
            return;
          case 'Home':
            event.preventDefault();
            context.openWith('first');
            return;
          case 'End':
            event.preventDefault();
            context.openWith('last');
            return;
          default: {
            const result = search();
            if (!result.handled) return;
            event.preventDefault();
            const match = result.index >= 0 ? items[result.index] : undefined;
            context.openWith(match ? { value: match.value } : 'selected-first');
          }
        }
        return;
      }

      const move = (index: number) => {
        event.preventDefault();
        const item = index >= 0 ? items[index] : undefined;
        if (item) context.setHighlighted(item.value);
      };
      switch (key) {
        case 'ArrowDown':
          move(nextEnabledIndex(disabledFlags, highlightedIndex));
          return;
        case 'ArrowUp':
          if (event.altKey) {
            event.preventDefault();
            if (context.highlighted !== null) context.commit(context.highlighted);
            return;
          }
          move(previousEnabledIndex(disabledFlags, highlightedIndex));
          return;
        case 'Home':
          move(firstEnabledIndex(disabledFlags));
          return;
        case 'End':
          move(lastEnabledIndex(disabledFlags));
          return;
        case 'PageDown':
          move(pageEnabledIndex(disabledFlags, highlightedIndex, 1));
          return;
        case 'PageUp':
          move(pageEnabledIndex(disabledFlags, highlightedIndex, -1));
          return;
        case 'Enter':
        case ' ': {
          if (key === ' ') {
            const result = search();
            if (result.handled) {
              event.preventDefault();
              const match = result.index >= 0 ? items[result.index] : undefined;
              if (match) context.setHighlighted(match.value);
              return;
            }
          }
          event.preventDefault();
          if (context.highlighted !== null) context.commit(context.highlighted);
          else context.setOpen(false, true);
          return;
        }
        default: {
          const result = search();
          if (!result.handled) return;
          event.preventDefault();
          const match = result.index >= 0 ? items[result.index] : undefined;
          if (match) context.setHighlighted(match.value);
        }
      }
    };
    const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
      onKeyUp?.(event);
      // Some browsers click a button on the keyup of Space even when its keydown was handled.
      if (event.key === ' ' && !event.defaultPrevented) event.preventDefault();
    };
    const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerDown?.(event);
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey) return;
      // A touch press waits for its click, so a scroll that starts on the trigger never opens it.
      if (event.pointerType === 'touch') return;
      if (context.disabled) return;
      // Focus is placed by hand: some browsers do not focus a pressed button, and the press must not start a text selection.
      event.preventDefault();
      event.currentTarget.focus();
      pressed.current = true;
      const controller = new AbortController();
      const done = () => {
        controller.abort();
        setTimeout(() => {
          pressed.current = false;
        }, 0);
      };
      document.addEventListener('pointerup', done, { signal: controller.signal });
      document.addEventListener('pointercancel', done, { signal: controller.signal });
      if (context.readOnly) return;
      if (context.open) context.setOpen(false);
      else context.openWith('selected-first');
    };
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      // The press of a mouse or pen already acted on pointerdown.
      if (pressed.current) {
        pressed.current = false;
        return;
      }
      if (labelClick.current) {
        labelClick.current = false;
        event.currentTarget.focus();
        return;
      }
      if (context.disabled || context.readOnly) return;
      // A tap, or a click from assistive technology (no press before it).
      if (context.open) context.setOpen(false);
      else context.openWith('selected-first');
    };
    const handleBlur = (event: FocusEvent<HTMLButtonElement>) => {
      onBlur?.(event);
      composite.events.onBlur();
    };

    const empty = context.value === '';
    const attributes = {
      ...context.stateProps,
      type: 'button',
      role: 'combobox',
      id: composite.id,
      disabled: context.disabled,
      'aria-haspopup': 'listbox',
      'aria-expanded': context.open,
      'aria-required': context.required && !context.readOnly ? true : undefined,
      'aria-readonly': context.readOnly ? true : undefined,
      'aria-invalid': context.invalid ? true : undefined,
      'aria-describedby': joinIds(describedByProp, composite.describedBy),
      'data-state': context.open ? 'open' : 'closed',
      'data-placeholder': empty ? '' : undefined,
    };

    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={merged as Ref<HTMLButtonElement>}
        {...(rest as ComponentPropsWithoutRef<'button'>)}
        {...(attributes as ComponentPropsWithoutRef<'button'>)}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onBlur={handleBlur}
      />
    );
  },
);

export interface SelectValueProps extends Omit<ComponentPropsWithoutRef<'span'>, 'placeholder'> {
  /** What to show while nothing is selected. */
  placeholder?: ReactNode;
  /** Render the single child element in place of the `<span>`; the text is put inside it when it has no children of its own. */
  asChild?: boolean;
}

/**
 * The text of the selected item (or the `placeholder` while nothing is
 * selected). It must be rendered inside `Select.Root`, otherwise it throws.
 * The text comes from the mounted items, so it appears after hydration: the
 * server HTML has no item to read. `children` replace the text and are the
 * server-correct path (render the label you already know). It carries
 * `data-placeholder` while nothing is selected.
 */
export const SelectValue = forwardRef<HTMLSpanElement, SelectValueProps>(function SelectValue(
  { placeholder, children: given, asChild, ...rest },
  ref,
) {
  // A child that a Server Component is still streaming in (a client navigation) is waited for: `Children.only` throws for it.
  const children = asChild ? resolveStreamedChild(given) : given;
  const context = useRequiredContext(SelectContext, 'Select.Value', 'Select.Root');
  const empty = context.value === '';
  let text: ReactNode;
  if (children !== undefined && !asChild) text = children;
  else if (empty) text = placeholder;
  else text = context.getItems().find((item) => item.value === context.value)?.text;

  const Comp = asChild ? Slot : 'span';
  let content: ReactNode = text;
  if (asChild) {
    const child = Children.only(children) as ReactElement<{ children?: ReactNode }>;
    content =
      isValidElement(child) && child.props.children === undefined
        ? cloneElement(child, undefined, text)
        : child;
  }
  return (
    <Comp ref={ref} {...rest} data-placeholder={empty ? '' : undefined}>
      {content}
    </Comp>
  );
});

export interface SelectIconProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The decorative mark inside the Trigger (the chevron): an `aria-hidden`
 * `<span>` that renders its `children`. It must be rendered inside
 * `Select.Root`, otherwise it throws. The styled package supplies the glyph.
 */
export const SelectIcon = forwardRef<HTMLSpanElement, SelectIconProps>(function SelectIcon(
  { asChild, ...rest },
  ref,
) {
  useRequiredContext(SelectContext, 'Select.Icon', 'Select.Root');
  const Comp = asChild ? Slot : 'span';
  return <Comp ref={ref} {...rest} aria-hidden="true" />;
});

export interface SelectContentProps extends ComponentPropsWithoutRef<'div'> {
  /**
   * Which side of the trigger the list opens on. A collision may flip it.
   * @default 'bottom'
   */
  side?: 'bottom' | 'top';
  /**
   * Alignment along the trigger's edge, logical: `start` follows the trigger's text direction.
   * @default 'start'
   */
  align?: 'start' | 'center' | 'end';
  /**
   * Gap in pixels between the trigger and the list.
   * @default 4
   */
  sideOffset?: number;
  /**
   * Minimum distance in pixels kept from the viewport edge.
   * @default 8
   */
  collisionPadding?: number;
  /**
   * Whether the list flips and shifts to stay in view.
   * @default true
   */
  avoidCollisions?: boolean;
  /**
   * Whether the list is exactly the trigger's width. Off, the list is at least that wide and may grow wider.
   * @default false
   */
  matchTriggerWidth?: boolean;
  /** The tallest the list grows: a number is pixels, a string is any CSS length (`'20rem'`, `'50vh'`). An invalid string warns in development (`Select:max-height-invalid`) and the default applies. The list is also capped by the room the viewport has. */
  maxHeight?: number | string;
  /** Where the list is mounted. Defaults to the trigger's nearest `.panux-ui-theme` element, else `document.body`. */
  container?: Element | null;
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * The positioned panel that holds the list. It must be rendered inside
 * `Select.Root`, otherwise it throws. It is rendered after hydration into a
 * portal (the trigger's nearest `.panux-ui-theme`, else `document.body`) and
 * stays mounted while closed, `hidden` and `inert`, so typeahead and
 * `Select.Value` can read the items without opening. It copies the trigger's
 * text direction and its look hook (`data-panux-select-trigger`), follows the
 * trigger as the page scrolls or resizes, flips and shifts at the viewport
 * edge, and writes `--panux-select-trigger-width`,
 * `--panux-select-available-height` and `--panux-select-available-width`
 * (plus `--panux-select-content-max-height` when `maxHeight` is set) and
 * `data-side` and `data-align` through the DOM. It dismisses through the shared
 * layer stack: Escape closes the topmost layer only, a press outside closes it,
 * and nothing locks scrolling. It carries `data-state` (`open` or `closed`).
 */
export const SelectContent = forwardRef<HTMLDivElement, SelectContentProps>(function SelectContent(
  {
    side = 'bottom',
    align = 'start',
    sideOffset = 4,
    collisionPadding = 8,
    avoidCollisions = true,
    matchTriggerWidth = false,
    maxHeight,
    container,
    asChild,
    onMouseDown,
    children,
    ...rest
  },
  ref,
) {
  const context = useRequiredContext(SelectContext, 'Select.Content', 'Select.Root');
  const { contentRef, setContentEl, contentEl, triggerRef, open } = context;
  const merged = useMergedRefs<HTMLDivElement>(
    ref,
    contentRef as Ref<HTMLDivElement>,
    setContentEl as Ref<HTMLDivElement>,
  );
  const [target, setTarget] = useState<Element | null>(null);

  // Client only: the trigger is not known before mount, so nothing is rendered on the server or during hydration.
  useLayoutEffect(() => {
    if (container !== undefined) {
      setTarget(container ?? document.body);
      return;
    }
    setTarget(triggerRef.current?.closest('.panux-ui-theme') ?? document.body);
  }, [container, triggerRef]);

  useDismissable(contentRef as RefObject<HTMLElement | null>, {
    enabled: open,
    excludeRefs: [triggerRef as RefObject<HTMLElement | null>],
    onDismiss: () => context.setOpen(false, true),
  });

  const { css: maxHeightCss, invalid: maxHeightInvalid } = resolveMaxHeight(maxHeight);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (maxHeightInvalid) {
      warnOnce(
        'Select:max-height-invalid',
        `Select.Content \`maxHeight\` ${JSON.stringify(maxHeight)} is not a usable size: pass a positive number (pixels) or a CSS length such as '20rem'. The default height applies.`,
      );
    }
  }, [maxHeightInvalid, maxHeight]);
  useLayoutEffect(() => {
    if (!contentEl) return;
    if (maxHeightCss) contentEl.style.setProperty(MAX_HEIGHT_VARIABLE, maxHeightCss);
    else contentEl.style.removeProperty(MAX_HEIGHT_VARIABLE);
  }, [contentEl, maxHeightCss]);

  // The look hook and the text direction follow the trigger (the list is portaled somewhere that may differ).
  useLayoutEffect(() => {
    const element = contentEl;
    const trigger = triggerRef.current;
    if (!element || !trigger) return;
    const hook = trigger.getAttribute('data-panux-control');
    if (hook === null) element.removeAttribute('data-panux-select-trigger');
    else element.setAttribute('data-panux-select-trigger', hook);
  });
  const hasDir = rest.dir !== undefined;
  useLayoutEffect(() => {
    const element = contentEl;
    const trigger = triggerRef.current;
    if (!element || !trigger || hasDir) return;
    element.setAttribute('dir', getComputedStyle(trigger).direction === 'rtl' ? 'rtl' : 'ltr');
  }, [contentEl, open, triggerRef, hasDir]);

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    if (!open || !trigger || !contentEl) return;
    return anchorPosition({
      trigger,
      content: contentEl,
      side,
      align,
      sideOffset,
      collisionPadding,
      avoidCollisions,
      matchTriggerWidth,
    });
  }, [open, contentEl, triggerRef, side, align, sideOffset, collisionPadding, avoidCollisions, matchTriggerWidth]);

  if (!target) return null;

  const Comp = asChild ? Slot : 'div';
  return (
    <Portal container={target}>
      <Comp
        ref={merged as Ref<HTMLDivElement>}
        {...rest}
        hidden={!open}
        inert={!open}
        data-state={open ? 'open' : 'closed'}
        onMouseDown={(event: MouseEvent<HTMLDivElement>) => {
          onMouseDown?.(event);
          // Pressing inside the list never takes focus from the trigger.
          if (!event.defaultPrevented) event.preventDefault();
        }}
      >
        {children}
      </Comp>
    </Portal>
  );
});

/** Scrolls `viewport` just enough to show `item`, by computing `scrollTop` (never `scrollIntoView`, which would scroll the page too). */
function revealItem(viewport: HTMLElement, item: HTMLElement | undefined): void {
  if (!item) return;
  const box = viewport.getBoundingClientRect();
  const itemBox = item.getBoundingClientRect();
  if (itemBox.top < box.top) viewport.scrollTop -= box.top - itemBox.top;
  else if (itemBox.bottom > box.bottom) viewport.scrollTop += itemBox.bottom - box.bottom;
}

export interface SelectViewportProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * The scrolling `role="listbox"` box that holds the items. It must be rendered
 * inside `Select.Root`, otherwise it throws. It is named by the surrounding
 * `Field.Label` (`aria-labelledby`, written after mount) unless you pass your
 * own name. The highlighted item is brought into view by setting this element's
 * `scrollTop`, never `scrollIntoView`, so the page does not scroll.
 */
export const SelectViewport = forwardRef<HTMLDivElement, SelectViewportProps>(
  function SelectViewport({ asChild, id, ...rest }, ref) {
    const context = useRequiredContext(SelectContext, 'Select.Viewport', 'Select.Root');
    const field = useFieldContext();
    const generatedId = useId();
    const own = useRef<HTMLDivElement | null>(null);
    const merged = useMergedRefs<HTMLDivElement>(
      ref,
      own,
      context.setViewportEl as Ref<HTMLDivElement>,
    );
    const consumerNamed = rest['aria-label'] !== undefined || rest['aria-labelledby'] !== undefined;
    const labelId = field?.ids.label;

    // An id reference is written only once the label exists in the document, never rendered.
    useLayoutEffect(() => {
      const element = own.current;
      if (!element || consumerNamed) return;
      if (labelId && document.getElementById(labelId)) element.setAttribute('aria-labelledby', labelId);
      else element.removeAttribute('aria-labelledby');
    });

    const { open, highlighted, getItems } = context;
    useLayoutEffect(() => {
      const viewport = own.current;
      if (!open || highlighted === null || !viewport) return;
      revealItem(viewport, getItems().find((candidate) => candidate.value === highlighted)?.element);
    }, [open, highlighted, getItems]);
    // The list is sized and placed a frame after it opens: reveal the highlighted item again then.
    const latest = useRef({ highlighted, getItems });
    useLayoutEffect(() => {
      latest.current = { highlighted, getItems };
    });
    useEffect(() => {
      const viewport = own.current;
      if (!open || !viewport) return;
      const frame = requestAnimationFrame(() => {
        const { highlighted: current, getItems: items } = latest.current;
        revealItem(viewport, items().find((candidate) => candidate.value === current)?.element);
      });
      return () => cancelAnimationFrame(frame);
    }, [open]);

    const Comp = asChild ? Slot : 'div';
    return <Comp ref={merged as Ref<HTMLDivElement>} {...rest} id={id ?? generatedId} role="listbox" />;
  },
);

export interface SelectItemProps extends Omit<ComponentPropsWithoutRef<'div'>, 'role'> {
  /** The value this item selects. Required, unique and not `''` (an empty value warns, `Select:item-empty-value`, and the item is not selectable). */
  value: string;
  /** Makes the item unselectable and skipped by the keyboard. A disabled group or select disables it too. */
  disabled?: boolean;
  /** The text typeahead matches and `Select.Value` shows, when it differs from what the item renders. Defaults to the text of `Select.ItemText`. */
  textValue?: string;
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * One choice: a `role="option"` that selects its `value` when clicked or when
 * the keyboard picks it. It must be rendered inside `Select.Root`, otherwise
 * it throws. Items register by their position in the document, so reordering
 * and conditional items stay correct. It carries `aria-selected`,
 * `aria-disabled`, `data-selected`, `data-highlighted` (the keyboard or pointer
 * is on it) and `data-disabled`. A press on it never moves focus off the
 * trigger, and hovering with a mouse highlights it.
 */
export const SelectItem = forwardRef<HTMLDivElement, SelectItemProps>(function SelectItem(
  { value, disabled: disabledProp, textValue, asChild, id, onClick, onPointerMove, ...rest },
  ref,
) {
  const context = useRequiredContext(SelectContext, 'Select.Item', 'Select.Root');
  const group = useContext(GroupContext);
  const flags = mergeItemFlags(group?.flags ?? context.flags, { disabled: disabledProp });
  const own = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLElement | null>(null);
  const merged = useMergedRefs<HTMLDivElement>(ref, own);
  const generatedId = useId();
  const emptyValue = value === '';
  const selected = !emptyValue && context.value === value;
  const highlighted = !emptyValue && context.highlighted === value;
  const disabled = flags.disabled || emptyValue;
  const measuredText = useRef('');

  const { upsertItem, removeItem, checkOrder } = context;
  // After every render: the value, the text or the disabled state may have changed (the text is read from the DOM).
  useLayoutEffect(() => {
    const element = own.current;
    if (!element || emptyValue) return;
    const text = cleanText(textValue ?? textRef.current?.textContent ?? element.textContent);
    measuredText.current = text;
    upsertItem(element, { value, text, disabled });
    checkOrder();
  });
  useLayoutEffect(() => {
    const element = own.current;
    if (!element) return;
    return () => removeItem(element);
  }, [removeItem]);
  // An item that turns into an empty-value one leaves the collection.
  useLayoutEffect(() => {
    const element = own.current;
    if (element && emptyValue) removeItem(element);
  }, [emptyValue, removeItem]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (emptyValue) {
      warnOnce(
        'Select:item-empty-value',
        "Select.Item has the value ''. An empty string means 'nothing selected', so the item cannot be selected and is left out of the list of choices. Give it a value, and use `placeholder` on Select.Value for the empty state.",
      );
    }
  }, [emptyValue]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (!emptyValue && measuredText.current === '') {
      warnOnce(
        'Select:item-no-text',
        'Select.Item has no text, so typeahead cannot match it and Select.Value cannot show it. Render a Select.ItemText with its label, or pass `textValue`.',
      );
    }
  }, [emptyValue, textValue]);

  const itemContext: ItemContextValue = { selected, textRef };
  const Comp = asChild ? Slot : 'div';
  return (
    <ItemContext.Provider value={itemContext}>
      <Comp
        ref={merged as Ref<HTMLDivElement>}
        {...rest}
        id={id ?? generatedId}
        role="option"
        aria-selected={selected}
        aria-disabled={disabled ? true : undefined}
        data-selected={selected ? '' : undefined}
        data-highlighted={highlighted ? '' : undefined}
        data-disabled={disabled ? '' : undefined}
        onClick={(event: MouseEvent<HTMLDivElement>) => {
          onClick?.(event);
          if (event.defaultPrevented || disabled) return;
          context.commit(value);
        }}
        onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
          onPointerMove?.(event);
          if (event.defaultPrevented || event.pointerType === 'touch' || disabled) return;
          if (context.highlighted !== value) context.setHighlighted(value);
        }}
      />
    </ItemContext.Provider>
  );
});

export interface SelectItemTextProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The text of an item, and the source of its `textValue` (what typeahead
 * matches and `Select.Value` shows). It must be rendered inside `Select.Item`,
 * otherwise it throws.
 */
export const SelectItemText = forwardRef<HTMLSpanElement, SelectItemTextProps>(
  function SelectItemText({ asChild, ...rest }, ref) {
    const item = useRequiredContext(ItemContext, 'Select.ItemText', 'Select.Item');
    const merged = useMergedRefs<HTMLSpanElement>(ref, item.textRef as Ref<HTMLSpanElement>);
    const Comp = asChild ? Slot : 'span';
    return <Comp ref={merged as Ref<HTMLSpanElement>} {...rest} />;
  },
);

export interface SelectItemIndicatorProps extends ComponentPropsWithoutRef<'span'> {
  /** Render the single child element in place of the `<span>`. */
  asChild?: boolean;
}

/**
 * The mark shown on the selected item (the check): an `aria-hidden` `<span>`
 * that renders its `children` only while the item is selected. It must be
 * rendered inside `Select.Item`, otherwise it throws. The styled package
 * supplies the glyph.
 */
export const SelectItemIndicator = forwardRef<HTMLSpanElement, SelectItemIndicatorProps>(
  function SelectItemIndicator({ asChild, ...rest }, ref) {
    const item = useRequiredContext(ItemContext, 'Select.ItemIndicator', 'Select.Item');
    if (!item.selected) return null;
    const Comp = asChild ? Slot : 'span';
    return <Comp ref={ref} {...rest} aria-hidden="true" />;
  },
);

export interface SelectGroupProps extends Omit<ComponentPropsWithoutRef<'div'>, 'role'> {
  /** Disables every item of the group. */
  disabled?: boolean;
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/**
 * A labelled set of items: `role="group"`, named by its `Select.Label`
 * (`aria-labelledby`, only while a label is rendered). It must be rendered
 * inside `Select.Root`, otherwise it throws. `disabled` disables every item in
 * it and sets `data-disabled`.
 */
export const SelectGroup = forwardRef<HTMLDivElement, SelectGroupProps>(function SelectGroup(
  { disabled, asChild, ...rest },
  ref,
) {
  const context = useRequiredContext(SelectContext, 'Select.Group', 'Select.Root');
  const flags = mergeItemFlags(context.flags, { disabled });
  const generatedId = useId();
  const [labelId, setLabelId] = useState<string | undefined>(undefined);
  const groupContext: GroupContextValue = { flags, labelId: generatedId, setLabelId };
  const Comp = asChild ? Slot : 'div';
  return (
    <GroupContext.Provider value={groupContext}>
      <Comp
        ref={ref}
        {...rest}
        role="group"
        aria-labelledby={labelId}
        data-disabled={flags.disabled ? '' : undefined}
      />
    </GroupContext.Provider>
  );
});

export interface SelectLabelProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/** The heading of a `Select.Group`. It must be rendered inside `Select.Group`, otherwise it throws. */
export const SelectLabel = forwardRef<HTMLDivElement, SelectLabelProps>(function SelectLabel(
  { asChild, id, ...rest },
  ref,
) {
  const group = useRequiredContext(GroupContext, 'Select.Label', 'Select.Group');
  const labelId = id ?? group.labelId;
  const { setLabelId } = group;
  useLayoutEffect(() => {
    setLabelId(labelId);
    return () => setLabelId(undefined);
  }, [labelId, setLabelId]);
  const Comp = asChild ? Slot : 'div';
  return <Comp ref={ref} {...rest} id={labelId} />;
});

export interface SelectSeparatorProps extends ComponentPropsWithoutRef<'div'> {
  /** Render the single child element in place of the `<div>`. */
  asChild?: boolean;
}

/** A rule between items: an `aria-hidden` `<div>` (the `separator` role is not allowed inside a listbox). It must be rendered inside `Select.Root`, otherwise it throws. */
export const SelectSeparator = forwardRef<HTMLDivElement, SelectSeparatorProps>(
  function SelectSeparator({ asChild, ...rest }, ref) {
    useRequiredContext(SelectContext, 'Select.Separator', 'Select.Root');
    const Comp = asChild ? Slot : 'div';
    return <Comp ref={ref} {...rest} aria-hidden="true" />;
  },
);

// The compound namespace, so the parts read as Select.Root, Select.Trigger and so on.
// A plain object, not a component.
export const Select = {
  Root: SelectRoot,
  Trigger: SelectTrigger,
  Value: SelectValue,
  Icon: SelectIcon,
  Content: SelectContent,
  Viewport: SelectViewport,
  Item: SelectItem,
  ItemText: SelectItemText,
  ItemIndicator: SelectItemIndicator,
  Group: SelectGroup,
  Label: SelectLabel,
  Separator: SelectSeparator,
};
