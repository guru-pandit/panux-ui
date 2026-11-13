---
'@panux-ui/core': minor
---

Add `announce()` (also at `@panux-ui/core/announce`): speaks a message through one lazily created, visually hidden global live region pair (`polite` and `assertive`, no `role`). It empties the region, writes the message after 100 ms so a repeated message is spoken again, and clears it after `clearAfter` ms (7000 by default). Only a finite `clearAfter` from just above `0` up to `2147483647` (the largest delay a timer supports) schedules a clear; `0`, a negative number, `NaN`, `Infinity` and anything above `2147483647` keep the message until the next `announce` to the same politeness. It carries no built-in strings, is a no-op on the server, and is safe to import from a Server Component. Modals leave `[data-panux-announcer]` out of `inert`.

The hiding styles are exported as `visuallyHiddenStyle` (also from `@panux-ui/core/visually-hidden` and the barrel), a frozen object shared by `VisuallyHidden` and `announce()` so both apply the same clip technique; `announce()` writes it through the CSSOM, never a `style` attribute string.
