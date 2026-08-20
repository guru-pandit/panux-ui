/**
 * Barrel for the `./theme-provider` subpath export
 * (`@panux-ui/react/theme-provider`) — the only component directory that
 * spans more than one public file (`ThemeProvider.tsx` + `ThemeScript.tsx`),
 * so it needs its own entry file for tsup's named-entry map to point at
 * (see packages/react/tsup.config.ts). Mirrors exactly what
 * packages/react/src/index.ts re-exports for these two.
 */
export { ThemeProvider, useTheme, type ThemeProviderProps } from './ThemeProvider';
export { ThemeScript } from './ThemeScript';
