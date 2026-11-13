---
'@panux-ui/core': minor
---

Add `useAction` (also at `@panux-ui/core/use-action`): tracks an async action as `idle -> pending -> success | error`. `run` never rejects, ignores re-entry while pending, and discards stale results; `reset` and an optional `resetAfter` return to idle. A handler that returns synchronously moves `success` or `error` from an earlier run back to `idle`. Only a finite `resetAfter` from just above `0` up to `2147483647` schedules a reset; omitted, `0`, a negative number, `NaN`, `Infinity` and anything above `2147483647` mean the state stays until `reset` or the next `run` (the same rule as `announce()` `clearAfter`). A transition that leaves the state and error unchanged does not re-render. It does not announce and sets no attributes; components compose it with `announce()` and `data-state`.
