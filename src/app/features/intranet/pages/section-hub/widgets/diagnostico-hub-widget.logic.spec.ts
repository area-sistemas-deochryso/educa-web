import { describe, expect, it } from 'vitest';

import { countSlowQueries, latencyGauge, mapAtencion, mapKpis, normalizePattern, slowQueryBars, threadPoolGauge } from './diagnostico-hub-widget.logic';

const ok = { pattern: 'OK' as const };

describe('diagnostico-hub-widget.logic', () => {
	it('omits KPIs of unavailable sources', () => {
		expect(mapKpis(null, null, null)).toEqual([]);
		expect(mapKpis(ok, null, null).map((k) => k.id)).toEqual(['estado']);
	});

	it('maps tones: healthy is success, overload is danger', () => {
		expect(mapKpis(ok, [], [])[0].tone).toBe('success');
		expect(mapKpis({ pattern: 'OVERLOAD' }, null, null)[0].tone).toBe('danger');
		expect(mapKpis({ pattern: 'STARVATION' }, null, null)[0].tone).toBe('warn');
	});

	it('flags long blocking as danger', () => {
		expect(mapKpis(null, [{ waitTimeMs: 40_000 }], null)[0].tone).toBe('danger');
		expect(mapKpis(null, [{ waitTimeMs: 100 }], null)[0].tone).toBe('warn');
	});

	it('counts slow queries by average CPU', () => {
		expect(countSlowQueries([{ avgCpuMs: 2000 }, { avgCpuMs: 10 }])).toBe(1);
	});

	it('returns no attention rows when everything is within thresholds', () => {
		expect(mapAtencion(ok, [], [{ avgCpuMs: 5 }])).toEqual([]);
	});

	it('lists out-of-threshold items', () => {
		const filas = mapAtencion({ pattern: 'EXTERNAL_BOTTLENECK' }, [{ waitTimeMs: 60_000 }], [{ avgCpuMs: 3000 }]);
		expect(filas.map((f) => f.id)).toEqual(['estado', 'bloqueos', 'espera-larga', 'consultas-lentas']);
	});

	it('does not flag UNKNOWN telemetry as attention', () => {
		expect(mapAtencion({ pattern: 'UNKNOWN' }, null, null)).toEqual([]);
	});
});

describe('normalizePattern', () => {
	it('acepta el enum numérico del backend y el texto', () => {
		expect(normalizePattern(0)).toBe('OK');
		expect(normalizePattern(3)).toBe('OVERLOAD');
		expect(normalizePattern('STARVATION')).toBe('STARVATION');
		expect(normalizePattern(undefined)).toBe('UNKNOWN');
	});
});

describe('diagnostico charts', () => {
	it('computes ThreadPool occupancy and hides it without capacity', () => {
		const g = threadPoolGauge({ pattern: 'OK', threadPool: { workerThreadsBusy: 8, workerThreadsMax: 32 } });
		expect(g?.value).toBe(25);
		expect(g?.detail).toBe('8 de 32 hilos');
		expect(threadPoolGauge({ pattern: 'OK', threadPool: { workerThreadsBusy: 0, workerThreadsMax: 0 } })).toBeNull();
		expect(threadPoolGauge(null)).toBeNull();
	});

	it('hides latency without traffic and shows p95 otherwise', () => {
		expect(latencyGauge({ pattern: 'OK', requests: { p95Ms: 0, countLast5Min: 0 } })).toBeNull();
		expect(latencyGauge({ pattern: 'OK' })).toBeNull();
		expect(latencyGauge({ pattern: 'OK', requests: { p95Ms: 320.4, countLast5Min: 10 } })?.value).toBe(320);
	});

	it('returns top 5 queries by CPU with unique ordered labels', () => {
		const queries = Array.from({ length: 7 }, (_, i) => ({ avgCpuMs: (i + 1) * 500, sqlText: 'SELECT  *\nFROM t' }));
		const bars = slowQueryBars(queries);
		expect(bars).toHaveLength(5);
		expect(bars[0].value).toBe(3500);
		expect(bars[0].tone).toBe('danger');
		expect(bars[0].label).toBe('1. SELECT * FROM t');
		expect(new Set(bars.map((b) => b.label)).size).toBe(5);
	});

	it('returns no bars without queries', () => {
		expect(slowQueryBars(null)).toEqual([]);
		expect(slowQueryBars([{ avgCpuMs: 0 }])).toEqual([]);
	});
});
