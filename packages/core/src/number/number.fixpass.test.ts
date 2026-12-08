import { describe, expect, it, vi } from 'vitest';
import {
  createNumberFormatter,
  getNumberSymbols,
  gridPrecision,
  MAX_NUMBER_TEXT_LENGTH,
  parseNumber,
  roundToPrecision,
  snapToStep,
} from './number';

/*
 * CP-F3 fix pass for the number engine: SEC-1 (bounded, linear parsing), TE-1
 * (accounting negatives), TE-2 (compact notation), CR-7 (percent style reads a
 * bare number as a percent), SEC-5 (invalid format options) and the shared
 * rounding helpers.
 */

const read = (locale: string, text: string, options?: Intl.NumberFormatOptions) =>
  parseNumber(text, getNumberSymbols(locale, options));
const write = (locale: string, value: number, options?: Intl.NumberFormatOptions) =>
  createNumberFormatter(locale, options).format(value);

function timed(run: () => void): number {
  const start = performance.now();
  run();
  return performance.now() - start;
}

describe('SEC-1: parseNumber is bounded and linear', () => {
  const symbols = getNumberSymbols('en-US');

  it('the length limit is 256 characters', () => {
    expect(MAX_NUMBER_TEXT_LENGTH).toBe(256);
  });

  it("'1'.repeat(1e5) + 'x' is rejected well under 50 ms", () => {
    const text = '1'.repeat(1e5) + 'x';
    let result: number | null = 0;
    const ms = timed(() => {
      result = parseNumber(text, symbols);
    });
    expect(result).toBeNull();
    expect(ms).toBeLessThan(50);
  });

  it("'1'.repeat(1e6) + 'x' is rejected well under 50 ms", () => {
    const text = '1'.repeat(1e6) + 'x';
    let result: number | null = 0;
    const ms = timed(() => {
      result = parseNumber(text, symbols);
    });
    expect(result).toBeNull();
    expect(ms).toBeLessThan(50);
  });

  it('a long run of dots, spaces, signs and group characters is rejected quickly too', () => {
    for (const unit of ['.', ' ', '-', ',', '1,', '(', '%']) {
      const text = unit.repeat(1e6 / unit.length) + 'x';
      expect(timed(() => parseNumber(text, symbols)), unit).toBeLessThan(50);
    }
  });

  it('a 256 character number is read and a 257 character one is not', () => {
    const atLimit = '0'.repeat(MAX_NUMBER_TEXT_LENGTH - 1) + '1';
    expect(atLimit).toHaveLength(256);
    expect(parseNumber(atLimit, symbols)).toBe(1);
    expect(parseNumber('0' + atLimit, symbols)).toBeNull();
  });

  it('the limit counts the typed text, before any normalisation', () => {
    const wide = '１'.repeat(MAX_NUMBER_TEXT_LENGTH); // full-width digits, 256 characters
    expect(parseNumber(wide, symbols)).toBeGreaterThan(1e255);
    expect(parseNumber('１'.repeat(MAX_NUMBER_TEXT_LENGTH + 1), symbols)).toBeNull();
    expect(parseNumber('０'.repeat(MAX_NUMBER_TEXT_LENGTH - 1) + '７', symbols)).toBe(7);
  });

  it('accepts exactly the strings the old grammar accepted', () => {
    for (const text of ['5', '5.', '.5', '-5', '+5', '-.5', '0.5', '12.50', '007']) {
      expect(parseNumber(text, symbols), text).not.toBeNull();
    }
    for (const text of ['', '.', '-', '+', '5.5.5', '--5', '5-', '1e3', '.-5']) {
      expect(parseNumber(text, symbols), text).toBeNull();
    }
  });
});

