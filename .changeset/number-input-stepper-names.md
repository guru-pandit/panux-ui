---
"@panux-ui/core": patch
"@panux-ui/react": patch
---

NumberInput.Increment and NumberInput.Decrement are no longer aria-hidden: they are named buttons ("Increase" and "Decrease" by default) that assistive technology such as Android TalkBack can reach. An aria-label or aria-labelledby on the stepper, or on its asChild child, replaces the default name. They stay out of the tab order.
