/**
 * Locale-aware number helpers behind the Number Input and the Slider. The
 * entry is server-safe: it touches no browser global and imports no react, so
 * a Server Component or a Server Action can import it. All formatting and
 * parsing goes through `Intl`; nothing here hard-codes a separator.
 */

/** The symbols one locale (and one set of format options) uses to write a number. */
export interface NumberSymbols {
  /** The decimal separator, for example `.` or `,`. */
  readonly decimal: string;
  /** The group (thousands) separator, or an empty string when the locale does not group. */
  readonly group: string;
  /** The minus sign the locale writes. Parsing also accepts the ASCII hyphen-minus and U+2212. */
  readonly minus: string;
  /** The ten digits, `0` to `9`, as the locale writes them (native-script digits for some locales). */
  readonly digits: readonly string[];
  /** Currency and unit strings the format puts around the number; parsing strips them. */
  readonly affixes: readonly string[];
  /** `true` for `style: 'percent'`: a bare typed number is read as a percent (`50` is `0.5`), as `50%` is. */
  readonly percent?: boolean;
  /** `true` for `currencySign: 'accounting'`: a number in parentheses is negative (`($5.00)` is `-5`). */
  readonly accounting?: boolean;
  /** For `notation: 'compact'`: the suffixes the format writes (`K`, `M`, `thousand`) and the power of ten each stands for. Read from `Intl`, never typed in. */
  readonly suffixes?: readonly NumberSuffix[];
}

/** A compact-notation suffix and the power of ten it multiplies by (`K` is 3). */
export interface NumberSuffix {
  readonly text: string;
  readonly exponent: number;
}

/**
 * The longest text `parseNumber` reads, in characters. Anything longer is not a
 * number a person typed, and is rejected before any work is done on it, so an
 * attacker-sized form field cannot stall a server that parses it.
 */
export const MAX_NUMBER_TEXT_LENGTH = 256;

/** Characters that only steer bidirectional layout; they are never part of a number. */
const BIDI_MARKS = /[‎‏؜‪-‮⁦-⁩]/g;
/** Every dash-like character a user may type for a minus sign, folded to the ASCII hyphen-minus. */
const MINUS_LIKE = /[−‐-―]/g;
/** What is left of a number once every symbol is gone. Each alternative starts differently (a digit run, or a dot), so matching never backtracks over a long run. */
const PLAIN_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

function normalize(text: string): string {
  return text.normalize('NFKC').replace(BIDI_MARKS, '');
}

/**
 * Builds an `Intl.NumberFormat`. A locale the runtime does not know (it throws
 * a `RangeError`) falls back to `'en-US'` so a typo in a locale never breaks
 * rendering, and options the runtime rejects with a `RangeError` (a currency
 * that is not a code, a digit count out of range) fall back to no options in
 * the same locale; `onFallback`, when given, is called once in that case so a
 * caller can warn. A `TypeError` (a currency style without a `currency`) is a
 * programming error and still throws.
 */
export function createNumberFormatter(
  locale: string,
  options?: Intl.NumberFormatOptions,
  onFallback?: () => void,
): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  try {
    return new Intl.NumberFormat('en-US', options);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  // The options themselves are bad: keep the locale when it is known, else en-US.
  onFallback?.();
  try {
    return new Intl.NumberFormat(locale);
  } catch {
    return new Intl.NumberFormat('en-US');
  }
}

/** The number of digits to round to: the larger precision of `step` and of `min` (when set). */
export function gridPrecision(step: number, min?: number): number {
  return Math.max(precisionOf(step), min !== undefined ? precisionOf(min) : 0);
}

/**
 * Rounds `value` to `digits` digits after the decimal point (at most 100) as the
 * number is written, so a tie rounds up (`1.005` to two digits is `1.01`) where
 * `Number.toFixed` goes by the binary expansion (`1`). It drops float noise
 * (`0.1 + 0.2` to one digit is `0.3`). The shift is done on the decimal text, so
 * a number with many digits keeps all of them.
 */
export function roundToPrecision(value: number, digits: number): number {
  const places = Math.min(100, Math.max(0, digits));
  const text = String(value);
  // Exponent text (1e-7, 1e21) cannot take a second exponent: toFixed is exact enough there.
  if (!Number.isFinite(value) || text.includes('e')) return Number(value.toFixed(places));
  const shifted = Math.round(Number(`${text}e${places}`));
  // Beyond 1e21 the value has no digits to the right of the point at this precision.
  if (!Number.isFinite(shifted) || Math.abs(shifted) >= 1e21) return value;
  return Number(`${shifted}e-${places}`);
}

/** Samples of each power of ten: a locale may spell one thousand, a fraction of a thousand and five thousand in different forms (French: mille, millier, mille). */
const COMPACT_SAMPLES = [1, 1.5, 2, 5];