describe('TE-1: accounting negatives read back', () => {
  it('"($5.00)" is -5 with currencySign accounting', () => {
    const options = { style: 'currency' as const, currency: 'USD', currencySign: 'accounting' as const };
    expect(write('en-US', -5, options)).toBe('($5.00)');
    expect(read('en-US', '($5.00)', options)).toBe(-5);
    expect(read('en-US', '$5.00', options)).toBe(5);
  });

  it('reads back what the formatter wrote in several locales', () => {
    for (const [locale, currency] of [
      ['en-US', 'USD'],
      ['en-GB', 'GBP'],
      ['ja-JP', 'JPY'],
      ['de-DE', 'EUR'],
      ['fr-FR', 'EUR'],
    ] as const) {
      const options = { style: 'currency' as const, currency, currencySign: 'accounting' as const };
      expect(read(locale, write(locale, -1234, options), options), `${locale} negative`).toBe(-1234);
      expect(read(locale, write(locale, 1234, options), options), `${locale} positive`).toBe(1234);
    }
  });

  it('parentheses are not a negative sign without the accounting option', () => {
    expect(read('en-US', '(5)')).toBeNull();
  });

  it('an empty or doubly signed parenthesis is not a number', () => {
    const options = { style: 'currency' as const, currency: 'USD', currencySign: 'accounting' as const };
    expect(read('en-US', '()', options)).toBeNull();
    expect(read('en-US', '(-5)', options)).toBeNull();
    expect(read('en-US', '(5', options)).toBeNull();
  });
});

describe('TE-2: compact notation reads back', () => {
  it('"1.5K" is 1500', () => {
    const options = { notation: 'compact' as const };
    expect(write('en-US', 1500, options)).toBe('1.5K');
    expect(read('en-US', '1.5K', options)).toBe(1500);
  });

  it('is exact: 1.1K is 1100 and 2.3M is 2300000', () => {
    const options = { notation: 'compact' as const };
    expect(read('en-US', '1.1K', options)).toBe(1100);
    expect(read('en-US', '2.3M', options)).toBe(2300000);
    expect(read('en-US', '-1.5K', options)).toBe(-1500);
    expect(read('en-US', '1.2B', options)).toBe(1.2e9);
    expect(read('en-US', '3T', options)).toBe(3e12);
  });

  it('plain text still reads without a suffix', () => {
    expect(read('en-US', '1500', { notation: 'compact' })).toBe(1500);
  });

  it('long display reads back', () => {
    const options = { notation: 'compact' as const, compactDisplay: 'long' as const };
    expect(write('en-US', 1500, options)).toBe('1.5 thousand');
    expect(read('en-US', '1.5 thousand', options)).toBe(1500);
    expect(read('en-US', '2 million', options)).toBe(2e6);
  });

  it('reads back what the formatter wrote in several locales', () => {
    const values = [1500, 25000, 3200000, 1.5e9, 4e12];
    for (const locale of ['en-US', 'de-DE', 'fr-FR', 'es-ES', 'ja-JP', 'zh-CN', 'ko-KR', 'ru-RU', 'pt-BR', 'it-IT', 'hi-IN']) {
      for (const compactDisplay of ['short', 'long'] as const) {
        const options = { notation: 'compact' as const, compactDisplay };
        for (const value of values) {
          const text = write(locale, value, options);
          expect(read(locale, text, options), `${locale} ${compactDisplay} "${text}"`).toBe(value);
        }
      }
    }
  });

  it('works with a currency', () => {
    const options = { notation: 'compact' as const, style: 'currency' as const, currency: 'USD' };
    expect(write('en-US', 1500, options)).toBe('$1.5K');
    expect(read('en-US', '$1.5K', options)).toBe(1500);
  });

  it('a suffix that is not the locale\'s is not read', () => {
    expect(read('en-US', '1.5Z', { notation: 'compact' })).toBeNull();
  });

  it('suffixes are derived from Intl at symbol time, not typed in', () => {
    expect(getNumberSymbols('en-US', { notation: 'compact' }).suffixes?.length ?? 0).toBeGreaterThan(0);
    expect(getNumberSymbols('en-US').suffixes ?? []).toEqual([]);
  });
});

