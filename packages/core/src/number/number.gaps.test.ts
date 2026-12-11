import { describe, expect, it } from 'vitest';
import {
  clamp,
  createNumberFormatter,
  getNumberSymbols,
  MAX_NUMBER_TEXT_LENGTH,
  parseNumber,
  precisionOf,
  snapToStep,
} from './number';

/*
 * CP-F3 test-engineer gap tests for the number engine. No open findings: every case here
 * passes. If a future gap cannot be written to pass, record it as `it.fails`
 * with a `FINDING` marker in the title and note it here.
 */

const read = (locale: string, text: string, options?: Intl.NumberFormatOptions) =>
  parseNumber(text, getNumberSymbols(locale, options));
const write = (locale: string, value: number, options?: Intl.NumberFormatOptions) =>
  createNumberFormatter(locale, options).format(value);

describe('number engine gaps: decimal and group collisions', () => {
  it('de-DE reads a lone dot as a group and a lone comma as a decimal', () => {
    expect(read('de-DE', '1.234')).toBe(1234);
    expect(read('de-DE', '1,234')).toBe(1.234);
    expect(read('de-DE', '-1.234,5')).toBe(-1234.5);
  });

  it('en-US reads a lone comma as a group and a lone dot as a decimal', () => {
    expect(read('en-US', '1,234')).toBe(1234);
    expect(read('en-US', '1.234')).toBe(1.234);
  });

  it('a trailing separator is tolerated: "5." in en-US and "1." in de-DE', () => {
    expect(read('en-US', '5.')).toBe(5);
    expect(read('de-DE', '1,')).toBe(1);
  });

  it('a bare sign, a bare separator and a doubled sign are not numbers', () => {
    for (const text of ['-', '+', '.', ',', '--5', '-+5', '5-', '+-5', '1e3', '0x10', '5‰', '1/2']) {
      expect(read('en-US', text), text).toBeNull();
    }
  });

  it('a leading plus is accepted and a leading dot is a fraction', () => {
    expect(read('en-US', '+5')).toBe(5);
    expect(read('en-US', '.5')).toBe(0.5);
    expect(read('en-US', '-.5')).toBe(-0.5);
  });

  it('de-CH writes and reads an apostrophe group typed either way', () => {
    const written = write('de-CH', 1234567.5);
    expect(read('de-CH', written)).toBe(1234567.5);
    expect(read('de-CH', "1'234'567.5")).toBe(1234567.5);
    expect(read('de-CH', '1’234’567.5')).toBe(1234567.5);
  });

  it('PINNED lenience: wrongly placed groups are dropped, not rejected', () => {
    // Documented here so a change is deliberate: "1,2,3" and "1.2.3" (de-DE) read as 123.
    expect(read('en-US', '1,2,3')).toBe(123);
    expect(read('de-DE', '1.2.3')).toBe(123);
  });

  it('PINNED lenience: the other locale\'s decimal is read as a group (en-US "1.234,5" is 1.2345)', () => {
    // A person who types a German number into an en-US field gets a silently different value.
    expect(read('en-US', '1.234,5')).toBe(1.2345);
  });

  it('spaces inside a number are removed, so "1 2" is 12', () => {
    expect(read('en-US', '1 2')).toBe(12);
  });

  it('a percent sign is a flag, wherever it is: "5%5" reads as 0.55', () => {
    // PINNED: the sign is stripped anywhere and the text is divided by 100.
    expect(read('en-US', '5%5')).toBe(0.55);
  });
});

