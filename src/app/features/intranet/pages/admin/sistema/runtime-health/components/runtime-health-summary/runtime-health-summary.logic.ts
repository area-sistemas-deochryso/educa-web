import {
	PATTERN_LABEL,
	PATTERN_SEVERITY,
	RuntimeHealthAlert,
	RuntimeHealthSnapshot,
} from '../../models/runtime-health.models';
import { MIN_PERCENTILE_SAMPLES } from '../runtime-health-history/history-chart.helpers';

export type KpiTone = 'ok' | 'warn' | 'danger' | 'muted';

export interface SummaryKpi {
	key: 'estado' | 'threads' | 'requests' | 'memoria' | 'alertas';
	icon: string;
	label: string;
	value: string;
	detail: string;
	tone: KpiTone;
}

const SEVERITY_TONE = { success: 'ok', warn: 'warn', danger: 'danger', info: 'muted' } as const;

/** Misma regla de colores que la tabla de endpoints lentos. */
export function latencyTone(p95Ms: number): KpiTone {
	if (p95Ms >= 2000) return 'danger';
	if (p95Ms >= 500) return 'warn';
	return 'ok';
}

function formatInt(n: number): string {
	return Math.round(n).toLocaleString('es-PE');
}

export function buildSummaryKpis(snapshot: RuntimeHealthSnapshot | null, alerts: RuntimeHealthAlert[]): SummaryKpi[] {
	const critical = alerts.filter(a => a.alertLevel === 'critical').length;
	const warn = alerts.length - critical;

	const alertKpi: SummaryKpi = {
		key: 'alertas',
		icon: 'pi pi-bell',
		label: 'Alertas (7 días)',
		value: String(alerts.length),
		detail: alerts.length === 0 ? 'Sin alertas recientes' : `${critical} críticas · ${warn} advertencias`,
		tone: critical > 0 ? 'danger' : warn > 0 ? 'warn' : 'ok',
	};

	if (!snapshot) return [alertKpi];

	const { requests, threadPool, gc } = snapshot;
	const lowTraffic = requests.countLast5Min < MIN_PERCENTILE_SAMPLES;
	const heapMb = gc.heapSizeBytes / (1024 * 1024);

	return [
		{
			key: 'estado',
			icon: 'pi pi-heart',
			label: 'Estado del proceso',
			value: PATTERN_LABEL[snapshot.pattern],
			detail: snapshot.patternReason,
			tone: SEVERITY_TONE[PATTERN_SEVERITY[snapshot.pattern]],
		},
		{
			key: 'threads',
			icon: 'pi pi-server',
			label: 'Workers ocupados',
			value: `${threadPool.workerThreadsBusy} / ${formatInt(threadPool.workerThreadsMax)}`,
			detail: `Cola pendiente: ${threadPool.queueLength}`,
			tone: 'muted',
		},
		{
			key: 'requests',
			icon: 'pi pi-bolt',
			label: 'Latencia p95 (5 min)',
			value: lowTraffic ? 'Sin datos fiables' : `≤ ${formatInt(requests.p95Ms)} ms`,
			detail: lowTraffic
				? `Solo ${requests.countLast5Min} requests en 5 min (mínimo ${MIN_PERCENTILE_SAMPLES})`
				: `p99 ≤ ${formatInt(requests.p99Ms)} ms · ${formatInt(requests.countLast5Min)} requests`,
			tone: lowTraffic ? 'muted' : latencyTone(requests.p95Ms),
		},
		{
			key: 'memoria',
			icon: 'pi pi-chart-bar',
			label: 'Memoria (heap)',
			value: `${heapMb.toFixed(heapMb < 100 ? 1 : 0)} MB`,
			detail: `Gen2 desde el arranque: ${formatInt(gc.gen2Collections)}`,
			tone: 'muted',
		},
		alertKpi,
	];
}
