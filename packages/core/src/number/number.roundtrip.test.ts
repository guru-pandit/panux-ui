import { describe, expect, it } from 'vitest';
import { createNumberFormatter, getNumberSymbols, parseNumber } from './number';

/**
 * Round trip over real locales. Every expected separator, digit and sign is
 * DERIVED from Intl at test time and never typed by hand, because ICU data
 * differs between Node 20 and Node 22 (see testing-strategy.md F3 guards).
 */
const LOCALES = ['en-US', 'en-IN', 'de-DE', 'fr-FR', 'ar-EG', 'fa-IR', 'hi-IN', 'ja-JP'] as const;
const VALUES = [0, 1, 7, 12, 123, 1234, 1234.5, 98765.432, 1234567.891, 0.5, 0.001, -1, -1234.5, -9876543.21];

describe.each(LOCALES)('number round trip in %s', (locale) => {
  const formatter = createNumberFormatter(locale);
  const symbols = getNumberSymbols(locale);

  it('reads its symbols from Intl, not from a table', () => {
    const parts = createNumberFormatter(locale, { minimumFractionDigits: 1 }).formatToParts(
      -1234567.5,
    );
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    expect(symbols.decimal).toBe(part('decimal').normalize('NFKC'));
    expect(symbols.digits).toHaveLength(10);
    expect(new Set(symbols.digits).size).toBe(10);
    expect(symbols.digits.map((digit, index) => digit === formatter.format(index).normalize('NFKC'))).not.toContain(false);
  });

  it.each(VALUES)('parses what the formatter wrote for %s', (value) => {
    const text = formatter.format(value);
    expect(parseNumber(text, symbols), JSON.stringify(text)).toBe(roundLikeFormatter(value));
  });

  it('parses a typed value with ASCII digits and the locale decimal', () => {
    const typed = `1234${symbols.decimal}5`;
    expect(parseNumber(typed, symbols)).toBe(1234.5);
  });

  it('parses a value written with the locale group separator', () => {
    const typed = `1${symbols.group}234${symbols.decimal}5`;
    expect(parseNumber(typed, symbols)).toBe(1234.5);
  });

  it('parses the percent format', () => {
    const percent = createNumberFormatter(locale, { style: 'percent', maximumFractionDigits: 2 });
    const percentSymbols = getNumberSymbols(locale, { style: 'percent' });
    for (const value of [0.5, 0.125, 1, 0.07]) {
      const text = percent.format(value);
      expect(parseNumber(text, percentSymbols), JSON.stringify(text)).toBeCloseTo(value, 10);
    }
  });

  it('parses the currency format', () => {
    const options = { style: 'currency', currency: 'USD' } as const;
    const currency = createNumberFormatter(locale, options);
    const currencySymbols = getNumberSymbols(locale, options);
    for (const value of [0, 5, 1234.5, -42.25]) {
      const text = currency.format(value);
      expect(parseNumber(text, currencySymbols), JSON.stringify(text)).toBe(value);
    }
  });

  it('parses the same digits in full-width form', () => {
    const wide = '１２３';
    expect(parseNumber(wide, symbols)).toBe(123);
  });
});

/** The value as the default formatter (3 fraction digits) rounds it, so the expectation matches the text. */
function roundLikeFormatter(value: number): number {
  return Number(value.toFixed(3));
}
