import { describe, expect, it } from 'vitest';

import { normalizeSaturationPattern } from './runtime-health.models';

describe('normalizeSaturationPattern', () => {
	it.each([
		[0, 'OK'],
		[1, 'STARVATION'],
		[2, 'EXTERNAL_BOTTLENECK'],
		[3, 'OVERLOAD'],
		[4, 'UNKNOWN'],
	])('maps the numeric value %i to %s', (value, expected) => {
		expect(normalizeSaturationPattern(value)).toBe(expected);
	});

	it('keeps a valid textual pattern as is', () => {
		expect(normalizeSaturationPattern('OVERLOAD')).toBe('OVERLOAD');
	});

	it.each([[99], ['nope'], [null], [undefined]])('falls back to UNKNOWN for %s', (value) => {
		expect(normalizeSaturationPattern(value)).toBe('UNKNOWN');
	});
});
