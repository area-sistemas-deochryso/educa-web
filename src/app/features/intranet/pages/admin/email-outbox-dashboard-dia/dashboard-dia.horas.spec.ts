import { describe, expect, it } from 'vitest';

import { buildHourActivity, hourChip } from './dashboard-dia.horas';

describe('buildHourActivity', () => {
	const data = [{ hora: 6, enviados: 1, fallidos: 0, queLlegaronAlSmtp: 1 }];

	it('rellena las horas sin envíos hasta la hora pedida', () => {
		const hours = buildHourActivity(data, 8);

		expect(hours).toHaveLength(9);
		expect(hours[6]).toMatchObject({ short: '06 h', total: 1 });
		expect(hours[7].total).toBe(0);
	});

	it('no oculta actividad posterior a la hora pedida', () => {
		expect(buildHourActivity(data, 2)).toHaveLength(7);
	});

	it('una hora con fallidos es urgente', () => {
		const [hour] = buildHourActivity([{ hora: 0, enviados: 0, fallidos: 2, queLlegaronAlSmtp: 0 }], 0);

		expect(hourChip(hour)).toEqual({ label: '2 fallidos', tone: 'critical' });
	});
});
