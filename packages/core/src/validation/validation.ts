/**
 * Schema validation for a Field and for a whole Form, through the Standard
 * Schema interface.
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

/**
 * Messages for a whole form, keyed by the `name` of the field they belong to.
 * A Form's `errors` prop, its `validate` result and the map an `onAction`
 * resolves with all have this shape. Only non-empty string values count; the
 * key `''` stands for the form itself and has no field to show it.
 */
export type FormErrors = Readonly<Record<string, string>>;

/**
 * Validates a whole form from one snapshot of its data. It returns the
 * messages by field name, or `null`, `undefined` or an empty map when the
 * form is valid, and may return a promise. The signal is aborted when a newer
 * submit starts, the form resets or it unmounts.
 */
export type FormValidator = (
  formData: FormData,
  context: { readonly signal: AbortSignal },
) => FormErrors | null | undefined | PromiseLike<FormErrors | null | undefined>;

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
 * Reads the schema's `'~standard'` object once for a public function and
 * checks it: a non-schema throws, a version other than 1 warns once and is
 * used anyway because it has a validate function.
 */
function standardOf(schema: unknown, caller: string): StandardSchemaV1Like['~standard'] {
  const standard = readStandard(schema);
  invariant(
    standard !== undefined,
    `${caller}() expects a Standard Schema (an object with a "~standard" property that has a validate function), for example a zod, valibot or yup schema.`,
  );
  const version: unknown = standard.version;
  if (version !== 1) {
    if (process.env.NODE_ENV !== 'production')
      warnOnce(
        `${caller}:version`,
        `${caller}() was given a schema with Standard Schema version ${String(version)}; version 1 is what it was written for. It is used anyway because it has a validate function.`,
      );
  }
  return standard;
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
  const standard = standardOf(schema, 'schemaValidator');
  const { toInput, message: chooseMessage } = options;

  const toMessage = (result: StandardSchemaResult): string | undefined => {
    const issues: unknown = result.issues;
    if (issues === undefined) return undefined;
    if (!Array.isArray(issues)) {
      if (process.env.NODE_ENV !== 'production')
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
      if (process.env.NODE_ENV !== 'production')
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
 * relies on `NoInfer`, so a consumer's TypeScript must be 5.4 or newer. A
 * validator that throws or rejects makes the composed validator throw or
 * reject, so a Field fails open as it does for a single validator.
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

/** What {@link formDataToObject} returns: a value per field name, an array where a name occurs more than once. */
export type FormDataObject = Record<string, FormDataEntryValue | FormDataEntryValue[]>;

/** Options of {@link formDataToObject}. */
export interface FormDataToObjectOptions {
  /**
   * Names that always become an array, even when the form holds a single value
   * for them (a name the form does not hold at all stays absent). Use it for a
   * checkbox group or a multiple select, where one checked box would otherwise
   * give a string and several would give an array.
   */
  arrays?: readonly string[] | undefined;
}

/** Writes an own data property, so a name such as `__proto__` is an ordinary key and never a prototype change. */
function defineOwn(target: object, key: string, value: unknown): void {
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

/**
 * Turns a `FormData` into a flat object, so a schema can validate it. The
 * result has a null prototype, so a field named `__proto__`, `constructor` or
 * `prototype` is an ordinary key. A name that occurs once gives its value (a
 * string, or a `File` which is kept as it is); a name that occurs more than
 * once gives an array in document order; names listed in `arrays` always give
 * an array. A name the form does not contain stays absent, and an empty string
 * is kept as an empty string (an unchecked checkbox is absent, a cleared text
 * field is `''`). Names are not split into nested objects: a field called
 * `address.city` is the key `address.city`, so a schema that expects nesting
 * needs its own `toInput`. It is a plain function with no browser global, so a
 * Server Action can call it. Read its keys with `Object.hasOwn(result, key)`
 * (there is no prototype to inherit from), and do not return it from a Server
 * Action: its null prototype is not serializable, so return
 * `issuesToErrors(...)` or another plain object instead.
 */
export function formDataToObject(
  formData: FormData,
  options: FormDataToObjectOptions = {},
): FormDataObject {
  const forced = options.arrays ?? [];
  const result = Object.create(null) as FormDataObject;
  formData.forEach((value, key) => {
    if (!(key in result)) {
      defineOwn(result, key, forced.includes(key) ? [value] : value);
      return;
    }
    const current = result[key] as FormDataEntryValue | FormDataEntryValue[];
    if (Array.isArray(current)) current.push(value);
    else defineOwn(result, key, [current, value]);
  });
  return result;
}

/** One segment of a Standard Schema issue path once `{ key }` wrappers are removed. */
type NormalizedPath = ReadonlyArray<PropertyKey>;

/** Options of {@link issuesToErrors} and {@link schemaFormValidator}. */
export interface IssuesToErrorsOptions {
  /**
   * Chooses the field name of an issue from its path (`{ key }` wrappers are
   * already removed). Without it the segments are joined with `.`
   * (`['items', 0, 'name']` becomes `items.0.name`), and an empty path, a symbol
   * segment or an empty-string segment gives `''`, the key of an issue that has
   * no field. Return `undefined` or `''` for an issue that belongs to no field.
   * It is called for every issue, including one with no path.
   */
  pathToName?: ((path: NormalizedPath) => string | undefined) | undefined;
  /**
   * Chooses the message of a field from ITS issues (in schema order). Without
   * it the message of the first issue is used. An empty or non-string result
   * is ignored with a developer warning and that field is treated as valid.
   */
  message?: ((issues: readonly StandardSchemaIssue[]) => string) | undefined;
}

function defaultPathToName(path: NormalizedPath): string {
  if (path.length === 0) return '';
  let name = '';
  for (let index = 0; index < path.length; index += 1) {
    const segment = path[index];
    if (typeof segment === 'symbol' || segment === '') return '';
    name += index === 0 ? String(segment) : `.${String(segment)}`;
  }
  return name;
}

function normalizePath(path: unknown): NormalizedPath {
  if (!Array.isArray(path)) return [];
  return path.map((segment: unknown): PropertyKey => {
    const part: unknown =
      typeof segment === 'object' && segment !== null ? (segment as { key?: unknown }).key : segment;
    // Anything that is not a string, number or symbol (a key-less object, null, a boolean ...) names no field.
    return typeof part === 'string' || typeof part === 'number' || typeof part === 'symbol'
      ? part
      : '';
  });
}

/**
 * Turns the issues of a failed validation into a {@link FormErrors} map: the
 * message by field name, one message per name (the first issue of that name,
 * or what the `message` option returns for that name's issues). It is what a
 * Form's `onAction` returns and what its `errors` prop takes, so a Server Action
 * can run a schema and hand the result straight back. Names come from the
 * issue path, joined with `.`; an issue with no path, a symbol or empty
 * segment, or a `pathToName` result that is empty gets the key `''`, which no
 * field owns: a Form treats it as unmapped, does not submit and warns once (use
 * `refine(..., { path: ['field'] })` in the schema, or `pathToName`). A field
 * whose resolved message is empty is left out with a developer warning. The
 * result is a plain object, safe to return from a Server Action, whose keys are
 * written as own properties (a path of `__proto__` is an ordinary key). Two
 * paths that join to the same name (`['a.b']` and `['a', 'b']` both become
 * `a.b`) share one entry and the first message wins; use `pathToName` to tell
 * them apart. It never throws for its own reasons; a `pathToName` or `message` that throws is
 * not caught.
 */
export function issuesToErrors(
  issues: ReadonlyArray<StandardSchemaIssue>,
  options: IssuesToErrorsOptions = {},
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!Array.isArray(issues)) {
    if (process.env.NODE_ENV !== 'production')
      warnOnce(
        'issuesToErrors:bad-issues',
        'issuesToErrors() expects the `issues` array of a failed Standard Schema result, so it returned no errors. Pass `result.issues` when `result.issues` is defined.',
      );
    return errors;
  }
  const { pathToName = defaultPathToName, message: chooseMessage } = options;
  const groups = new Map<string, StandardSchemaIssue[]>();
  for (const issue of issues as ReadonlyArray<StandardSchemaIssue>) {
    const named: unknown = pathToName(normalizePath(issue.path));
    const name = typeof named === 'string' ? named : '';
    const group = groups.get(name);
    if (group) group.push(issue);
    else groups.set(name, [issue]);
  }
  groups.forEach((group, name) => {
    const resolved: unknown = chooseMessage ? chooseMessage(group) : group[0]?.message;
    if (typeof resolved !== 'string' || resolved.trim() === '') {
      if (process.env.NODE_ENV !== 'production')
        warnOnce(
          'issuesToErrors:empty-message',
          'A schema reported a failure but the message was empty or not a string, so that field was left out of the errors. Give the schema a message, or pass the `message` option to build one from the issues.',
        );
      return;
    }
    defineOwn(errors, name, resolved);
  });
  return errors;
}

/** Options of {@link schemaFormValidator}. */
export interface SchemaFormValidatorOptions extends IssuesToErrorsOptions {
  /**
   * Builds the value the schema validates from the form's data. Without it the
   * data goes through {@link formDataToObject}, so every field is a string (or
   * an array of strings, or a `File`) and a schema for numbers or dates needs
   * a coercing schema or this option.
   */
  toInput?: ((formData: FormData) => unknown) | undefined;
}

/** The function `schemaFormValidator` returns. It is assignable to a Form's `validate`. */
export type SchemaFormValidator = (
  formData: FormData,
  context: SchemaValidatorContext,
) => FormErrors | undefined | PromiseLike<FormErrors | undefined>;

/**
 * Turns a Standard Schema into a Form `validate` function: it validates the
 * form's data (through {@link formDataToObject} unless `toInput` says
 * otherwise) and returns the messages by field name, or `undefined` when the
 * data is valid. It stays synchronous for a schema that validates synchronously
 * (zod and valibot do; yup always returns a promise) and is never an `async`
 * function. Messages are chosen as in {@link issuesToErrors}, which has the
 * path-to-name rules and the key `''` for an issue with no field. The
 * transformed output of the schema is discarded. When the signal is already
 * aborted the schema is not called. A schema that throws or rejects is not
 * caught here: the Form fails open and warns. Passing something that is not a
 * Standard Schema throws when this function is called.
 */
export function schemaFormValidator(
  schema: StandardSchemaV1Like,
  options: SchemaFormValidatorOptions = {},
): SchemaFormValidator {
  const standard = standardOf(schema, 'schemaFormValidator');
  const { toInput = formDataToObject, pathToName, message } = options;

  const toErrors = (result: StandardSchemaResult): FormErrors | undefined => {
    const issues: unknown = result.issues;
    if (issues === undefined) return undefined;
    if (!Array.isArray(issues)) {
      if (process.env.NODE_ENV !== 'production')
        warnOnce(
          'schemaFormValidator:bad-result',
          'A schema returned a result whose `issues` is neither undefined nor an array, so the form was treated as valid. A Standard Schema v1 result has `issues` as an array only on failure.',
        );
      return undefined;
    }
    const errors = issuesToErrors(issues as ReadonlyArray<StandardSchemaIssue>, {
      pathToName,
      message,
    });
    return Object.keys(errors).length > 0 ? errors : undefined;
  };

  return (formData, context) => {
    if (context.signal.aborted) return undefined;
    const result = standard.validate(toInput(formData));
    if (isThenable<StandardSchemaResult>(result)) return Promise.resolve(result).then(toErrors);
    return toErrors(result);
  };
}
