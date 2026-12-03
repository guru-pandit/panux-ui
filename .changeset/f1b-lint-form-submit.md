---
'@panux-ui/eslint-plugin': minor
---

Extend `panux/icon-button-label` to `Form.Submit` and the flat `FormSubmit` from `@panux-ui/react`. `Form.Submit` passes no pending, success or error label to its Button (the form announces them), so a submit that holds only an icon has no accessible name. The new `iconOnlySubmitNoName` message id reports a `Form.Submit` with no children or exactly one nameless `svg` and no `aria-label`, `aria-labelledby` or `title` with a value, with the same silences as `iconOnlyButtonNoName` (a spread attribute, `asChild`, a `children` or `dangerouslySetInnerHTML` attribute, anything the file cannot show). Its message asks for text, `aria-label` or `aria-labelledby`, not for `IconButton`. Names resolve through `Form.Submit` and `FormSubmit` imported by name, alias, namespace (`P.Form.Submit`) or the `@panux-ui/react/form` subpath. No change to the existing four message ids.