function compactSuffixes(locale: string, options: Intl.NumberFormatOptions | undefined): NumberSuffix[] {
  if (options?.notation !== 'compact') return [];
  const formatter = createNumberFormatter(locale, {
    notation: 'compact',
    compactDisplay: options.compactDisplay,
    numberingSystem: 'latn',
    useGrouping: false,
    maximumFractionDigits: 2,
  });
  const found = new Map<string, number>();
  for (let power = 3; power <= 15; power += 1) {
    for (const sample of COMPACT_SAMPLES) {
      const value = sample * 10 ** power;
      const parts = formatter.formatToParts(value);
      const text = parts
        .filter((part) => part.type === 'compact')
        .map((part) => normalize(part.value).replace(/\s+/g, ''))
        .join('');
      if (text === '' || found.has(text)) continue;
      const digits = parts
        .filter((part) => part.type === 'integer' || part.type === 'decimal' || part.type === 'fraction')
        .map((part) => (part.type === 'decimal' ? '.' : part.value))
        .join('');
      // Some locales write "one thousand" with no digit at all (French "mille").
      const shown = digits === '' ? 1 : Number(digits);
      if (!(shown > 0)) continue;
      found.set(text, Math.round(Math.log10(value / shown)));
    }
  }
  // The longest first, so "thousand" is never read as a shorter suffix it ends with.
  return [...found]
    .map(([text, exponent]) => ({ text, exponent }))
    .sort((a, b) => b.text.length - a.text.length);
}

/**
 * Reads the decimal and group separators, the minus sign, the ten digits and
 * any currency or unit text of a locale from `Intl` (`formatToParts`), so
 * `parseNumber` reads back what the formatter wrote.
 */
export function getNumberSymbols(locale: string, options?: Intl.NumberFormatOptions): NumberSymbols {
  const sampleOptions: Intl.NumberFormatOptions = {
    style: options?.style,
    currency: options?.currency,
    currencyDisplay: options?.currencyDisplay,
    unit: options?.unit,
    unitDisplay: options?.unitDisplay,
    numberingSystem: options?.numberingSystem,
    useGrouping: true,
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  };
  const parts = createNumberFormatter(locale, sampleOptions).formatToParts(-12345678.5);
  const find = (type: Intl.NumberFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';
  const affixes = parts
    .filter((part) => part.type === 'currency' || part.type === 'unit')
    .map((part) => normalize(part.value))
    .filter((value) => value !== '');

  const digitFormatter = createNumberFormatter(locale, {
    numberingSystem: options?.numberingSystem,
    useGrouping: false,
  });
  const digits = Array.from({ length: 10 }, (_, index) => normalize(digitFormatter.format(index)));

  return {
    decimal: normalize(find('decimal')) || '.',
    group: normalize(find('group')),
    minus: normalize(find('minusSign')) || '-',
    digits,
    affixes,
    percent: options?.style === 'percent',
    accounting: options?.currencySign === 'accounting',
    suffixes: compactSuffixes(locale, options),
  };
}

/**
 * Reads a number from text a person typed or pasted. It understands the
 * locale's decimal and group separators, native-script and full-width digits,
 * the Unicode minus sign, a percent sign (`'50%'` becomes `0.5`), and strips
 * currency symbols and the affixes in `symbols`. With `symbols.percent` a bare
 * number is a percent too (`'50'` becomes `0.5`), so the text the formatter
 * writes reads back; with `symbols.accounting` a number in parentheses is
 * negative, and with `symbols.suffixes` a compact suffix (`'1.5K'`) scales the
 * number. Returns `null` when the text is empty, longer than
 * `MAX_NUMBER_TEXT_LENGTH` or not a number; it never returns `NaN`. The work is
 * linear in the length of the text.
 */
export function parseNumber(text: string, symbols: NumberSymbols): number | null {
  if (text.length > MAX_NUMBER_TEXT_LENGTH) return null;
  let value = normalize(text);

  const nativeDigits = new Map<string, string>();
  symbols.digits.forEach((digit, index) => {
    for (const char of Array.from(digit)) nativeDigits.set(char, String(index));
  });
  value = Array.from(value, (char) => nativeDigits.get(char) ?? char).join('');

  let exponent = symbols.percent || /[%٪]/.test(value) ? -2 : 0;
  for (const affix of symbols.affixes) value = value.split(affix).join('');
  value = value.replace(/[%٪]/g, '').replace(/\p{Sc}/gu, '');

  value = value.replace(/\s+/g, '');
  if (symbols.accounting && value.length > 2 && value.startsWith('(') && value.endsWith(')')) {
    value = `-${value.slice(1, -1)}`;
  }
  const minus = normalize(symbols.minus);
  if (minus && minus !== '-') value = value.split(minus).join('-');
  value = value.replace(MINUS_LIKE, '-');

  // Before the separators: a suffix such as "Mio." holds a dot that is not a decimal.
  for (const suffix of symbols.suffixes ?? []) {
    if (value.length > suffix.text.length && value.endsWith(suffix.text)) {
      value = value.slice(0, value.length - suffix.text.length);
      exponent += suffix.exponent;
      break;
    }
  }

  const group = normalize(symbols.group).replace(/\s+/g, '');
  const decimal = normalize(symbols.decimal) || '.';
  if (group) {
    // An apostrophe-style group is typed either way.
    const groups = group === '’' || group === "'" ? ["'", '’'] : [group];
    for (const char of groups) value = value.split(char).join('');
  }
  if (decimal !== '.') value = value.split(decimal).join('.');

  if (!PLAIN_NUMBER.test(value)) return null;
  // A shifted exponent keeps the decimal exact: 1.1 with 3 is 1100, not 1100.0000000000002.
  const parsed = Number(exponent === 0 ? value : `${value}e${exponent}`);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Keeps only the characters that can be part of a number written for
 * `symbols`, in order, and drops the rest, so `filterNumberText('12abc', symbols)`
 * is `'12'`. Allowed: the ASCII digits and the locale's digits (and any
 * character that normalises to a digit, such as a full-width one), both
 * separators `.` and `,` plus the locale's own decimal and group (which one is
 * the decimal is for `parseNumber` to decide, not this filter), the ASCII
 * hyphen, U+2212, the dash-like characters and the locale minus, `+`,
 * whitespace (NBSP and narrow NBSP included), bidirectional marks, every
 * character of a currency or unit affix and of a compact suffix, `%` and the
 * Arabic percent sign only for the percent style, and parentheses only for
 * accounting. Never `e` or `E` (scientific notation is not read). It changes
 * no value: the text still goes through `parseNumber` on commit.
 */
