import { describe, expect, it } from 'vitest';
import {
  clamp,
  createNumberFormatter,
  getNumberSymbols,
  parseNumber,
  precisionOf,
  snapToStep,
} from './number';

const en = getNumberSymbols('en-US');
const de = getNumberSymbols('de-DE');

describe('createNumberFormatter', () => {
  it('formats with the locale and options', () => {
    const formatter = createNumberFormatter('en-US', { style: 'percent' });
    expect(formatter.format(0.5)).toBe('50%');
  });

  it('falls back to en-US for a locale the runtime rejects', () => {
    expect(createNumberFormatter('not a locale!', undefined).format(1234.5)).toBe('1,234.5');
  });

  it('still throws for invalid options', () => {
    expect(() => createNumberFormatter('en-US', { style: 'currency' })).toThrow(TypeError);
  });
});

describe('getNumberSymbols', () => {
  it('reads the separators and ten digits from Intl', () => {
    expect(en.decimal).toBe('.');
    expect(en.group).toBe(',');
    expect(en.digits).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(de.decimal).toBe(',');
    expect(de.group).toBe('.');
  });

  it('reads native digits for a numbering system', () => {
    const symbols = getNumberSymbols('en-US', { numberingSystem: 'arab' });
    expect(symbols.digits[3]).toBe('٣');
    expect(parseNumber('١٢٣', symbols)).toBe(123);
  });

  it('collects the currency text of a currency format', () => {
    const symbols = getNumberSymbols('en-US', { style: 'currency', currency: 'USD' });
    expect(symbols.affixes).toContain('$');
  });

  it('is not bothered by options that would break the sample format', () => {
    expect(() =>
      getNumberSymbols('en-US', { maximumFractionDigits: 0, maximumSignificantDigits: 2 }),
    ).not.toThrow();
  });
});

describe('parseNumber', () => {
  it('reads plain and signed numbers', () => {
    expect(parseNumber('42', en)).toBe(42);
    expect(parseNumber('-3.5', en)).toBe(-3.5);
    expect(parseNumber('+7', en)).toBe(7);
    expect(parseNumber('.5', en)).toBe(0.5);
    expect(parseNumber('  12  ', en)).toBe(12);
  });

  it('honours the locale decimal and group', () => {
    expect(parseNumber('1.234,5', de)).toBe(1234.5);
    expect(parseNumber('1,234.5', en)).toBe(1234.5);
    // The same text means different things in two locales.
    expect(parseNumber('1,5', de)).toBe(1.5);
    expect(parseNumber('1,5', en)).toBe(15);
  });

  it('does not accept a second decimal separator', () => {
    expect(parseNumber('1,5,5', de)).toBeNull();
    expect(parseNumber('1.5.5', en)).toBeNull();
  });

  it('normalises full-width digits and signs', () => {
    expect(parseNumber('１２３', en)).toBe(123);
    expect(parseNumber('－５', en)).toBe(-5);
  });

  it('normalises native-script digits', () => {
    const ar = getNumberSymbols('ar-EG', { numberingSystem: 'arab' });
    expect(parseNumber('١٢٣٫٥', ar)).toBe(123.5);
    const fa = getNumberSymbols('fa-IR');
    expect(parseNumber('۱۲', fa)).toBe(12);
  });

  it('reads the Unicode minus sign and its dash lookalikes', () => {
    expect(parseNumber('−5', en)).toBe(-5);
    expect(parseNumber('–5', en)).toBe(-5);
  });

  it('reads a percent as a fraction', () => {
    expect(parseNumber('50%', en)).toBe(0.5);
    expect(parseNumber('12.5 %', en)).toBe(0.125);
    expect(parseNumber('５０％', en)).toBe(0.5);
    expect(parseNumber('50٪', en)).toBe(0.5);
  });

  it('strips currency symbols and the affixes of the format', () => {
    expect(parseNumber('$1,234.50', en)).toBe(1234.5);
    expect(parseNumber('€ 12,5', de)).toBe(12.5);
    const usd = getNumberSymbols('fr-FR', { style: 'currency', currency: 'USD' });
    const formatted = createNumberFormatter('fr-FR', { style: 'currency', currency: 'USD' }).format(
      1234.5,
    );
    expect(parseNumber(formatted, usd)).toBe(1234.5);
  });

  it('accepts a typed space for a space group', () => {
    const fr = getNumberSymbols('fr-FR');
    expect(parseNumber('1 234,5', fr)).toBe(1234.5);
    expect(parseNumber('1 234,5', fr)).toBe(1234.5);
  });

  it('returns null for text that is not a number', () => {
    for (const text of ['', '   ', '-', '+', '.', 'abc', '12abc', '1e3', '--1', '1-', '1.2.3', '%']) {
      expect(parseNumber(text, en), JSON.stringify(text)).toBeNull();
    }
  });

  it('never returns NaN or Infinity', () => {
    expect(parseNumber('9'.repeat(400), en)).toBeNull();
  });
});

describe('clamp', () => {
  it('limits to the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
  });

  it('treats a missing bound as open', () => {
    expect(clamp(-1000, undefined, 10)).toBe(-1000);
    expect(clamp(1000, 0, undefined)).toBe(1000);
    expect(clamp(3)).toBe(3);
  });

  it('lets max win when min is above max', () => {
    expect(clamp(5, 10, 0)).toBe(0);
  });
});

describe('precisionOf', () => {
  it('counts the decimals of a step', () => {
    expect(precisionOf(1)).toBe(0);
    expect(precisionOf(5)).toBe(0);
    expect(precisionOf(0.1)).toBe(1);
    expect(precisionOf(0.25)).toBe(2);
    expect(precisionOf(0.001)).toBe(3);
  });

  it('reads exponent notation', () => {
    expect(precisionOf(1e-7)).toBe(7);
    expect(precisionOf(1.5e-7)).toBe(8);
    expect(precisionOf(1e21)).toBe(0);
  });

  it('is 0 for a value that is not finite', () => {
    expect(precisionOf(Number.NaN)).toBe(0);
    expect(precisionOf(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('snapToStep', () => {
  it('rounds to the nearest step from min', () => {
    expect(snapToStep(7, 0, 5)).toBe(5);
    expect(snapToStep(8, 0, 5)).toBe(10);
    expect(snapToStep(7, 2, 5)).toBe(7);
    expect(snapToStep(8, 2, 5)).toBe(7);
    expect(snapToStep(-7, -10, 5)).toBe(-5);
  });

  it('removes float noise: 0.1 + 0.2 snaps to 0.3', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(snapToStep(0.1 + 0.2, 0, 0.1)).toBe(0.3);
    expect(snapToStep(0.7 + 0.1, 0, 0.1)).toBe(0.8);
  });

  it('rounds a tie as written', () => {
    expect(snapToStep(1.005, 0, 0.01)).toBe(1.01);
  });

  it('keeps the precision of a fractional min', () => {
    expect(snapToStep(0.29, 0.05, 0.1)).toBe(0.25);
  });

  it('treats a missing min as 0 and leaves a bad step alone', () => {
    expect(snapToStep(7, Number.NEGATIVE_INFINITY, 5)).toBe(5);
    expect(snapToStep(7, 0, 0)).toBe(7);
    expect(snapToStep(7, 0, -1)).toBe(7);
    expect(snapToStep(7, 0, Number.NaN)).toBe(7);
    expect(snapToStep(Number.NaN, 0, 1)).toBeNaN();
  });
});
