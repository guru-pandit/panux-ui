/**
 * The shared stack of open overlay layers (Dialog, Popover, Menu, ...), and the
 * one set of document listeners that decides which layer an Escape key, an
 * outside press or a focus change belongs to. This is an advanced, low-level
 * module: most code should use `useDismissable`, which registers a layer for
 * you. It has no React import and is safe to import from a Server Component.
 *
 * The rules, in plain language:
 *
 * - Layers are ordered by the moment they were registered. The last one
 *   registered is the "top" layer.
 * - Escape is handled by the top layer only, so one key press closes one layer.
 *   It is ignored while an IME is composing text, and when something earlier
 *   already called `preventDefault()` on the key event.
 * - A press outside dismisses layers from the top down until it reaches a layer
 *   that contains the pressed element. Layers below that one stay open. If no
 *   layer contains the press, only the top layer is dismissed, so one press
 *   closes one layer. A layer can veto by returning `false`, which stops the
 *   walk (the layers below it stay open too).
 * - On touch, a press is only judged on the `click` that follows it, so a
 *   scroll or swipe that starts on the page does not dismiss anything. Browsers
 *   fire `pointercancel` when a touch turns into a scroll, which drops the
 *   pending press. A key press also drops it, and so does a click on an
 *   element unrelated to the pressed one (neither the same element nor an
 *   ancestor or descendant of it), so a keyboard-generated click is never read
 *   as the tap. Mouse and pen presses are judged immediately.
 * - Focus moving to an element outside the top layer is reported to the top
 *   layer. A focus change caused by a press is judged by the press rule above,
 *   not reported a second time.
 *
 * State lives on `globalThis` under a versioned `Symbol.for` key, so the ESM and
 * CJS builds of this package, and any duplicate bundle, share one stack and one
 * set of listeners. The listeners are attached to `document` while at least one
 * layer is registered and removed when the stack becomes empty.
 */

/**
 * One registered layer. The object's identity is its id: pass the same object
 * to {@link isTopLayer}. Every handler is optional.
 */
export interface Layer {
  /**
   * Whether `target` belongs to this layer (inside its element, or inside an
   * element that should count as inside, such as the trigger that opened it).
   */
  contains(target: Node): boolean;
  /** Called with the Escape key event when this layer is the top layer. */
  onEscape?(event: KeyboardEvent): void;
  /**
   * Called with the `pointerdown` event when a press happened outside this
   * layer and the walk reached it. For a touch press it runs at the following
   * `click`, with the original event. Return `false` to veto: the walk stops and
   * the layers below stay open. Any other return value continues the walk.
   */
  onPointerDownOutside?(event: PointerEvent): boolean | void;
  /** Called with the `focusin` event when focus moved outside this layer and it is the top layer. */
  onFocusOutside?(event: FocusEvent): void;
}

type ListenerEntry = readonly [type: string, listener: (event: never) => void];

interface LayerStackState {
  layers: Layer[];
  /** The listeners currently attached to `document`, kept here so any copy of this module can remove them. */
  listeners: ListenerEntry[];
  /** Target of the press in progress, so the focus change it causes is not judged twice. */
  pressTarget: Node | null;
  /** A touch `pointerdown` waiting for its `click`. */
  pendingTouch: PointerEvent | null;
}

/**
 * Versioned `globalThis` key: ESM and CJS copies of this module share one
 * stack. Bump the suffix if the state shape ever changes incompatibly.
 */
const STATE_KEY = Symbol.for('@panux-ui/core/layer-stack@1');

type GlobalWithState = { [STATE_KEY]?: LayerStackState };

function getState(): LayerStackState {
  const host = globalThis as GlobalWithState;
  let state = host[STATE_KEY];
  if (!state) {
    state = { layers: [], listeners: [], pressTarget: null, pendingTouch: null };
    host[STATE_KEY] = state;
  }
  return state;
}

function isNode(value: EventTarget | null): value is Node {
  return value !== null && typeof (value as Node).nodeType === 'number';
}

