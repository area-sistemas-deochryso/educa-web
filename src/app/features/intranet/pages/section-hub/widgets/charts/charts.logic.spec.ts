import { describe, expect, it } from 'vitest';

import { buildBars, buildDonutArcs, buildSparkline, describeData, gaugeRatio, gaugeTone, progressState, toPercent, withShares } from './charts.logic';

describe('charts.logic', () => {
	it('toPercent is 0 when the total is 0 and rounds to one decimal', () => {
		expect(toPercent(5, 0)).toBe(0);
		expect(toPercent(1, 3)).toBe(33.3);
	});

	it('withShares ignores negative and NaN values', () => {
		const shares = withShares([
			{ label: 'a', value: 30, tone: 'success' },
			{ label: 'b', value: -4, tone: 'warn' },
			{ label: 'c', value: Number.NaN, tone: 'danger' },
		]);
		expect(shares.map((s) => s.percent)).toEqual([100, 0, 0]);
	});

	it('buildDonutArcs accumulates offsets and skips zero segments', () => {
		const arcs = buildDonutArcs([
			{ label: 'a', value: 50, tone: 'success' },
			{ label: 'b', value: 0, tone: 'warn' },
			{ label: 'c', value: 50, tone: 'danger' },
		]);
		expect(arcs).toHaveLength(2);
		expect(arcs[0].dashoffset).toBe(0);
		expect(arcs[1].dashoffset).toBe(-50);
		expect(arcs[0].dasharray).toBe('49 51');
	});

	it('buildDonutArcs leaves no gap for a single segment', () => {
		expect(buildDonutArcs([{ label: 'a', value: 7, tone: 'info' }])[0].dasharray).toBe('100 0');
	});

	it('gaugeTone respects the direction', () => {
		const t = { warn: 80, danger: 60 };
		expect(gaugeTone(90, t, 'higher-better')).toBe('success');
		expect(gaugeTone(70, t, 'higher-better')).toBe('warn');
		expect(gaugeTone(50, t, 'higher-better')).toBe('danger');
		expect(gaugeTone(10, { warn: 50, danger: 80 }, 'lower-better')).toBe('success');
		expect(gaugeTone(85, { warn: 50, danger: 80 }, 'lower-better')).toBe('danger');
	});

	it('gaugeRatio clamps and handles an empty range', () => {
		expect(gaugeRatio(150, 0, 100)).toBe(100);
		expect(gaugeRatio(-5, 0, 100)).toBe(0);
		expect(gaugeRatio(5, 10, 10)).toBe(0);
	});

	it('buildSparkline handles empty, single and flat series', () => {
		expect(buildSparkline([], 100, 20).last).toBeNull();
		expect(buildSparkline([5], 100, 20).last).toEqual({ x: 50, y: 10 });
		expect(buildSparkline([3, 3, 3], 100, 20).last?.y).toBe(10);
	});

	it('buildSparkline puts the max at the top and the last point at the right edge', () => {
		const geo = buildSparkline([0, 10], 100, 24, 4);
		expect(geo.last).toEqual({ x: 96, y: 4 });
		expect(geo.line.startsWith('M4 20')).toBe(true);
		expect(geo.area.endsWith('Z')).toBe(true);
	});

	it('progressState caps the bar but keeps the raw percent', () => {
		expect(progressState(150, 100)).toEqual({ percent: 100, rawPercent: 150, reached: true });
		expect(progressState(5, 0)).toEqual({ percent: 0, rawPercent: 0, reached: false });
	});

	it('buildBars scales against the max or an explicit ceiling', () => {
		const items = [
			{ label: 'a', value: 10, tone: 'info' as const },
			{ label: 'b', value: 5, tone: 'info' as const },
		];
		expect(buildBars(items).map((b) => b.percent)).toEqual([100, 50]);
		expect(buildBars(items, 20).map((b) => b.percent)).toEqual([50, 25]);
		expect(buildBars([], undefined)).toEqual([]);
	});

	it('describeData summarises or reports no data', () => {
		expect(describeData('Deuda', [])).toBe('Deuda: sin datos.');
		expect(describeData('Deuda', [{ label: 'a', value: 2, tone: 'info' }])).toBe('Deuda: a 2.');
	});
});
