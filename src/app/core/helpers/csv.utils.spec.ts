import { describe, expect, it } from 'vitest';
import { escapeCsvCell, neutralizeCsvFormula } from './csv.utils';

describe('csv.utils', () => {
	it.each(['=1+1', '+1', '-1+2', '@SUM(A1)', '\tx', '\rx'])('prefixes formula-like text %j', (v) => {
		expect(neutralizeCsvFormula(v)).toBe(`'${v}`);
	});

	it('leaves plain text and numbers untouched', () => {
		expect(neutralizeCsvFormula('Juan')).toBe('Juan');
		expect(neutralizeCsvFormula(-5)).toBe('-5');
		expect(neutralizeCsvFormula(null)).toBe('');
	});

	it('quotes and neutralizes in one pass', () => {
		expect(escapeCsvCell('=HYPERLINK("x")', { alwaysQuote: true })).toBe(`"'=HYPERLINK(""x"")"`);
	});

	it('quotes only when needed with a custom separator', () => {
		expect(escapeCsvCell('a;b', { separator: ';' })).toBe('"a;b"');
		expect(escapeCsvCell('ab', { separator: ';' })).toBe('ab');
	});
});
