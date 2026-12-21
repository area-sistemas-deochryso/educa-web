import { describe, expect, it } from 'vitest';

import { formatDateLimaIso } from './date.utils';

describe('formatDateLimaIso', () => {
	it('usa el día de Lima aunque en UTC ya sea el siguiente', () => {
		expect(formatDateLimaIso(new Date('2026-12-22T02:00:00Z'))).toBe('2026-12-21');
	});

	it('cambia de día a las 00:00 de Lima (05:00 UTC)', () => {
		expect(formatDateLimaIso(new Date('2026-12-22T04:59:00Z'))).toBe('2026-12-21');
		expect(formatDateLimaIso(new Date('2026-12-22T05:00:00Z'))).toBe('2026-12-22');
	});
});