export function filterNumberText(text: string, symbols: NumberSymbols): string {
  const allowed = new Set<string>(['.', ',', '+', '-']);
  const add = (chars: string) => {
    for (const char of Array.from(chars)) allowed.add(char);
  };
  add(symbols.decimal);
  add(symbols.group);
  add(symbols.minus);
  add(normalize(symbols.minus));
  for (const digit of symbols.digits) add(digit);
  for (const affix of symbols.affixes) add(affix);
  for (const suffix of symbols.suffixes ?? []) add(suffix.text);
  if (symbols.percent) add('%٪');
  if (symbols.accounting) add('()');
  const isAllowed = (char: string): boolean =>
    allowed.has(char) ||
    /^[\d\s]$/.test(char) ||
    /^[\u2010-\u2015\u2212]$/.test(char) ||
    /^[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]$/.test(char);
  let result = '';
  for (const char of Array.from(text)) {
    if (isAllowed(char)) {
      result += char;
      continue;
    }
    // A character that normalises to allowed ones (a full-width digit or minus).
    const folded = normalize(char);
    if (folded !== char && folded !== '' && Array.from(folded).every(isAllowed)) result += char;
  }
  return result;
}

/**
 * Limits `value` to the range from `min` to `max`. Either bound may be left
 * out (`undefined`). If `min` is above `max`, `max` wins.
 */
export function clamp(value: number, min?: number, max?: number): number {
  let result = value;
  if (min !== undefined && result < min) result = min;
  if (max !== undefined && result > max) result = max;
  return result;
}

/**
 * The number of digits after the decimal point in the shortest decimal
 * written form of `step`, exponent notation included (`0.1` is 1, `1e-7` is 7,
 * `5` is 0).
 */
export function precisionOf(step: number): number {
  if (!Number.isFinite(step)) return 0;
  const [mantissa = '', exponent] = String(step).toLowerCase().split('e');
  const decimals = (mantissa.split('.')[1] ?? '').length;
  const shift = exponent === undefined ? 0 : Number(exponent);
  return Math.max(0, decimals - shift);
}

/**
 * Rounds `value` to the nearest multiple of `step` counted from `min`, then
 * to the precision of `step` and `min`, so `snapToStep(0.1 + 0.2, 0, 0.1)` is
 * exactly `0.3`. It does not clamp: clamp the result to the range. A `step`
 * that is not a positive finite number, or one so small that the distance from
 * `min` divided by `step` is not finite (a step of `5e-324`), returns `value`
 * unchanged.
 */
export function snapToStep(value: number, min: number, step: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) return value;
  const base = Number.isFinite(min) ? min : 0;
  if (!Number.isFinite((value - base) / step)) return value;
  // toPrecision absorbs float noise so a tie such as 1.005 / 0.01 rounds as written.
  const steps = Math.round(Number(((value - base) / step).toPrecision(12)));
  const precision = Math.min(100, Math.max(precisionOf(step), precisionOf(base)));
  return Number((base + steps * step).toFixed(precision));
}