describe('CR-7: percent style reads a bare number as a percent', () => {
  const options = { style: 'percent' as const };

  it('50 and 50% are both 0.5, in several locales', () => {
    for (const locale of ['en-US', 'de-DE', 'fr-FR', 'ar-EG', 'tr-TR', 'ja-JP']) {
      const symbols = getNumberSymbols(locale, options);
      expect(parseNumber('50', symbols), locale).toBe(0.5);
      expect(parseNumber(write(locale, 0.5, options), symbols), `${locale} round trip`).toBe(0.5);
    }
    expect(read('en-US', '50%', options)).toBe(0.5);
  });

  it('decimals and negatives round trip', () => {
    expect(read('en-US', '12.5', options)).toBe(0.125);
    expect(read('de-DE', '-12,5', options)).toBe(-0.125);
    expect(read('en-US', '7', options)).toBe(0.07);
    expect(read('en-US', write('en-US', 0.255, { ...options, maximumFractionDigits: 1 }), options)).toBe(0.255);
  });

  it('without the percent style a bare number is itself and a percent sign still divides', () => {
    expect(read('en-US', '50')).toBe(50);
    expect(read('en-US', '50%')).toBe(0.5);
  });
});

describe('SEC-5: invalid format options never throw a RangeError', () => {
  it('a currency code that is not a code falls back and reports it', () => {
    const onFallback = vi.fn();
    const formatter = createNumberFormatter('en-US', { style: 'currency', currency: 'zz' }, onFallback);
    expect(formatter.format(1234.5)).toBe('1,234.5');
    expect(onFallback).toHaveBeenCalledTimes(1);
  });

  it('without a callback it still falls back', () => {
    expect(() => createNumberFormatter('de-DE', { style: 'currency', currency: 'zz' })).not.toThrow();
    expect(() => createNumberFormatter('en-US', { maximumFractionDigits: 500 })).not.toThrow();
    expect(() => getNumberSymbols('en-US', { style: 'currency', currency: 'zz' })).not.toThrow();
  });

  it('keeps the locale when only the options are bad', () => {
    expect(createNumberFormatter('de-DE', { style: 'currency', currency: 'zz' }).format(1234.5)).toBe('1.234,5');
  });

  it('a good call does not report a fallback', () => {
    const onFallback = vi.fn();
    createNumberFormatter('en-US', { style: 'currency', currency: 'USD' }, onFallback);
    createNumberFormatter('not a locale', undefined, onFallback);
    expect(onFallback).not.toHaveBeenCalled();
  });

  it('a missing currency is still a TypeError, as documented', () => {
    expect(() => createNumberFormatter('en-US', { style: 'currency' })).toThrow(TypeError);
  });
});

describe('shared rounding helpers', () => {
  it('roundToPrecision rounds to a number of digits and caps at 100', () => {
    expect(roundToPrecision(0.1 + 0.2, 1)).toBe(0.3);
    expect(roundToPrecision(1.23456, 2)).toBe(1.23);
    expect(roundToPrecision(5, 0)).toBe(5);
    expect(() => roundToPrecision(5, 500)).not.toThrow();
  });

  it('roundToPrecision rounds a tie as written, where toFixed goes by the binary expansion', () => {
    expect(roundToPrecision(1.005, 2)).toBe(1.01);
    expect(roundToPrecision(2.675, 2)).toBe(2.68);
    expect(roundToPrecision(8.345, 2)).toBe(8.35);
    expect(roundToPrecision(2.5, 0)).toBe(3);
    expect(roundToPrecision(-1.004, 2)).toBe(-1);
  });

  it('roundToPrecision keeps every digit of a long number and handles exponent text', () => {
    expect(roundToPrecision(1234567890123.45, 2)).toBe(1234567890123.45);
    expect(roundToPrecision(1e21, 2)).toBe(1e21);
    expect(roundToPrecision(1.4e-7, 7)).toBe(1e-7);
    expect(roundToPrecision(3e-8, 7)).toBe(0);
    expect(Object.is(roundToPrecision(-0.0001, 2), -0)).toBe(false);
    expect(roundToPrecision(Number.NaN, 2)).toBeNaN();
  });

  it('gridPrecision is the larger precision of the step and the minimum', () => {
    expect(gridPrecision(0.1)).toBe(1);
    expect(gridPrecision(1, 0.25)).toBe(2);
    expect(gridPrecision(0.001, 0.5)).toBe(3);
    expect(gridPrecision(1, undefined)).toBe(0);
  });

  it('snapToStep ties agree with a two-digit grid: 1.005 is 1.01', () => {
    expect(snapToStep(1.005, 0, 0.01)).toBe(1.01);
  });
});
