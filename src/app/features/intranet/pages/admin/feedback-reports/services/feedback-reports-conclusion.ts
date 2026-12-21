import type { ReporteUsuarioEstadisticasDto } from '@core/services/feedback';
import type { ConclusionTone } from '@shared/components';

export interface FeedbackConclusion {
	tone: ConclusionTone;
	conclusion: string;
	explanation: string | null;
	hasNew: boolean;
}

/** Conclusión a partir de las estadísticas históricas (no dependen de los filtros de la lista). */
export function buildFeedbackConclusion(
	stats: ReporteUsuarioEstadisticasDto | null,
	ready: boolean,
	failed: boolean,
): FeedbackConclusion {
	if (failed || !ready || !stats) {
		const loading = !failed && !ready;
		return {
			tone: 'unknown',
			conclusion: loading ? 'Cargando los reportes…' : 'Sin datos de reportes',
			explanation: loading ? null : 'No se pudo cargar el resumen. Usa «Refrescar» para volver a intentarlo.',
			hasNew: false,
		};
	}

	const { total, nuevos, enProgreso, resueltos, descartados } = stats;
	const reviewed = Math.max(0, total - nuevos - enProgreso - resueltos - descartados);
	const received = `${total} ${total === 1 ? 'recibido' : 'recibidos'} en total.`;

	if (nuevos > 0) {
		return {
			tone: 'warn',
			conclusion: `Hay ${nuevos} ${nuevos === 1 ? 'reporte' : 'reportes'} sin revisar`,
			explanation: `${openSince(stats.fechaNuevoMasAntiguo)}${enProgreso} en progreso · ${received}`,
			hasNew: true,
		};
	}

	const open = enProgreso + reviewed;
	if (open > 0) {
		return {
			tone: 'neutral',
			conclusion: `${open} ${open === 1 ? 'reporte sigue abierto' : 'reportes siguen abiertos'}, ninguno sin revisar`,
			explanation: `${enProgreso} en progreso · ${reviewed} revisados · ${received}`,
			hasNew: false,
		};
	}

	return { tone: 'ok', conclusion: 'No hay reportes pendientes', explanation: received, hasNew: false };
}

function openSince(iso: string | null | undefined): string {
	if (!iso) return '';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	const day = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long' }).format(date);
	return `El más antiguo espera desde el ${day}. `;
}
