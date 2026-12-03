/** Input of {@link getFieldStateProps}. Every flag is optional and means "off" when omitted. */
export interface FieldStateOptions {
  invalid?: boolean;
  validating?: boolean;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
}

/** The data attributes {@link getFieldStateProps} owns. Spread them AFTER the consumer's rest props. */
export interface FieldStateProps {
  'data-invalid': '' | undefined;
  'data-validating': '' | undefined;
  'data-required': '' | undefined;
  'data-disabled': '' | undefined;
  'data-readonly': '' | undefined;
}

/** Input of {@link getFieldControlAria}. */
export interface FieldControlAriaOptions {
  invalid?: boolean;
  /** The already-joined `aria-describedby` id list (see {@link joinIds}); an empty or missing value leaves the attribute absent. */
  describedBy?: string;
}

/** The ARIA attributes {@link getFieldControlAria} owns. */
export interface FieldControlAria {
  /** `true` only while invalid; otherwise the key is absent, so a consumer's own `aria-invalid` passes through. */
  'aria-invalid'?: true;
  /** Present only when there is at least one id. */
  'aria-describedby'?: string;
}

/** Input of {@link resolveFieldMessage}. */
export interface FieldMessageSources {
  /** Whether the error part has children of its own. */
  hasChildren?: boolean;
  /** The message returned by the validator. */
  validatorMessage?: string | null;
  /** The browser's own `validationMessage`. */
  nativeMessage?: string | null;
  /** A message a Form pushed into the field. It is the last source: every other one wins over it. */
  externalMessage?: string | null;
}

/** Which source supplied the displayed error message. */
export interface ResolvedFieldMessage {
  source: 'children' | 'validator' | 'native' | 'external' | 'none';
  /** The text for `validator`, `native` and `external`. Absent for `children` (the children are the message) and `none`. */
  message?: string;
}

/**
 * The form-state data attributes of a control, a field or a fieldset, in one
 * place.
 *
 * It exists for the same reason as `getButtonStateProps`: the server-safe
 * styled parts and the client `Field` primitives must emit identical
 * attributes and cannot share a component, so both call this hook-free,
 * React-free function. Every key is always present, `''` when the flag is on
 * and `undefined` when it is off, so spreading the result after the rest props
 * removes a stray consumer `data-invalid` (or any of the others) on every
 * path. The vocabulary is `data-invalid`, `data-validating`, `data-required`,
 * `data-disabled` and `data-readonly`; there is no `data-state`.
 */
export function getFieldStateProps({
  invalid,
  validating,
  required,
  disabled,
  readOnly,
}: FieldStateOptions = {}): FieldStateProps {
  return {
    'data-invalid': invalid ? '' : undefined,
    'data-validating': validating ? '' : undefined,
    'data-required': required ? '' : undefined,
    'data-disabled': disabled ? '' : undefined,
    'data-readonly': readOnly ? '' : undefined,
  };
}

/**
 * The ARIA attributes a form control owns. `aria-invalid` is `true` only while
 * invalid and absent otherwise (never `"false"`), so a consumer's own
 * `aria-invalid` passes through when the field has no opinion.
 * `aria-describedby` is present only when `describedBy` holds an id.
 */
export function getFieldControlAria({
  invalid,
  describedBy,
}: FieldControlAriaOptions = {}): FieldControlAria {
  const aria: FieldControlAria = {};
  if (invalid) aria['aria-invalid'] = true;
  if (describedBy) aria['aria-describedby'] = describedBy;
  return aria;
}

/**
 * Joins id references into one space-separated attribute value, in the order
 * given. Each entry may itself hold several ids: it is split on whitespace, an
 * id that appears twice keeps only its first occurrence, and `undefined`,
 * `null`, `false` and empty or whitespace-only entries are dropped. The result
 * is `undefined` when nothing is left, so a caller can spread it without
 * producing an empty attribute.
 */
export function joinIds(...ids: Array<string | null | undefined | false>): string | undefined {
  const kept: string[] = [];
  for (const entry of ids) {
    if (typeof entry !== 'string') continue;
    for (const token of entry.split(/\s+/)) {
      if (token !== '' && !kept.includes(token)) kept.push(token);
    }
  }
  return kept.length > 0 ? kept.join(' ') : undefined;
}

/**
 * Decides where the displayed error message comes from. The precedence is the
 * error part's own children, then the validator message, then the browser's
 * native `validationMessage`, then the message a Form pushed in (`external`);
 * an empty string counts as absent. For
 * `children` no text is returned because the children themselves are the
 * message.
 */
export function resolveFieldMessage({
  hasChildren,
  validatorMessage,
  nativeMessage,
  externalMessage,
}: FieldMessageSources): ResolvedFieldMessage {
  if (hasChildren) return { source: 'children' };
  if (validatorMessage) return { source: 'validator', message: validatorMessage };
  if (nativeMessage) return { source: 'native', message: nativeMessage };
  if (externalMessage) return { source: 'external', message: externalMessage };
  return { source: 'none' };
}