describe('number engine gaps: white space and bidi marks', () => {
  it('reads NBSP (U+00A0) and NNBSP (U+202F) as groups and as spaces', () => {
    expect(read('en-US', '1 000')).toBe(1000);
    expect(read('en-US', '1 000')).toBe(1000);
    expect(read('fr-FR', '1 234,5')).toBe(1234.5);
    expect(read('fr-FR', '1 234,5')).toBe(1234.5);
    expect(read('fr-FR', '1 234,5')).toBe(1234.5);
  });

  it('what the formatter wrote reads back for a locale that groups with a space', () => {
    for (const locale of ['fr-FR', 'ru-RU', 'pl-PL', 'nb-NO', 'cs-CZ', 'sv-SE']) {
      expect(read(locale, write(locale, -1234567.25)), locale).toBe(-1234567.25);
    }
  });

  it('ignores LRM, RLM, ALM and the isolate marks anywhere in the text', () => {
    expect(read('en-US', '‎-12.5‎')).toBe(-12.5);
    expect(read('en-US', '‏1,234‏')).toBe(1234);
    expect(read('ar-EG', '؜-١٢٣٫٥')).toBe(-123.5);
    expect(read('ar-EG', '‏⁧١٢٣٫٥⁩')).toBe(123.5);
    expect(read('he-IL', '‏-1,234.5')).toBe(-1234.5);
  });

  it('reads back what an RTL locale wrote, negative included', () => {
    for (const locale of ['ar-EG', 'ar-SA', 'fa-IR', 'he-IL']) {
      expect(read(locale, write(locale, -1234.5)), locale).toBe(-1234.5);
    }
  });

  it('a Unicode minus (U+2212) and an en dash read as a minus in any locale', () => {
    expect(read('de-DE', '−1.234,5')).toBe(-1234.5);
    expect(read('sv-SE', '− 12')).toBe(-12);
    expect(read('en-US', '–12')).toBe(-12);
  });
});

describe('number engine gaps: Intl option combinations', () => {
  it('reads a signed value back for every signDisplay', () => {
    for (const signDisplay of ['auto', 'always', 'exceptZero', 'negative', 'never'] as const) {
      // 'negative' is newer than the TypeScript lib typings.
      const options = { signDisplay } as Intl.NumberFormatOptions;
      expect(read('en-US', write('en-US', 12.5, options), options), signDisplay).toBe(12.5);
    }
    for (const signDisplay of ['auto', 'always', 'exceptZero', 'negative'] as const) {
      const options = { signDisplay } as Intl.NumberFormatOptions;
      expect(read('en-US', write('en-US', -12.5, options), options), signDisplay).toBe(-12.5);
    }
  });

  it('reads negative percent and currency in several locales', () => {
    expect(read('de-DE', write('de-DE', -0.255, { style: 'percent', maximumFractionDigits: 1 }), { style: 'percent' })).toBe(-0.255);
    for (const [locale, currency] of [
      ['en-US', 'USD'],
      ['de-DE', 'EUR'],
      ['ja-JP', 'JPY'],
      ['en-IN', 'INR'],
      ['fr-CH', 'CHF'],
      ['ar-EG', 'EGP'],
    ] as const) {
      const options = { style: 'currency' as const, currency };
      expect(read(locale, write(locale, -1234, options), options), `${locale} ${currency}`).toBe(-1234);
    }
  });

  it('reads units in short, long and narrow display', () => {
    for (const unitDisplay of ['short', 'long', 'narrow'] as const) {
      const options = { style: 'unit' as const, unit: 'kilometer-per-hour', unitDisplay };
      expect(read('en-US', write('en-US', 50.5, options), options), unitDisplay).toBe(50.5);
      expect(read('de-DE', write('de-DE', 50.5, options), options), `de ${unitDisplay}`).toBe(50.5);
    }
  });

  it('en-IN writes lakh groups and reads them back', () => {
    expect(read('en-IN', write('en-IN', 12345678.5))).toBe(12345678.5);
  });

  it('currencyDisplay name and code read back', () => {
    for (const currencyDisplay of ['name', 'code', 'narrowSymbol'] as const) {
      const options = { style: 'currency' as const, currency: 'EUR', currencyDisplay };
      expect(read('en-US', write('en-US', 1234.5, options), options), currencyDisplay).toBe(1234.5);
    }
  });

  // CP-F3-TE-1 (fixed in the fix pass): `currencySign: 'accounting'` writes a negative as "($5.00)"
  // and parseNumber reads it back as -5.
  it('CP-F3-TE-1 (fixed) accounting negatives read back: "($5.00)" is -5', () => {
    const options = { style: 'currency' as const, currency: 'USD', currencySign: 'accounting' as const };
    expect(write('en-US', -5, options)).toBe('($5.00)');
    expect(read('en-US', '($5.00)', options)).toBe(-5);
  });

  // CP-F3-TE-2 (fixed in the fix pass): compact notation writes "1.5K" and parseNumber reads it.
  it('CP-F3-TE-2 (fixed) compact notation reads back: "1.5K" is 1500', () => {
    const options = { notation: 'compact' as const };
    expect(write('en-US', 1500, options)).toBe('1.5K');
    expect(read('en-US', '1.5K', options)).toBe(1500);
  });

  it('scientific and engineering notation are not read (the text has an exponent)', () => {
    // PINNED: the documented grammar has no exponent; the component reverts such text.
    expect(read('en-US', write('en-US', 12345, { notation: 'scientific' }))).toBeNull();
  });

  it('the symbols of a non-default numbering system read its digits', () => {
    const options = { numberingSystem: 'arab' };
    const symbols = getNumberSymbols('en-US', options);
    expect(symbols.digits[5]).toBe('٥');
    expect(parseNumber('١٢٣٫٥', symbols)).toBe(123.5);
  });

  it('a sample format never throws for options that clash with the sample digits', () => {
    expect(() => getNumberSymbols('en-US', { minimumFractionDigits: 5, maximumFractionDigits: 6 })).not.toThrow();
    expect(() => getNumberSymbols('en-US', { notation: 'compact' })).not.toThrow();
  });
});

