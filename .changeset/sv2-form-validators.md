---
"@panux-ui/core": minor
"@panux-ui/react": minor
---

Add the form-level validation helpers to the server-safe `validation` entry (`@panux-ui/core/validation`, re-exported as `@panux-ui/react/validation` and from the `@panux-ui/react` barrel). `schemaFormValidator(schema, { toInput, pathToName, message })` turns a Standard Schema v1 schema (tested with zod, valibot and yup) into a whole-form validator that returns the messages by field name; it stays synchronous for a synchronous schema. `issuesToErrors(issues, { pathToName, message })` turns the issues of a failed result into the same map (a Server Action can return it), joining issue paths with dots and using the key `''` for an issue with no field. `formDataToObject(formData, { arrays })` turns a `FormData` into a flat object with a null prototype. The `FormErrors` and `FormValidator` types are exported with them.
