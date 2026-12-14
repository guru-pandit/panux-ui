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
Announce was used on the same phone and Chrome on 2026-12-14 and passed.

### TalkBack with Chrome

| Component | Result |
|---|---|
| Button, Icon Button, Close Button | Passed |
| Checkbox, Radio, Switch | Passed |
| Slider | Passed |
| Select, Native Select | Passed |
| Form | Passed |
| Number Input | **Failed on 2026-12-13, passed on 2026-12-14.** The Increase and Decrease steppers could not be focused or tapped, because they were `aria-hidden` when no `aria-label` was passed. Fixed in commit 7518c2f (named buttons, "Increase" and "Decrease"). Re-tested on the preview built from 7518c2f on 2026-12-14: the steppers work. |
| Input, Textarea, Field, Fieldset, Segmented Control, Announce | Passed |

## Run 2: NVDA with Firefox

- **Run by:** Guruprasad Pandit
- **Date:** 2026-12-14
- **Screen reader and browser:** NVDA 2026.3.2 (2026.3.2.58707) with Firefox 162.0, Windows 11
- **Site:** the local docs server on `release/0.1.0-alpha` at 53c7c54
- **Result:** every component passed: Button, Icon Button, Close Button, Input, Textarea, Field, Fieldset, Form,
  Checkbox, Radio, Switch, Native Select, Select, Number Input, Slider, Segmented Control and Announce.
  No problem was reported.

## Run 3: Windows High Contrast

- **Run by:** Guruprasad Pandit
- **Date:** 2026-12-14
- **System:** Windows 11 26H2 (OS build 26300.10248), contrast theme **Night sky**
- **Browser:** Chrome 158.0.8127.108
- **Site:** the local docs server on `release/0.1.0-alpha` at 25bf1ca
- **Result:** every component passed. Screenshots of every component family were reviewed: Button, Icon Button and
  Close Button (sizes, states, disabled); Input, Textarea and Field (labels, hints, invalid and disabled states);
  Fieldset; Segmented Control (the selected label is readable); Switch, Checkbox and Radio (checked and unchecked
  are clearly different); Select (open list, highlighted and selected rows); Native Select; Number Input;
  Slider (track, fill and thumb); Form (error line with an icon and a message); Announce. The keyboard focus
  ring is visible on every control family, disabled controls are shown in grey, and no state depends on colour alone.
  No finding was raised. Light contrast themes (Aquatic, Desert) were not tried.

## Not yet run

- Windows High Contrast with a light contrast theme (only Night sky was run)
- VoiceOver with Safari on macOS and on iOS (the maintainers have no Apple device)
- Real Safari
