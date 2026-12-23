import { describe, expect, it } from 'vitest';

import { RuntimeHealthHistoryDto } from '../../models/runtime-health.models';

import { ChartConfig, MetricSummary, buildChartSeries, computeSummaries, counterDeltas } from './history-chart.helpers';

function row(minute: number, over: { count?: number; p95?: number; gen0?: number; gen1?: number; gen2?: number; heap?: number } = {}): RuntimeHealthHistoryDto {
	return {
		timestamp: new Date(Date.UTC(2026, 11, 23, 16, minute)).toISOString(),
		threadPool: { workersBusy: 3, workersMax: 100, ioBusy: 0, ioMax: 100, queueLength: 0, completedTotal: 0 },
		requests: { inFlight: 0, p50Ms: 128, p95Ms: over.p95 ?? 256, p99Ms: 512, last5MinCount: over.count ?? 100 },
		gc: { gen0: over.gen0 ?? 10, gen1: over.gen1 ?? 5, gen2: over.gen2 ?? 1, heapMb: over.heap ?? 90, totalAllocatedMb: 0 },
		saturationPattern: 'OK',
		reason: null,
	};
}

function chartOf(charts: ChartConfig[], title: string): ChartConfig {
	const chart = charts.find(c => c.title === title);
	if (!chart) throw new Error(`Chart ${title} not found`);
	return chart;
}

function summaryOf(chart: ChartConfig, label: string): MetricSummary {
	const summary = chart.summaries.find(s => s.label === label);
	if (!summary) throw new Error(`Summary ${label} not found`);
	return summary;
}

describe('counterDeltas', () => {
	it('turns a cumulative counter into per-interval deltas', () => {
		expect(counterDeltas([10, 14, 14, 20]).deltas).toEqual([null, 4, 0, 6]);
	});

	it('treats a counter drop as a process restart with a zero delta', () => {
		const { deltas, restarts } = counterDeltas([50, 60, 2, 5]);
		expect(deltas).toEqual([null, 10, 0, 3]);
		expect(restarts).toEqual([false, false, true, false]);
	});
});

describe('buildChartSeries', () => {
	it('orders points chronologically even when the API returns newest first', () => {
		const series = buildChartSeries([row(2), row(1), row(0)]);
		const xs = series.threadPool[0].map(p => p.x);
		expect(xs).toEqual([...xs].sort((a, b) => a - b));
	});

	it('leaves percentiles empty (gap) when traffic is below the reliability floor', () => {
		const series = buildChartSeries([row(0, { count: 3 }), row(1, { count: 50 })]);
		expect(series.requests[1].map(p => p.y)).toEqual([null, 256]);
	});

	it('marks the sample after a counter drop as a restart', () => {
		const series = buildChartSeries([row(0, { gen0: 90 }), row(1, { gen0: 100 }), row(2, { gen0: 3, gen1: 1, gen2: 0, heap: 45 })]);
		expect(series.restartsOnGc).toEqual([{ x: Date.UTC(2026, 11, 23, 16, 2), y: 45 }]);
		expect(series.restartsOnRequests).toHaveLength(1);
	});
});

describe('computeSummaries', () => {
	it('excludes low-traffic samples from the request percentile summary', () => {
		const requests = chartOf(computeSummaries([row(0, { count: 2, p95: 0 }), row(1, { count: 80, p95: 1024 })]), 'Requests');
		const p95 = summaryOf(requests, 'p95');
		expect(p95.min).toBe('1024 ms');
		expect(requests.note).toContain('1 de 2');
	});

	it('shows a dash instead of Infinity when no sample has reliable traffic', () => {
		const requests = chartOf(computeSummaries([row(0, { count: 1 })]), 'Requests');
		expect(requests.summaries[0].min).toBe('—');
		expect(requests.note).toContain('no son confiables');
	});

	it('reports Gen2 collections and restarts instead of raw cumulative counters', () => {
		const gc = chartOf(computeSummaries([row(0, { gen0: 50, gen1: 20, gen2: 8 }), row(1, { gen0: 60, gen1: 22, gen2: 10 }), row(2, { gen0: 1, gen1: 0, gen2: 0 })]), 'GC');
		expect(summaryOf(gc, 'Gen2 en el rango').single).toBe('2');
		expect(summaryOf(gc, 'Reinicios del proceso').single).toBe('1');
	});

	it('returns nothing for an empty range', () => {
		expect(computeSummaries([])).toEqual([]);
	});
});
