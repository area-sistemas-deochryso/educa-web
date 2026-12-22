import { describe, expect, it } from 'vitest';

import {
	UNKNOWN_BADGE,
	initialHubBadges,
	initialHubExtras,
	type HubBadges,
	type LinkBadge,
} from '../../admin/monitoreo/models/monitoreo-hub-badges.models';
import { mapMonitoreoAtencion, mapMonitoreoKpis, toneFromLevel } from './monitoreo-hub-widget.logic';

function badge(count: number, level: LinkBadge['level']): LinkBadge {
	return { count, level, label: '' };
}

function badges(partial: Partial<HubBadges>): HubBadges {
	return { ...initialHubBadges(), ...partial };
}

describe('toneFromLevel', () => {
	it('maps levels and hides unknown', () => {
		expect(toneFromLevel('critical')).toBe('danger');
		expect(toneFromLevel('warn')).toBe('warn');
		expect(toneFromLevel('ok')).toBe('success');
		expect(toneFromLevel('unknown')).toBeNull();
	});
});

describe('mapMonitoreoKpis', () => {
	it('omits KPIs without data', () => {
		expect(mapMonitoreoKpis(initialHubBadges())).toEqual([]);
	});

	it('builds the three KPIs with their tone', () => {
		const kpis = mapMonitoreoKpis(
			badges({ errores: badge(4, 'critical'), bandeja: badge(7, 'warn'), rateLimit: badge(0, 'ok') }),
		);
		expect(kpis.map((k) => [k.id, k.valor, k.tone])).toEqual([
			['errores', '4', 'danger'],
			['correos', '7', 'warn'],
			['rate-limit', '0', 'success'],
		]);
	});
});

describe('mapMonitoreoAtencion', () => {
	it('is empty when everything is in order', () => {
		const b = badges({ errores: badge(0, 'ok'), bandeja: badge(0, 'ok'), rateLimit: badge(0, 'ok') });
		expect(mapMonitoreoAtencion(b, initialHubExtras())).toEqual([]);
	});

	it('lists new errors, failing mail and rate limit rejections', () => {
		const b = badges({ errores: badge(1, 'warn'), bandeja: badge(3, 'ok'), rateLimit: badge(12, 'critical') });
		const extras = {
			...initialHubExtras(),
			rateLimitRechazados: 12,
			outbox: { total: 10, enviados: 5, pendientes: 2, fallidos: 3 },
		};
		const filas = mapMonitoreoAtencion(b, extras);
		expect(filas.map((f) => f.id)).toEqual(['errores-nuevos', 'correos-falla', 'rate-limit']);
		expect(filas[0].texto).toBe('1 grupo de errores nuevo sin revisar');
		expect(filas[1].texto).toContain('hay envíos fallidos');
	});

	it('ignores unknown badges', () => {
		const b = badges({ errores: UNKNOWN_BADGE });
		expect(mapMonitoreoAtencion(b, initialHubExtras())).toEqual([]);
	});
});
