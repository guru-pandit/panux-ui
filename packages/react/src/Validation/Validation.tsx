// Server-safe re-export of the core validation module: no directive, no hook,
// no react import. A Server Component or a Server Action can import
// `@panux-ui/react/validation`; its import graph is exactly
// `@panux-ui/core/validation`. Consumers install react and tokens only and
// cannot import core under pnpm, which is why the react package re-exports it
// (the same precedent as Slot, Portal and VisuallyHidden in the barrel).
export {
  composeValidators,
  formDataToObject,
  issuesToErrors,
  schemaFormValidator,
  schemaValidator,
} from '@panux-ui/core/validation';
export type {
  FormDataObject,
  FormDataToObjectOptions,
  FormErrors,
  FormValidator,
  IssuesToErrorsOptions,
  SchemaFormValidator,
  SchemaFormValidatorOptions,
  SchemaValidator,
  SchemaValidatorContext,
  SchemaValidatorOptions,
  StandardSchemaIssue,
  StandardSchemaResult,
  StandardSchemaV1Like,
  ValidatorContext,
  ValidatorResult,
} from '@panux-ui/core/validation';
