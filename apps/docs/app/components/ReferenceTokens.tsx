import { Fragment } from 'react';
import { referenceData, type ColorToken, type ContrastRow, type StaticToken } from '../../lib/referenceData';
import { DocsTable } from './mdxElements';
import styles from './Reference.module.css';

/*
 * Server components for the Tokens and Contrast pairings pages. The values come
 * from `.generated/reference-data.json`, which the generator reads out of the
 * built token stylesheet, so a swatch shows the value the stylesheet really
 * holds in each of the three themes. A swatch is decoration: the value is also
 * written next to it as text, so nothing here relies on color alone.
 */

const THEMES = ['light', 'dark', 'contrast'] as const;
const THEME_TITLES = { light: 'Light', dark: 'Dark', contrast: 'Contrast' } as const;

/** Groups tokens by their `group`, keeping the order of first appearance. */
function groupBy<T extends { group: string }>(tokens: readonly T[]): Array<[string, T[]]> {
  const map = new Map<string, T[]>();
  for (const token of tokens) {
    const list = map.get(token.group) ?? [];
    list.push(token);
    map.set(token.group, list);
  }
  return [...map.entries()];
}

function Swatch({ value }: { value: string }) {
  // `value` is a token value read from the built stylesheet: dynamic data, not a styling choice.
  return <span className={styles.swatch} style={{ backgroundColor: value }} aria-hidden="true" />;
}

function ColorTable({ group, tokens }: { group: string; tokens: ColorToken[] }) {
  return (
    <DocsTable label={`${group} color tokens`}>
      <thead>
        <tr>
          <th>Token</th>
          <th>TypeScript path</th>
          {THEMES.map((theme) => (
            <th key={theme}>{THEME_TITLES[theme]}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {tokens.map((token) => (
          <tr key={token.name}>
            <td>
              <code>{token.name}</code>
            </td>
            <td>
              <code>{token.path}</code>
            </td>
            {THEMES.map((theme) => (
              <td key={theme}>
                <span className={styles.swatchCell}>
                  <Swatch value={token.values[theme]} />
                  <code>{token.values[theme]}</code>
                </span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </DocsTable>
  );
}

function StaticTable({ group, tokens }: { group: string; tokens: StaticToken[] }) {
  return (
    <DocsTable label={`${group} tokens`}>
      <thead>
        <tr>
          <th>Token</th>
          <th>TypeScript path</th>
          <th>Value</th>
          <th>Changes when</th>
        </tr>
      </thead>
      <tbody>
        {tokens.map((token) => (
          <tr key={token.name}>
            <td>
              <code>{token.name}</code>
            </td>
            <td>
              <code>{token.path}</code>
            </td>
            <td>
              <code className={styles.mono}>{token.value}</code>
            </td>
            <td>
              {token.overrides && token.overrides.length > 0
                ? token.overrides.map((override) => (
                    <Fragment key={override.when}>
                      <code>@media {override.when}</code> it is <code className={styles.mono}>{override.value}</code>
                    </Fragment>
                  ))
                : 'never'}
            </td>
          </tr>
        ))}
      </tbody>
    </DocsTable>
  );
}

/**
 * The tokens of the contract, by kind. `kind="colors"` lists every color token with
 * its light, dark and contrast value, `kind="static"` the tokens that do not change
 * with the mode (space, radius, type, motion, sizes) and `kind="density"` the
 * density multipliers.
 */
export function TokensReference({ kind }: { kind: 'colors' | 'static' | 'density' }) {
  if (kind === 'colors') {
    return (
      <>
        {groupBy(referenceData.tokens.colors).map(([group, tokens]) => (
          <div key={group}>
            <h3 id={`colors-${group}`} className={styles.componentHeading}>
              {group}
            </h3>
            <ColorTable group={group} tokens={tokens} />
          </div>
        ))}
      </>
    );
  }
  if (kind === 'static') {
    return (
      <>
        {groupBy(referenceData.tokens.static).map(([group, tokens]) => (
          <div key={group}>
            <h3 id={`static-${group}`} className={styles.componentHeading}>
              {group}
            </h3>
            <StaticTable group={group} tokens={tokens} />
          </div>
        ))}
      </>
    );
  }
  return (
    <DocsTable label="Density multipliers">
      <thead>
        <tr>
          <th>Density</th>
          <th>
            Multiplier of <code>--panux-density</code>
          </th>
        </tr>
      </thead>
      <tbody>
        {referenceData.tokens.density.map((mode) => (
          <tr key={mode.mode}>
            <td>
              <code>{mode.mode}</code>
            </td>
            <td>
              <code>{mode.value}</code>
            </td>
          </tr>
        ))}
      </tbody>
    </DocsTable>
  );
}

function Sample({ row, theme }: { row: ContrastRow; theme: (typeof THEMES)[number] }) {
  const { foreground, background } = row.themes[theme];
  // Colors are the measured token values for this theme: dynamic data.
  if (row.threshold >= 4.5) {
    return (
      <span className={styles.sample} style={{ color: foreground, backgroundColor: background }} aria-hidden="true">
        Aa
      </span>
    );
  }
  return (
    <span className={styles.sample} style={{ backgroundColor: background }} aria-hidden="true">
      <span className={styles.sampleBar} style={{ backgroundColor: foreground }} />
    </span>
  );
}

/**
 * Every pairing of `lib/contrast-pairs.json` with its measured contrast ratio in the
 * light, dark and contrast themes. The ratios are computed at build time from the
 * built token stylesheet; the build fails when a ratio is under its threshold, so no
 * row can show a failing pair as passing.
 */
export function ContrastReference() {
  const { rows } = referenceData.contrast;
  return (
    <DocsTable label="Contrast pairings">
      <thead>
        <tr>
          <th>Pairing</th>
          <th>Needs</th>
          {THEMES.map((theme) => (
            <th key={theme}>{THEME_TITLES[theme]}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td>
              <span className={styles.pairLabel}>{row.label}</span>
              <span className={styles.pairTokens}>
                <code>{row.foreground.name}</code> on <code>{row.background.name}</code>
              </span>
            </td>
            <td>{row.threshold}:1</td>
            {THEMES.map((theme) => {
              const cell = row.themes[theme];
              return (
                <td key={theme}>
                  <span className={styles.ratioCell}>
                    <Sample row={row} theme={theme} />
                    {cell.ratio}:1 <span className={cell.passes ? styles.pass : styles.fail}>{cell.passes ? 'passes' : 'fails'}</span>
                  </span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </DocsTable>
  );
}