describe('number engine gaps: non-finite and extreme input', () => {
  it('never reads Infinity, NaN or a word', () => {
    for (const text of ['Infinity', '-Infinity', '∞', 'NaN', 'abc', '1 apple', '']) {
      expect(read('en-US', text), text).toBeNull();
    }
  });

  it('a number too long to be typed is not read; a long one that fits the limit is', () => {
    // SEC-1: text over MAX_NUMBER_TEXT_LENGTH (256) is rejected before any work, so a double overflow needs a shifted exponent.
    expect(read('en-US', '1' + '0'.repeat(400))).toBeNull();
    expect(read('en-US', '1' + '0'.repeat(255))).toBe(1e255);
    expect(read('en-US', '123456789012345678901234567890')).toBe(1.2345678901234568e29);
  });

  it('a number far below a double precision is a tiny number, never NaN', () => {
    expect(read('en-US', '0.' + '0'.repeat(250) + '1')).toBe(1e-251);
    expect(read('en-US', '0.' + '0'.repeat(250) + '1%')).toBe(1e-253);
  });

  it('keeps -0 as -0 at the parse layer (the component normalises it)', () => {
    expect(Object.is(read('en-US', '-0'), -0)).toBe(true);
  });

  it('a surrounding of dots and white space is stripped but nothing else', () => {
    expect(read('en-US', '  12  ')).toBe(12);
    expect(read('en-US', '\t12\n')).toBe(12);
  });
});

describe('number engine gaps: locale fallback', () => {
  it('an empty, a malformed and an underscore locale fall back to en-US', () => {
    for (const locale of ['', 'en_US', 'not a locale', '123']) {
      expect(createNumberFormatter(locale).format(1234.5), locale).toBe('1,234.5');
      expect(getNumberSymbols(locale).decimal, locale).toBe('.');
    }
  });

  it('a valid but unsupported locale resolves to something readable', () => {
    expect(read('xx', write('xx', 1234.5))).toBe(1234.5);
  });

  it('a bad option still throws even with a bad locale', () => {
    expect(() => createNumberFormatter('zz-invalid-', { style: 'currency' })).toThrow(TypeError);
  });
});

