import { describe, expect, it } from 'vitest';

import {
	UNKNOWN_BADGE,
	initialHubBadges,
	initialHubExtras,
	type HubBadges,
	type LinkBadge,
} from '../../admin/monitoreo/models/monitoreo-hub-badges.models';
import {
	mapMonitoreoAtencion,
	mapMonitoreoCorreosChart,
	mapMonitoreoKpis,
	mapMonitoreoPendientesBars,
	toneFromLevel,
} from './monitoreo-hub-widget.logic';

describe('mapMonitoreoCorreosChart', () => {
	it('is empty without outbox data or sends', () => {
		expect(mapMonitoreoCorreosChart(initialHubExtras()).segments).toEqual([]);
		const empty = { ...initialHubExtras(), outbox: { total: 0, enviados: 0, pendientes: 0, fallidos: 0 } };
		expect(mapMonitoreoCorreosChart(empty).segments).toEqual([]);
	});

	it('builds sent/pending/failed segments with total and window', () => {
		const extras = {
			...initialHubExtras(),
			outbox: { total: 10, enviados: 7, pendientes: 2, fallidos: 1, timeWindowLabel: 'Hoy' },
		};
		const chart = mapMonitoreoCorreosChart(extras);
		expect(chart.segments.map((s) => [s.label, s.value, s.tone])).toEqual([
			['Enviados', 7, 'success'],
			['Pendientes', 2, 'warn'],
			['Fallidos', 1, 'danger'],
		]);
		expect(chart.total).toBe(10);
		expect(chart.window).toBe('Hoy');
	});
});

describe('mapMonitoreoPendientesBars', () => {
	it('is empty when nothing loaded or everything is zero', () => {
		expect(mapMonitoreoPendientesBars(initialHubExtras())).toEqual([]);
		expect(mapMonitoreoPendientesBars({ ...initialHubExtras(), errorsNuevos: 0, reportesNuevos: 0 })).toEqual([]);
	});

	it('keeps only the loaded topics', () => {
		const bars = mapMonitoreoPendientesBars({ ...initialHubExtras(), errorsNuevos: 3, rateLimitRechazados: 0 });
		expect(bars.map((b) => [b.label, b.value])).toEqual([
			['Errores nuevos', 3],
			['Rechazos rate limit (1 h)', 0],
		]);
	});
});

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