/** Judge a press at `target` against the stack. See the module comment for the rule. */
function judgePress(state: LayerStackState, event: PointerEvent, target: Node): void {
  const layers = state.layers.slice();
  if (layers.length === 0) return;

  let containing = -1;
  for (let i = layers.length - 1; i >= 0; i--) {
    if (layers[i]!.contains(target)) {
      containing = i;
      break;
    }
  }

  if (containing === -1) {
    layers[layers.length - 1]!.onPointerDownOutside?.(event);
    return;
  }
  for (let i = layers.length - 1; i > containing; i--) {
    if (layers[i]!.onPointerDownOutside?.(event) === false) return;
  }
}

function install(state: LayerStackState): void {
  const onKeyDown = (event: KeyboardEvent) => {
    // Any key ends the "a press is in progress" window used to skip focus changes caused by a press.
    state.pressTarget = null;
    // A key press also ends a touch press that never got its click: a click
    // generated by the keyboard afterwards must not be read as that tap.
    state.pendingTouch = null;
    if (event.key !== 'Escape') return;
    // keyCode 229 is how Safari reports a key handled by the IME after composition ends.
    if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
    const top = state.layers[state.layers.length - 1];
    top?.onEscape?.(event);
  };

  const onPointerDown = (event: PointerEvent) => {
    const target = event.target;
    if (!isNode(target)) return;
    state.pressTarget = target;
    if (event.pointerType === 'touch') {
      state.pendingTouch = event;
      return;
    }
    state.pendingTouch = null;
    judgePress(state, event, target);
  };

  const onPointerUp = (event: PointerEvent) => {
    // A touch press stays "in progress" until its click: the focus change comes after pointerup.
    if (event.pointerType !== 'touch') state.pressTarget = null;
  };

  const onPointerCancel = () => {
    state.pressTarget = null;
    state.pendingTouch = null;
  };

  const onClick = (event: MouseEvent) => {
    const pending = state.pendingTouch;
    state.pendingTouch = null;
    state.pressTarget = null;
    if (!pending) return;
    const target = pending.target;
    if (!isNode(target)) return;
    // A tap's click lands on the pressed element, or on a common ancestor if
    // the finger drifted. A click somewhere unrelated is not that tap.
    const clicked = event.target;
    if (isNode(clicked) && !clicked.contains(target) && !target.contains(clicked)) return;
    judgePress(state, pending, target);
  };

  const onFocusIn = (event: FocusEvent) => {
    const target = event.target;
    if (!isNode(target)) return;
    const pressed = state.pressTarget;
    if (pressed && (pressed.contains(target) || target.contains(pressed))) return;
    const top = state.layers[state.layers.length - 1];
    if (top && !top.contains(target)) top.onFocusOutside?.(event);
  };

  state.listeners = [
    ['keydown', onKeyDown],
    ['pointerdown', onPointerDown],
    ['pointerup', onPointerUp],
    ['pointercancel', onPointerCancel],
    ['click', onClick],
    ['focusin', onFocusIn],
  ] as ListenerEntry[];
  for (const [type, listener] of state.listeners) {
    document.addEventListener(type, listener as EventListener, true);
  }
}

function uninstall(state: LayerStackState): void {
  for (const [type, listener] of state.listeners) {
    document.removeEventListener(type, listener as EventListener, true);
  }
  state.listeners = [];
  state.pressTarget = null;
  state.pendingTouch = null;
}

/**
 * Registers `layer` as the new top layer and returns a function that removes
 * it. Removing is safe to call more than once. The shared document listeners
 * are attached when the first layer is registered and detached when the last
 * one is removed. On the server (no `document`) this does nothing and returns a
 * no-op.
 */
export function pushLayer(layer: Layer): () => void {
  if (typeof document === 'undefined') return () => {};
  const state = getState();
  if (!state.layers.includes(layer)) state.layers.push(layer);
  if (state.listeners.length === 0) install(state);

  return () => {
    const index = state.layers.indexOf(layer);
    if (index !== -1) state.layers.splice(index, 1);
    if (state.layers.length === 0 && state.listeners.length > 0) uninstall(state);
  };
}

/** Whether `layer` is currently the top (most recently registered) layer. */
export function isTopLayer(layer: Layer): boolean {
  const { layers } = getState();
  return layers.length > 0 && layers[layers.length - 1] === layer;
}

/** A copy of the registered layers, bottom first (registration order). */
export function getLayers(): readonly Layer[] {
  return getState().layers.slice();
}
