/**
 * Schema validation for a Field, through the Standard Schema interface.
 *
 * Server-safe entry: no directive, no react import and no hook, so a Server
 * Component or a Server Action can import it. Its only sibling import is the
 * `warn` entry.
 *
 * Standard Schema, spec version 1 (https://standardschema.dev): the types below
 * are a minimal STRUCTURAL copy of the v1 interface, declared here on purpose.
 * There is no `@standard-schema/spec` dependency and no schema library is a
 * dependency of this package; zod, valibot and yup (all three tested here) and any other
 * library that implements Standard Schema v1 are accepted because they have this shape.
 */
import { invariant, warnOnce } from '../warn/warn';

/** One issue of a failed validation (Standard Schema v1). */
export interface StandardSchemaIssue {
  /** The message of the issue, in the language and wording the schema chose. */
  readonly message: string;
  /** Where the issue is in the validated value. A Field validates one string, so it ignores the path. */
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined;
}

/** The result of `validate` (Standard Schema v1): a `value`, or `issues`. */
export type StandardSchemaResult<Output = unknown> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<StandardSchemaIssue> };

/**
 * The shape of a Standard Schema v1 schema: an object (or function) with a
 * `'~standard'` property. `Input` and `Output` are the inferred types the
 * library publishes under `types`.
 */
export interface StandardSchemaV1Like<Input = unknown, Output = unknown> {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) => StandardSchemaResult<Output> | Promise<StandardSchemaResult<Output>>;
    readonly types?: { readonly input: Input; readonly output: Output } | undefined;
  };
}

/**
 * The part of a Field validator context this entry reads. A Field's own
 * context is assignable to it, so a function typed with it is a valid Field
 * `validate` without this entry importing the client `field` entry.
 */
export interface SchemaValidatorContext {
  /** Aborted when a newer run starts, the field resets or unmounts. */
  readonly signal: AbortSignal;
}

/**
 * The context a Field passes to `validate`, declared structurally here with DOM
 * types only so this entry never imports the client `field` entry. It is what
 * {@link composeValidators} types its validators with by default, so an inline
 * validator can read `element` and `validity`, and the composed result is
 * assignable to a Field's `validate`.
 */
export interface ValidatorContext extends SchemaValidatorContext {
  /** The control's live native `ValidityState`. */
  readonly validity: ValidityState;
  /** The control element. */
  readonly element: HTMLElement;
}

/** What a validator returns: a non-empty string is the message and means invalid; `null`, `undefined` and the empty string mean valid. */
export type ValidatorResult = string | null | undefined | PromiseLike<string | null | undefined>;

/** The function `schemaValidator` returns. It is assignable to a Field's `validate`. */
export type SchemaValidator = (
  value: string,
  context: SchemaValidatorContext,
) => string | undefined | PromiseLike<string | undefined>;

/** Options of {@link schemaValidator}. */
export interface SchemaValidatorOptions {
  /**
   * Converts the control's string value before the schema sees it, for a schema
   * that does not take a string (for example `Number`, or a `Date` parse).
   * Without it the value is passed unchanged.
   */
  toInput?: (value: string) => unknown;
  /**
   * Chooses the message from the issues. Without it the message of the first
   * issue is used. An empty result is ignored with a developer warning and the
   * field is treated as valid.
   */
  message?: (issues: readonly StandardSchemaIssue[]) => string;
}

/** The input type a schema publishes, or `unknown` when it publishes none. */
type SchemaInput<S> = S extends { readonly '~standard': { readonly types?: infer T } }
  ? NonNullable<T> extends { readonly input: infer I }
    ? I
    : unknown
  : unknown;

/** Shown in the compiler error when a schema does not accept a string and no `toInput` was given. */
interface SchemaDoesNotAcceptString {
  readonly 'toInput is required: this schema does not accept a string': true;
}

/**
 * Contravariant input check: the schema must accept every string, which means
 * `string` must be assignable to the schema's input type (`string`, a wider
 * union, or `unknown` for a coercing schema). It is NOT `S extends
 * StandardSchemaV1<string>`, which would reject a schema that accepts more.
 */
type AcceptsString<S> = [string] extends [SchemaInput<S>] ? unknown : SchemaDoesNotAcceptString;

/**
 * Duplicated from the Field on purpose: this entry is server-safe and must not
 * import the client `field` entry (guard G2), so the two copies cannot be shared.
 */
function isThenable<T>(value: unknown): value is PromiseLike<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

/**
 * Reads `'~standard'` exactly once (a getter or a Proxy may return a different
 * object on each read) and returns it when it is a usable v1 object.
 */
function readStandard(value: unknown): StandardSchemaV1Like['~standard'] | undefined {
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null) {
    return undefined;
  }
  const standard = (value as { '~standard'?: unknown })['~standard'];
  if ((typeof standard !== 'object' && typeof standard !== 'function') || standard === null) {
    return undefined;
  }
  return typeof (standard as { validate?: unknown }).validate === 'function'
    ? (standard as StandardSchemaV1Like['~standard'])
    : undefined;
}

