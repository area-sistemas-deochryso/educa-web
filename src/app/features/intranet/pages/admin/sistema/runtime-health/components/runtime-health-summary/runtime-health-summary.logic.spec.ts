import { describe, expect, it } from 'vitest';

import { RuntimeHealthAlert, RuntimeHealthSnapshot } from '../../models/runtime-health.models';

import { SummaryKpi, buildSummaryKpis, latencyTone } from './runtime-health-summary.logic';

function snapshot(overrides: Partial<RuntimeHealthSnapshot['requests']> = {}): RuntimeHealthSnapshot {
	return {
		generatedAt: '2026-12-23T16:00:00Z',
		pattern: 'OK',
		patternReason: 'Sin señales de saturación',
		threadPool: {
			workerThreadsBusy: 3,
			workerThreadsMax: 32767,
			completionPortBusy: 0,
			completionPortMax: 1000,
			queueLength: 1,
			completedItemsCount: 10,
		},
		requests: { inFlight: 1, p50Ms: 128, p95Ms: 1024, p99Ms: 2048, countLast5Min: 120, ...overrides },
		gc: { gen0Collections: 100, gen1Collections: 40, gen2Collections: 4, heapSizeBytes: 95 * 1024 * 1024, totalAllocatedBytes: 0 },
	};
}

function alert(level: 'warn' | 'critical'): RuntimeHealthAlert {
	return {
		rhsCodId: 1,
		timestamp: '2026-12-22T12:00:00Z',
		metricKey: 'requests.p95',
		value: 4096,
		alertLevel: level,
		thresholdBreached: 2000,
		snapshotPattern: 'OK',
	};
}

function kpiOf(kpis: SummaryKpi[], key: SummaryKpi['key']): SummaryKpi {
	const kpi = kpis.find(k => k.key === key);
	if (!kpi) throw new Error(`KPI ${key} not found`);
	return kpi;
}

describe('buildSummaryKpis', () => {
	it('returns only the alerts KPI when there is no snapshot yet', () => {
		const kpis = buildSummaryKpis(null, []);
		expect(kpis.map(k => k.key)).toEqual(['alertas']);
		expect(kpis[0].tone).toBe('ok');
	});

	it('flags the alerts KPI as danger when any alert is critical', () => {
		const alertas = kpiOf(buildSummaryKpis(snapshot(), [alert('warn'), alert('critical')]), 'alertas');
		expect(alertas.tone).toBe('danger');
		expect(alertas.detail).toBe('1 críticas · 1 advertencias');
	});

	it('marks the alerts KPI as warn when there are only warnings', () => {
		const alertas = kpiOf(buildSummaryKpis(snapshot(), [alert('warn')]), 'alertas');
		expect(alertas.tone).toBe('warn');
	});

	it('does not present latency as reliable with fewer than 20 requests in 5 minutes', () => {
		const requests = kpiOf(buildSummaryKpis(snapshot({ countLast5Min: 3, p95Ms: 1024 }), []), 'requests');
		expect(requests.value).toBe('Sin datos fiables');
		expect(requests.tone).toBe('muted');
		expect(requests.detail).toContain('3 requests');
	});

	it('shows the p95 upper bound and colours it by latency when traffic is enough', () => {
		const requests = kpiOf(buildSummaryKpis(snapshot({ p95Ms: 2048 }), []), 'requests');
		expect(requests.value).toMatch(/^≤ 2[.,\s]?048 ms$/);
		expect(requests.tone).toBe('danger');
	});

	it('maps the saturation pattern to the state tone', () => {
		const warn = kpiOf(buildSummaryKpis({ ...snapshot(), pattern: 'STARVATION' }, []), 'estado');
		expect(warn.tone).toBe('warn');
		const ok = kpiOf(buildSummaryKpis(snapshot(), []), 'estado');
		expect(ok.tone).toBe('ok');
	});
});

describe('latencyTone', () => {
	it.each([
		[100, 'ok'],
		[500, 'warn'],
		[1999, 'warn'],
		[2000, 'danger'],
	])('p95 %i ms is %s', (ms, tone) => {
		expect(latencyTone(ms)).toBe(tone);
	});
});
