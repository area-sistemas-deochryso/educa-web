import { DAY_END_MINUTES, DAY_START_MINUTES } from '@intranet-shared/helpers';

// #region Constants
/** Escala de la grilla del admin: más alta que la de estudiante/profesor (60) para que un bloque de 45 min muestre curso, hora y profesor. */
export const ADMIN_PX_PER_HOUR = 96;
/** Alto de la franja que reemplaza a un tramo de horas colapsado. */
export const COLLAPSED_SEGMENT_PX = 28;
/** Cantidad mínima de horas consecutivas sin bloques para colapsarlas. */
const MIN_COLLAPSE_RUN = 2;
/** Por debajo de este alto la tarjeta muestra solo curso + hora. */
const COMPACT_MAX_PX = 60;
/** Por debajo de este alto la tarjeta agrega el profesor pero no los avisos en texto. */
const MEDIUM_MAX_PX = 92;
// #endregion

// #region Types
/** Intervalo [startMinutes, endMinutes) en minutos desde medianoche. */
export interface TimeSpan {
	startMinutes: number;
	endMinutes: number;
}

export interface HourSegment {
	kind: 'hour';
	key: string;
	hora: string;
	startMinutes: number;
	topPx: number;
	heightPx: number;
}

export interface CollapsedSegment {
	kind: 'collapsed';
	key: string;
	startMinutes: number;
	endMinutes: number;
	hourCount: number;
	from: string;
	to: string;
	topPx: number;
	heightPx: number;
}

/** Tramo vertical del eje: una hora con altura proporcional o un tramo de horas vacías colapsado. */
export type AxisSegment = HourSegment | CollapsedSegment;

export interface GridAxis {
	segments: AxisSegment[];
	heightPx: number;
	/** Minuto en el que termina el eje (para la etiqueta inferior). */
	endMinutes: number;
}

export interface BlockPlacement {
	topPx: number;
	heightPx: number;
}

export interface LaneAssignment {
	lane: number;
	laneCount: number;
}

export type BlockDensity = 'compact' | 'medium' | 'full';
// #endregion

// #region Time formatting
export function minutesToTime(minutes: number): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
// #endregion

// #region Axis
/** true si algún bloque se solapa con la hora que arranca en `hourStart` (no basta con empezar en ella). */
export function isHourTouched(hourStart: number, spans: readonly TimeSpan[]): boolean {
	const hourEnd = hourStart + 60;
	return spans.some((s) => s.startMinutes < hourEnd && s.endMinutes > hourStart);
}

/**
 * Rango de horas completas del eje: 07:00–17:00 por defecto, extendido si algún bloque
 * (datos anteriores a la validación de rango) cae fuera, para que nunca desaparezca.
 */
export function axisRange(spans: readonly TimeSpan[]): { start: number; end: number } {
	let start = DAY_START_MINUTES;
	let end = DAY_END_MINUTES;
	for (const s of spans) {
		start = Math.min(start, Math.floor(s.startMinutes / 60) * 60);
		end = Math.max(end, Math.ceil(s.endMinutes / 60) * 60);
	}
	return { start, end };
}

/**
 * Construye el eje vertical. Con `compress`, los tramos de ≥2 horas que ningún bloque toca
 * se reemplazan por una franja delgada, salvo los que el usuario expandió (`expanded`, por minuto de inicio).
 */
export function buildAxis(
	spans: readonly TimeSpan[],
	options: { compress: boolean; expanded: ReadonlySet<number>; pxPerHour: number },
): GridAxis {
	const { start, end } = axisRange(spans);
	const hourStarts: number[] = [];
	for (let m = start; m < end; m += 60) hourStarts.push(m);

	const touched = hourStarts.map((h) => isHourTouched(h, spans));
	const segments: AxisSegment[] = [];
	let top = 0;

	const pushHour = (hourStart: number): void => {
		const hora = minutesToTime(hourStart);
		segments.push({ kind: 'hour', key: `h-${hora}`, hora, startMinutes: hourStart, topPx: top, heightPx: options.pxPerHour });
		top += options.pxPerHour;
	};

	let i = 0;
	while (i < hourStarts.length) {
		if (!options.compress || touched[i]) {
			pushHour(hourStarts[i]);
			i++;
			continue;
		}
		let j = i;
		while (j < hourStarts.length && !touched[j]) j++;
		const runStart = hourStarts[i];
		if (j - i >= MIN_COLLAPSE_RUN && !options.expanded.has(runStart)) {
			const runEnd = hourStarts[j - 1] + 60;
			segments.push({
				kind: 'collapsed',
				key: `c-${runStart}`,
				startMinutes: runStart,
				endMinutes: runEnd,
				hourCount: j - i,
				from: minutesToTime(runStart),
				to: minutesToTime(runEnd),
				topPx: top,
				heightPx: COLLAPSED_SEGMENT_PX,
			});
			top += COLLAPSED_SEGMENT_PX;
		} else {
			for (let k = i; k < j; k++) pushHour(hourStarts[k]);
		}
		i = j;
	}

	return { segments, heightPx: top, endMinutes: end };
}

