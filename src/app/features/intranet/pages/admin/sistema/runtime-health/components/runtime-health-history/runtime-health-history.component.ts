import {
	AfterViewInit,
	ChangeDetectionStrategy,
	Component,
	OnDestroy,
	computed,
	effect,
	input,
	output,
	signal,
	viewChild,
	type ElementRef,
} from '@angular/core';
import { DatePipe } from '@angular/common';

import { FormsModule } from '@angular/forms';

import { Chart, registerables } from 'chart.js';

import {
	HistoryTimeRange,
	PATTERN_LABEL,
	PATTERN_SEVERITY,
	resolveTimeRange,
	RuntimeHealthHistoryDto,
	SaturationPattern,
	TIME_RANGE_OPTIONS,
} from '../../models/runtime-health.models';

import {
	CHART_COLORS,
	type CorrelationMetric,
	buildCorrelationMetrics,
	buildChartSeries,
	buildDataset,
	buildRestartDataset,
	chronological,
	computeSummaries,
	formatAxisTick,
} from './history-chart.helpers';
import { EduButton, EduSelect, EduSelectButton, EduSpinner, EduTag } from '@edu-ui';

Chart.register(...registerables);

@Component({
	selector: 'app-runtime-health-history',
	standalone: true,
	imports: [DatePipe, EduSelectButton, FormsModule, EduButton, EduSpinner, EduTag, EduSelect],
	templateUrl: './runtime-health-history.component.html',
	styleUrl: './runtime-health-history.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RuntimeHealthHistoryComponent implements AfterViewInit, OnDestroy {
	// #region Inputs / Outputs
	readonly data = input<RuntimeHealthHistoryDto[]>([]);
	readonly loading = input(false);
	readonly error = input<string | null>(null);
	readonly timeRange = input<HistoryTimeRange>('1h');

	readonly timeRangeChange = output<HistoryTimeRange>();
	readonly refresh = output<void>();
	// #endregion

	// #region Canvas refs
	readonly threadPoolCanvas = viewChild<ElementRef<HTMLCanvasElement>>('threadPoolChart');
	readonly requestsCanvas = viewChild<ElementRef<HTMLCanvasElement>>('requestsChart');
	readonly gcCanvas = viewChild<ElementRef<HTMLCanvasElement>>('gcChart');
	// #endregion

	readonly rangeOptions = TIME_RANGE_OPTIONS;
	readonly selectedPointIndex = signal<number | null>(null);
	private charts: Chart[] = [];
	private initialized = false;

	readonly summaries = computed(() => computeSummaries(this.data()));
	/** Mismo orden cronológico que usan los gráficos: el índice del clic en un punto apunta aquí. */
	private readonly chronologicalData = computed(() => chronological(this.data()));

	readonly selectedSnapshot = computed(() => {
		const idx = this.selectedPointIndex();
		if (idx === null) return null;
		return this.chronologicalData()[idx] ?? null;
	});

	readonly correlationMetrics = computed<CorrelationMetric[]>(() => {
		const snap = this.selectedSnapshot();
		return snap ? buildCorrelationMetrics(snap) : [];
	});

	readonly correlationCategories = computed(() => {
		const metrics = this.correlationMetrics();
		const cats = [...new Set(metrics.map(m => m.category))];
		return cats.map(c => ({ category: c, metrics: metrics.filter(m => m.category === c) }));
	});

	getPatternLabel(pattern: string): string {
		return PATTERN_LABEL[pattern as SaturationPattern] ?? pattern;
	}

	getPatternSeverity(pattern: string): 'success' | 'warn' | 'info' | 'danger' {
		return PATTERN_SEVERITY[pattern as SaturationPattern] ?? 'info';
	}

	constructor() {
		effect(() => {
			const d = this.data();
			if (this.initialized && d.length > 0) {
				this.updateCharts(d);
			}
		});
	}

	ngAfterViewInit(): void {
		this.initialized = true;
		const d = this.data();
		if (d.length > 0) {
			this.createCharts(d);
		}
	}

	ngOnDestroy(): void {
		this.destroyCharts();
	}

	onTimeRangeChange(value: HistoryTimeRange): void {
		this.selectedPointIndex.set(null);
		this.timeRangeChange.emit(value);
	}

	onRefresh(): void {
		this.selectedPointIndex.set(null);
		this.refresh.emit();
	}

	dismissCorrelation(): void {
		this.selectedPointIndex.set(null);
	}

	// #region Chart creation
	private createCharts(data: RuntimeHealthHistoryDto[]): void {
		this.destroyCharts();
		const baseOpts = this.baseChartOptions();
		const series = buildChartSeries(data);

		const tp = this.threadPoolCanvas()?.nativeElement;
		if (tp) {
			this.charts.push(new Chart(tp, {
				type: 'line',
				data: {
					datasets: [
						buildDataset('Workers busy', series.threadPool[0], CHART_COLORS.blue),
						buildDataset('Cola pendiente', series.threadPool[1], CHART_COLORS.orange)],
				},
				options: baseOpts,
			}));
		}

		const rq = this.requestsCanvas()?.nativeElement;
		if (rq) {
			this.charts.push(new Chart(rq, {
				type: 'line',
				data: {
					datasets: [
						buildDataset('p50', series.requests[0], CHART_COLORS.green),
						buildDataset('p95', series.requests[1], CHART_COLORS.yellow),
						buildDataset('p99', series.requests[2], CHART_COLORS.red),
						buildRestartDataset(series.restartsOnRequests)],
				},
				options: {
					...baseOpts,
					scales: {
						...baseOpts.scales,
						y: { ...(baseOpts.scales?.['y'] ?? {}), beginAtZero: true, title: { display: true, text: 'ms (cota superior del bucket)' } },
					},
				},
			}));
		}

		const gc = this.gcCanvas()?.nativeElement;
		if (gc) {
			this.charts.push(new Chart(gc, {
				type: 'line',
				data: {
					datasets: [
						buildDataset('Heap', series.gc[0], CHART_COLORS.blue, 'y'),
						buildDataset('Gen0', series.gc[1], CHART_COLORS.green, 'y1'),
						buildDataset('Gen1', series.gc[2], CHART_COLORS.yellow, 'y1'),
						buildDataset('Gen2', series.gc[3], CHART_COLORS.red, 'y1'),
						buildRestartDataset(series.restartsOnGc, 'y')],
				},
				options: {
					...baseOpts,
					scales: {
						...baseOpts.scales,
						y: { ...(baseOpts.scales?.['y'] ?? {}), title: { display: true, text: 'MB' } },
						y1: {
							type: 'linear',
							position: 'right',
							beginAtZero: true,
							grid: { drawOnChartArea: false },
							title: { display: true, text: 'Colecciones por intervalo' },
						},
					},
				},
			}));
		}
	}

	private updateCharts(data: RuntimeHealthHistoryDto[]): void {
		const canvasStale = this.charts.length > 0 && !this.charts[0].canvas?.isConnected;
		if (this.charts.length === 0 || canvasStale) {
			this.createCharts(data);
			return;
		}

		const series = buildChartSeries(data);
		const dataGroups = [
			series.threadPool,
			[...series.requests, series.restartsOnRequests],
			[...series.gc, series.restartsOnGc]];

		const { from, to } = resolveTimeRange(this.timeRange());
		const fromMs = from.getTime();
		const toMs = to.getTime();

		this.charts.forEach((chart, i) => {
			const xScale = chart.options.scales?.['x'];
			if (xScale) {
				xScale.min = fromMs;
				xScale.max = toMs;
			}
			dataGroups[i].forEach((points, j) => {
				if (chart.data.datasets[j]) {
					chart.data.datasets[j].data = points as never;
				}
			});
			chart.update('none');
		});
	}

	private destroyCharts(): void {
		this.charts.forEach(c => c.destroy());
		this.charts = [];
	}
	// #endregion

	// #region Helpers
	private baseChartOptions(): Chart['options'] & Record<string, unknown> {
		const textColor = getComputedStyle(document.documentElement)
			.getPropertyValue('--text-color-secondary').trim() || '#94a3b8';
		const gridColor = getComputedStyle(document.documentElement)
			.getPropertyValue('--surface-300').trim() || '#e2e8f0';
		const { from, to } = resolveTimeRange(this.timeRange());
		const range = this.timeRange();
		return {
			responsive: true,
			maintainAspectRatio: false,
			interaction: { mode: 'index' as const, intersect: false },
			onClick: (_event: unknown, elements: { index: number }[]) => {
				if (elements.length > 0) {
					this.selectedPointIndex.set(elements[0].index);
				}
			},
			plugins: {
				legend: {
					labels: { color: textColor, boxWidth: 12, padding: 12 },
				},
			},
			scales: {
				x: {
					type: 'linear',
					min: from.getTime(),
					max: to.getTime(),
					ticks: {
						color: textColor,
						maxTicksLimit: 10,
						callback: (v: string | number) => formatAxisTick(Number(v), range),
					},
					grid: { color: gridColor },
				},
				y: {
					ticks: { color: textColor },
					grid: { color: gridColor },
				},
			},
		};
	}
	// #endregion
}
