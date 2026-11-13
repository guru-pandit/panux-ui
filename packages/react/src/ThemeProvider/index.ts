/**
 * Barrel for the `./theme-provider` subpath export
 * (`@panux-ui/react/theme-provider`) — the only component directory that
 * spans more than one public file (`ThemeProvider.tsx` + `ThemeScript.tsx`),
 * so it needs its own entry file for tsup's named-entry map to point at
 * (see packages/react/tsup.config.ts). Mirrors exactly what
 * packages/react/src/index.ts re-exports from ThemeProvider.tsx, ThemeScript.tsx
 * and themeStore.ts (the three files behind this entry).
 */
export {
  ThemeProvider,
  useTheme,
  type ThemeProviderProps,
  type UseThemeReturn,
} from './ThemeProvider';
// Exported from themeStore.ts on purpose: re-exporting them through ThemeProvider.tsx
// makes the props-table generator emit an empty `ThemePreference` entry.
export type { ThemeDensity, ThemePreference } from './themeStore';
export { ThemeScript, type ThemeScriptProps } from './ThemeScript';