/** true si con la compresión activa habría al menos un tramo colapsado. */
export function hasCollapsibleRuns(spans: readonly TimeSpan[]): boolean {
	return buildAxis(spans, { compress: true, expanded: new Set(), pxPerHour: 1 }).segments.some(
		(s) => s.kind === 'collapsed',
	);
}
// #endregion

// #region Placement
/**
 * Minuto → px sobre el eje. `edge` desempata el límite exacto entre dos segmentos:
 * el inicio de un bloque cae en la hora que arranca ahí; el fin, en la hora que termina ahí.
 */
function minuteToPx(minute: number, axis: GridAxis, pxPerHour: number, edge: 'start' | 'end'): number {
	for (const seg of axis.segments) {
		if (seg.kind !== 'hour') continue;
		const segEnd = seg.startMinutes + 60;
		const inside =
			edge === 'start' ? minute >= seg.startMinutes && minute < segEnd : minute > seg.startMinutes && minute <= segEnd;
		if (inside) return seg.topPx + ((minute - seg.startMinutes) / 60) * pxPerHour;
	}
	return edge === 'start' ? 0 : axis.heightPx;
}

/**
 * Posición de un bloque sobre el eje. Un bloque nunca cae en un tramo colapsado
 * (solo se colapsan horas que ningún bloque toca), así que entre su inicio y su fin
 * solo hay horas de altura proporcional.
 */
export function placeBlock(span: TimeSpan, axis: GridAxis, pxPerHour: number): BlockPlacement {
	const topPx = minuteToPx(span.startMinutes, axis, pxPerHour, 'start');
	const bottomPx = minuteToPx(span.endMinutes, axis, pxPerHour, 'end');
	return { topPx, heightPx: Math.max(bottomPx - topPx, 0) };
}
// #endregion

// #region Lanes
/**
 * Reparte en columnas paralelas los bloques de un mismo día que se solapan
 * (conflictos o bloques inactivos superpuestos), para que ninguno tape a otro.
 * Bloques contiguos (uno termina cuando empieza el otro) no se solapan.
 */
export function assignLanes<T extends TimeSpan>(spans: readonly T[]): Map<T, LaneAssignment> {
	const sorted = [...spans].sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);
	const result = new Map<T, LaneAssignment>();

	let cluster: { span: T; lane: number }[] = [];
	let laneEnds: number[] = [];
	let clusterEnd = -Infinity;

	const flush = (): void => {
		for (const item of cluster) result.set(item.span, { lane: item.lane, laneCount: laneEnds.length });
		cluster = [];
		laneEnds = [];
	};

	for (const span of sorted) {
		if (span.startMinutes >= clusterEnd) {
			flush();
			clusterEnd = -Infinity;
		}
		let lane = laneEnds.findIndex((laneEnd) => laneEnd <= span.startMinutes);
		if (lane === -1) {
			lane = laneEnds.length;
			laneEnds.push(span.endMinutes);
		} else {
			laneEnds[lane] = span.endMinutes;
		}
		cluster.push({ span, lane });
		clusterEnd = Math.max(clusterEnd, span.endMinutes);
	}
	flush();
	return result;
}
// #endregion

// #region Density
/** Cuánto contenido entra en la tarjeta según su alto en px. */
export function blockDensity(heightPx: number): BlockDensity {
	if (heightPx < COMPACT_MAX_PX) return 'compact';
	if (heightPx < MEDIUM_MAX_PX) return 'medium';
	return 'full';
}
// #endregion
