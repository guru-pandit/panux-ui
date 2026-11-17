---
'@panux-ui/core': patch
---

Harden `useAction` (behaviour change of the `useAction` hook shipped earlier). A handler that returns a thenable whose `then` getter throws now goes to the `error` state instead of making `run` throw synchronously. A consumer `onStateChange` that throws can no longer corrupt the lifecycle: state and the reset timer are settled before the callback is called, so the button is never left stuck `pending`, the handler's promise is never orphaned and the reset timer is never skipped; the callback's error is re-thrown asynchronously (from a microtask, so it surfaces as an uncaught error) and `run` still never rejects.