/**
 * Turns a Standard Schema into a Field `validate` function.
 *
 * The function stays synchronous for a schema that validates synchronously
 * (zod and valibot do; yup always returns a promise), because a synchronous
 * validator is what cancels a native submit when there is no Form. It is a
 * plain function, never an `async` one. The message is the first issue's
 * message, or the result of the `message` option, and it is returned as a
 * string, never interpreted as HTML. The transformed output of the schema is
 * discarded. A schema that throws or rejects is not caught here: the Field
 * fails open and warns. A failure with an empty message warns once and is
 * treated as valid. When the field's signal is already aborted the schema is not
 * called. Passing something that is not a Standard Schema throws when this
 * function is called.
 */
export function schemaValidator<S extends StandardSchemaV1Like>(
  schema: S & AcceptsString<S>,
  options?: SchemaValidatorOptions,
): SchemaValidator;
export function schemaValidator(
  schema: StandardSchemaV1Like,
  options: SchemaValidatorOptions & { toInput: (value: string) => unknown },
): SchemaValidator;
export function schemaValidator(
  schema: StandardSchemaV1Like,
  options: SchemaValidatorOptions = {},
): SchemaValidator {
  const standard = readStandard(schema);
  invariant(
    standard !== undefined,
    'schemaValidator() expects a Standard Schema (an object with a "~standard" property that has a validate function), for example a zod, valibot or yup schema.',
  );
  const version: unknown = standard.version;
  if (version !== 1) {
    warnOnce(
      'schemaValidator:version',
      `schemaValidator() was given a schema with Standard Schema version ${String(version)}; version 1 is what it was written for. It is used anyway because it has a validate function.`,
    );
  }
  const { toInput, message: chooseMessage } = options;

  const toMessage = (result: StandardSchemaResult): string | undefined => {
    const issues: unknown = result.issues;
    if (issues === undefined) return undefined;
    if (!Array.isArray(issues)) {
      warnOnce(
        'schemaValidator:bad-result',
        'A schema returned a result whose `issues` is neither undefined nor an array, so the field was treated as valid. A Standard Schema v1 result has `issues` as an array only on failure.',
      );
      return undefined;
    }
    const resolved: unknown = chooseMessage
      ? chooseMessage(issues as readonly StandardSchemaIssue[])
      : (issues[0] as StandardSchemaIssue | undefined)?.message;
    if (typeof resolved !== 'string' || resolved.trim() === '') {
      warnOnce(
        'schemaValidator:empty-message',
        'A schema reported a failure but the message was empty or not a string, so the field was treated as valid. Give the schema a message, or pass the `message` option to schemaValidator() to build one from the issues.',
      );
      return undefined;
    }
    return resolved;
  };

  return (value, context) => {
    if (context.signal.aborted) return undefined;
    const result = standard.validate(toInput ? toInput(value) : value);
    if (isThenable<StandardSchemaResult>(result)) return Promise.resolve(result).then(toMessage);
    return toMessage(result);
  };
}

/**
 * Runs validators in order and returns the first non-empty message. The
 * composed function stays synchronous until a validator returns a promise,
 * then continues asynchronously; every validator gets the same value and the
 * same context (and so the same signal). It calls no further validator once the
 * signal is aborted (a message a validator still returns after the abort is
 * returned, and the Field discards it). A message is any non-empty string:
 * only `''` is empty, so a whitespace-only message from a hand-written
 * validator counts as a message, while `schemaValidator` trims and treats it
 * as empty. By default the validators are typed with {@link ValidatorContext},
 * so an inline validator can destructure `element` and `validity` and the
 * result is a valid Field `validate`; for a server-side compose that has only a
 * signal write `composeValidators<SchemaValidatorContext>(...)`. The default
 * relies on `NoInfer`, so a consumer's TypeScript must be 5.4 or newer. A validator that throws or rejects makes the
 * composed validator throw or reject, so a Field fails open as it does for a
 * single validator.
 */
export function composeValidators<C extends SchemaValidatorContext = ValidatorContext>(
  ...validators: ReadonlyArray<(value: string, context: NoInfer<C>) => ValidatorResult>
): (value: string, context: C) => string | undefined | PromiseLike<string | undefined> {
  return (value, context) => {
    const from = (start: number): string | undefined | PromiseLike<string | undefined> => {
      for (let index = start; index < validators.length; index += 1) {
        if (context.signal.aborted) return undefined;
        const result = (validators[index] as (value: string, context: C) => ValidatorResult)(
          value,
          context,
        );
        if (isThenable<string | null | undefined>(result)) {
          return Promise.resolve(result).then((settled) =>
            typeof settled === 'string' && settled !== '' ? settled : from(index + 1),
          );
        }
        if (typeof result === 'string' && result !== '') return result;
      }
      return undefined;
    };
    return from(0);
  };
}
