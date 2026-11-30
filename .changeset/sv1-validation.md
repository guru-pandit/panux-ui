---
"@panux-ui/core": minor
"@panux-ui/react": minor
---

Add the server-safe `validation` entry (`@panux-ui/core/validation`, re-exported as `@panux-ui/react/validation` and from the `@panux-ui/react` barrel) with `schemaValidator` and `composeValidators`. `schemaValidator(schema, { toInput, message })` turns a Standard Schema v1 schema (tested with zod, valibot and yup; it should work with any other Standard Schema v1 library) into a Field `validate` function: it stays synchronous for a synchronous schema, uses the first issue's message unless `message` overrides it, and never needs a schema library as a dependency. `composeValidators(...validators)` runs validators in order and stops at the first message; its validators are typed with the Field context by default (`element`, `validity`), so a consumer's TypeScript must be 5.4 or newer to use it (it relies on `NoInfer`).
