# Manual accessibility checks for 0.1.0-alpha

The checks no automated run can do. Each result below is also a cell in the
[manual accessibility matrix](../../apps/docs/lib/manual-qa.json) shown on the Accessibility page of the docs
site. A result is recorded only with who ran it, when, with what and where these notes are.

## Run 1: real touch device and TalkBack

- **Run by:** Guruprasad Pandit
- **Date:** 2026-12-13
- **Device:** Realme Narzo 70 Pro 5G, Android 16
- **Browser:** Chrome 155.0.8059.84
- **Screen reader:** TalkBack 17.0.1
- **Site:** the `release/0.1.0-alpha` Vercel preview (built before the Number Input stepper change; the 2026-12-14 re-test used the preview built from 7518c2f)

### Real touch device

Every component page was used by touch. No touch problem was reported. The one finding was about size, not
function: on a touch screen `sm` and `md` controls both render 44px tall (the coarse-pointer minimum target
size), so they look the same on a phone. That is by design and is now explained under Sizes on the control pages.
Announce has no touch surface and is not recorded.

### TalkBack with Chrome

| Component | Result |
|---|---|
| Button, Icon Button, Close Button | Passed |
| Checkbox, Radio, Switch | Passed |
| Slider | Passed |
| Select, Native Select | Passed |
| Form | Passed |
| Number Input | **Failed on 2026-12-13, passed on 2026-12-14.** The Increase and Decrease steppers could not be focused or tapped, because they were `aria-hidden` when no `aria-label` was passed. Fixed in commit 7518c2f (named buttons, "Increase" and "Decrease"). Re-tested on the preview built from 7518c2f on 2026-12-14: the steppers work. |
| Input, Textarea, Field, Fieldset, Segmented Control, Announce | Not run |

## Not yet run

- NVDA with Firefox on Windows
- Windows High Contrast
- VoiceOver with Safari on macOS and on iOS (the maintainers have no Apple device)
- Real Safari
