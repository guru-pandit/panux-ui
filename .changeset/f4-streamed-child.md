---
'@panux-ui/core': patch
'@panux-ui/react': patch
---

Fix `SegmentedControl.Root asChild` (and the same pattern in `SegmentedControl.Item`, `Slider.Thumb`, `Select.Value` and the control inside a Field) crashing on a client-side navigation. These parts look inside their `asChild` child, and on a client navigation a Server Component child arrives as a lazy node that is not yet an element, so the Root wrapped it in a Fragment that took the radiogroup role and the ref and the page threw "element.current?.querySelectorAll is not a function". They now wait for the element to arrive, as `Slot` already does (they need a `Suspense` boundary above them, which a Next.js App Router page already has). A hard page load was never affected. In forced-colors mode the checked segment of `SegmentedControl` is no longer drawn on a Canvas text backplate, so its `HighlightText` label stays readable on the `Highlight` indicator.