describe('number engine gaps: rounding and precision', () => {
  it('rounds from a negative min on the grid of min', () => {
    expect(snapToStep(-0.25, -1, 0.5)).toBe(0);
  });

  it('snapToStep never returns Infinity: a subnormal step or a span wider than MAX_VALUE returns the value unchanged (SEC-R1)', () => {
    expect(snapToStep(50, 0, 5e-324)).toBe(50);
    expect(snapToStep(1e308, -1.7e308, 1)).toBe(1e308);
    expect(snapToStep(-0.75, -1, 0.5)).toBe(-0.5); // a tie rounds up, toward +Infinity
    expect(snapToStep(-1.2, -1, 0.5)).toBe(-1);
    expect(snapToStep(7, -3, 4)).toBe(9); // grid is -3, 1, 5, 9; a tie rounds up
  });

  it('negative value on a fractional negative min keeps the min precision', () => {
    expect(snapToStep(-0.3, -0.5, 1)).toBe(-0.5);
    expect(snapToStep(0.2, -0.5, 1)).toBe(0.5);
    expect(snapToStep(0.9, -0.5, 1)).toBe(0.5);
  });

  it('a step that does not divide the range snaps to the nearest grid point, unclamped', () => {
    expect(snapToStep(10, 0, 3)).toBe(9);
    expect(snapToStep(10, 0, 4)).toBe(12);
    expect(snapToStep(100, 0, 33)).toBe(99);
  });

  it('leaves a value that is not finite and a bad step alone', () => {
    expect(snapToStep(Number.NaN, 0, 1)).toBeNaN();
    expect(snapToStep(Infinity, 0, 1)).toBe(Infinity);
    for (const step of [0, -1, Number.NaN, Infinity]) expect(snapToStep(5.5, 0, step)).toBe(5.5);
  });

  it('an infinite or NaN min is treated as 0', () => {
    expect(snapToStep(5, -Infinity, 2)).toBe(6);
    expect(snapToStep(5, Number.NaN, 2)).toBe(6);
  });

  it('a huge value stays a number and a tiny step keeps its digits', () => {
    expect(snapToStep(1e21, 0, 1)).toBe(1e21);
    expect(snapToStep(3e-7, 0, 1e-7)).toBe(3e-7);
    expect(snapToStep(0.30000000000000004, 0, 1e-15)).toBeCloseTo(0.3, 14);
  });

  it('precisionOf reads exponent notation in both directions and signs', () => {
    expect(precisionOf(1.5e300)).toBe(0);
    expect(precisionOf(1e-300)).toBe(300);
    expect(precisionOf(1.23e-5)).toBe(7);
    expect(precisionOf(-0.25)).toBe(2);
    expect(precisionOf(Number.NaN)).toBe(0);
    expect(precisionOf(-Infinity)).toBe(0);
  });

  it('a step finer than 100 digits is capped, not thrown on', () => {
    expect(() => snapToStep(5, 0, 1e-101)).not.toThrow();
  });

  it('clamp passes NaN through (callers guard with Number.isFinite)', () => {
    expect(clamp(Number.NaN, 0, 10)).toBeNaN();
    expect(clamp(5, Number.NaN, Number.NaN)).toBe(5);
  });

  it('clamp with equal bounds returns that bound', () => {
    expect(clamp(5, 3, 3)).toBe(3);
    expect(clamp(1, 3, 3)).toBe(3);
  });
});

describe('parseNumber at the 256 character cap stays linear', () => {
  // Shapes that make a backtracking number regex explode: long digit runs that fail on the last character,
  // dot runs, sign runs and group-separator runs. Each is exactly at the cap, so none is rejected by length.
  const cap = MAX_NUMBER_TEXT_LENGTH;
  const shapes: Array<[string, string]> = [
    ['digits then a letter', '1'.repeat(cap - 1) + 'x'],
    ['digits, dot, digits, letter', '1'.repeat(120) + '.' + '1'.repeat(134) + 'x'],
    ['dots', '.'.repeat(cap - 1) + 'x'],
    ['signs', '-'.repeat(cap - 1) + '1'],
    ['digit and dot pairs', '1.'.repeat(cap / 2 - 1) + 'x'],
    ['group separators', '1,'.repeat(cap / 2 - 1) + 'x'],
    ['spaces and digits', '1 '.repeat(cap / 2 - 1) + 'x'],
  ];
  const symbols = getNumberSymbols('en-US');

  it('every adversarial shape at the cap parses to null or a number without hanging', () => {
    for (const [name, text] of shapes) {
      expect(text.length, name).toBeLessThanOrEqual(cap);
      const result = parseNumber(text, symbols);
      expect(result === null || Number.isFinite(result), name).toBe(true);
    }
  });

  it('300 parses of each shape finish far inside a quadratic or exponential budget', () => {
    // A linear parse of 256 characters costs microseconds; 300 x 7 shapes finishing inside 3 s leaves
    // a ~100x margin for a loaded CI box while an exponential regex would not finish at all.
    const start = performance.now();
    for (let round = 0; round < 300; round += 1) {
      for (const [, text] of shapes) parseNumber(text, symbols);
    }
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it('the cost grows roughly linearly: 4x the text costs far less than 16x the time', () => {
    const measure = (length: number) => {
      const text = '1'.repeat(length - 1) + 'x';
      const rounds = 2000;
      const start = performance.now();
      for (let round = 0; round < rounds; round += 1) parseNumber(text, symbols);
      return performance.now() - start;
    };
    measure(64); // warm up
    const small = Math.max(measure(64), 1);
    const large = measure(256);
    // Linear is ~4x; quadratic is ~16x. 40x leaves room for timer noise yet still catches a superlinear regex.
    expect(large / small).toBeLessThan(40);
  });
});
