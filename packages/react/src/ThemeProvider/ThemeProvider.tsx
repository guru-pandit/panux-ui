'use client';

import { useMergedRefs } from '@panux-ui/core/use-merged-refs';
import { invariant, warnOnce } from '@panux-ui/core/warn';
import { themeClassName, type ThemeMode, type ThemeOverride } from '@panux-ui/tokens';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentPropsWithRef,
} from 'react';
import { ThemeScript } from './ThemeScript';
import {
  DEFAULT_STORAGE_KEY,
  isPreference,
  readOsDark,
  readPreference,
  resolve,
  subscribeOs,
  subscribePreference,
  writePreference,
  type ThemeDensity,
  type ThemePreference,
} from './themeStore';
import { themeOverrideToStyle } from './themeOverrideToStyle';
import { cx } from '../styles/cx';

/** What `useTheme()` returns. */
export interface UseThemeReturn {
  /** The chosen preference: a mode, or `'system'` to follow the OS. */
  theme: ThemePreference;
  /** The mode actually applied; always equal to the root's `data-theme`. */
  resolvedTheme: ThemeMode;
  /** The OS colour scheme right now (`'light'` when it cannot be asked, e.g. on the server). */
  systemTheme: 'light' | 'dark';
  /** Chooses a preference. Uncontrolled, it is stored; controlled, only `onThemeChange` is called. */
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<UseThemeReturn | null>(null);

export interface ThemeProviderProps extends ComponentPropsWithRef<'div'> {
  /**
   * The preference used when nothing valid is stored, and what the server
   * renders (`'system'` renders as light); `'system'` follows the OS. An
   * uncontrolled provider owns the state from it. A controlled provider uses
   * it only as the pre-paint fallback of the script it renders when given a
   * `storageKey`.
   * @default 'system'
   */
  defaultTheme?: ThemePreference;
  /**
   * Controlled preference. When passed, the provider never reads or writes
   * storage for its own state and `onThemeChange` is the only way to change it.
   */
  theme?: ThemePreference;
  /** Called on every `setTheme`, controlled or uncontrolled, with the chosen preference. */
  onThemeChange?: (theme: ThemePreference) => void;
  /**
   * The `localStorage` key an uncontrolled provider reads and writes; an empty
   * string means the default key. A controlled provider only reads it, and
   * only when you pass a non-empty value, as a hint so the first paint can
   * match a stored choice; it never writes it, and an empty string means no
   * key.
   * @default 'panux-ui-theme'
   */
  storageKey?: string;
  /** CSP nonce for the inline pre-paint script (alternatively allow its documented `sha256` hash). */
  nonce?: string;
  /** Runtime token overrides, applied as inline CSS custom properties on the theme root. */
  themeOverride?: ThemeOverride;
  /**
   * Scales every `--panux-control-height-*` token inside this provider:
   * `compact` is 0.875x, `comfortable` 1x and `spacious` 1.125x, and a control
   * never goes under 24 CSS px (`max(24px, 1.5rem, ...)`, the WCAG 2.2 AA
   * minimum target size, even under a sub-16px root font size). Renders
   * `data-density` on the root. Leave it unset to inherit the density of an enclosing provider
   * (comfortable when there is none); no attribute is rendered then. A value
   * outside the three names renders no attribute and warns once in development.
   * It is not persisted and is not part of `useTheme()`.
   */
  density?: ThemeDensity;
}

const DENSITIES = ['compact', 'comfortable', 'spacious'] as const;

/** The allowlist for the `density` prop at runtime (a JS caller, a cast, a stale value). */
function isDensity(value: unknown): value is ThemeDensity {
  return typeof value === 'string' && (DENSITIES as readonly string[]).includes(value);
}

const subscribeNever = () => () => {};
const getHydrated = () => true;
const getNotHydrated = () => false;
const getServerOsDark = () => false;

/**
 * Owns theme state and renders the `.panux-ui-theme` root element every
 * semantic token selector targets (see packages/tokens/src/semantic/colorVars.css.ts).
 * Uncontrolled, the preference is the validated stored value, else
 * `defaultTheme`; it is written only from `setTheme`, shared between providers
 * with the same `storageKey` (in this tab and across tabs), and `'system'`
 * follows the OS live. Renders `ThemeScript` internally, in server HTML and
 * its hydration only, so nesting `ThemeProvider` anywhere in a server-rendered
 * tree still gets no-FOUC correction scoped to that instance; a provider mounted
 * on the client renders no script and reads the stored value on its first render
 * — see docs/adr/0001-styling-engine-and-rsc-strategy.md.
 *
 * @dataAttribute data-theme light|dark|contrast The mode actually applied to the root element; a `'system'` preference is resolved to `light` or `dark`.
 * @dataAttribute data-density compact|comfortable|spacious The density in effect; absent when no valid `density` is set.
 */
// The one stateful component that does not use `useControllableState` (its
// uncontrolled state is a persisted cross-tab store); the exception and its
// rules are recorded in .claude/context/react-patterns.md.
export function ThemeProvider({
  children,
  defaultTheme: defaultThemeProp = 'system',
  theme,
  onThemeChange,
  storageKey,
  nonce,
  themeOverride,
  density,
  className,
  style,
  ref,
  ...rest
}: ThemeProviderProps) {
  const isControlled = theme !== undefined;
  const defaultTheme: ThemePreference = isPreference(defaultThemeProp) ? defaultThemeProp : 'system';
  // Uncontrolled: '' means the default key, and the script gets this same key.
  const key = storageKey || DEFAULT_STORAGE_KEY;

  if (process.env.NODE_ENV !== 'production' && density !== undefined && !isDensity(density)) {
    warnOnce(
      'ThemeProvider:density',
      `ThemeProvider \`density\` must be one of ${DENSITIES.map((d) => `'${d}'`).join(', ')}; got ${JSON.stringify(density)}, so no \`data-density\` is rendered.`,
    );
  }

  const wasControlled = useRef(isControlled);
  if (process.env.NODE_ENV !== 'production' && wasControlled.current !== isControlled) {
    warnOnce(
      'useControllableState:ThemeProvider',
      'ThemeProvider switched between controlled and uncontrolled. Decide between passing `theme` (controlled) or `defaultTheme` (uncontrolled) and keep it consistent across renders.',
    );
  }
  wasControlled.current = isControlled;

  // Uncontrolled state: the persisted preference. The server snapshot (and so
  // the hydration render) is `defaultTheme`; the client snapshot is the stored
  // value, so a client-only render is correct on its first commit and a
  // hydrated one re-renders once with the real value.
  const subscribeStore = useCallback(
    (notify: () => void) => (isControlled ? () => {} : subscribePreference(key, notify)),
    [isControlled, key],
  );
  const stored = useSyncExternalStore<ThemePreference>(
    subscribeStore,
    () => (isControlled ? defaultTheme : (readPreference(key) ?? defaultTheme)),
    () => defaultTheme,
  );
  // A controlled value outside the allowlist (a JS caller) falls back to the default.
  const preference: ThemePreference = isControlled ? (isPreference(theme) ? theme : defaultTheme) : stored;

  const osDark = useSyncExternalStore(subscribeOs, readOsDark, getServerOsDark);
  const resolvedTheme = resolve(preference, osDark);

  const setTheme = useCallback(
    (next: ThemePreference) => {
      if (!isPreference(next)) return;
      if (!isControlled) writePreference(key, next);
      onThemeChange?.(next);
    },
    [isControlled, key, onThemeChange],
  );

  // Post-hydration reconcile: the inline script (or anything else) may have left
  // `data-theme` different from the resolved value, and React does not patch
  // attributes during hydration. Gated on `hydrated` so it never compares
  // against the server snapshot.
  const hydrated = useSyncExternalStore(subscribeNever, getHydrated, getNotHydrated);
  // Sticky "this provider mounted from server HTML": `hydrated` is false for a
  // server render and for the hydration render, true for a client-only mount.
  // Read once, so the script stays in the tree through hydration and later
  // renders, and a client-only mount never creates one (React 19 warns when a
  // script element is created on the client, and never runs it anyway).
  const [mountedFromServer] = useState(() => !hydrated);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMergedRefs<HTMLDivElement>(rootRef, ref);
  useLayoutEffect(() => {
    if (!hydrated) return;
    const root = rootRef.current;
    if (root && root.getAttribute('data-theme') !== resolvedTheme) {
      root.setAttribute('data-theme', resolvedTheme);
    }
  }, [hydrated, resolvedTheme]);

  const contextValue = useMemo<UseThemeReturn>(
    () => ({
      theme: preference,
      resolvedTheme,
      systemTheme: osDark ? 'dark' : 'light',
      setTheme,
    }),
    [preference, resolvedTheme, osDark, setTheme],
  );

  const overrideStyle = useMemo(() => themeOverrideToStyle(themeOverride), [themeOverride]);

  // Controlled without a key and with an explicit mode: the script has nothing
  // to add and would only fight the controlled value, so it is not rendered.
  // Controlled `'system'` still renders it for the pre-paint OS match, with an
  // empty key so it cannot read the default key. Either way it is rendered only
  // when the provider mounted from server HTML (see `mountedFromServer`): on a
  // client-only mount the first client snapshot already reads the stored value.
  const renderScript =
    mountedFromServer && (!isControlled || Boolean(storageKey) || theme === 'system');

  return (
    <ThemeContext.Provider value={contextValue}>
      <div
        {...rest}
        ref={mergedRef}
        className={cx(themeClassName, className)}
        // After the spread on purpose: `data-theme` must always equal `resolvedTheme`
        // (the `useTheme()` contract), so a consumer value cannot win.
        data-theme={resolvedTheme}
        // Also after the spread so a consumer `data-density` cannot win; rendered
        // only for an allowlisted value, so an unset nested provider inherits
        // the outer density and a stray value never reaches the attribute.
        data-density={isDensity(density) ? density : undefined}
        style={{ ...overrideStyle, ...style }}
        suppressHydrationWarning
      >
        {renderScript ? (
          <ThemeScript
            storageKey={isControlled ? (storageKey || '') : key}
            defaultTheme={defaultTheme}
            nonce={nonce}
          />
        ) : null}
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme(): UseThemeReturn {
  const ctx = useContext(ThemeContext);
  invariant(ctx, 'useTheme must be used within ThemeProvider');
  return ctx;
}
