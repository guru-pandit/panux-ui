---
"@panux-ui/react": patch
---

`ThemeProvider` renders its inline pre-paint script only when it mounted from server HTML (the server render and its hydration). A provider mounted on the client, for example by client-side navigation, no longer creates a script element, which removes React 19's development warning "Encountered a script tag while rendering React component". The first client render already reads the stored preference, so nothing is lost.
