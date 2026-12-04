import { HorarioProfesorDto } from '@features/intranet/pages/profesor/models';
import { cursoColorFor, darkenColor } from '@intranet-shared/config/curso-colors';

// #region Types
export interface HorarioBlock {
	id: number;
	cursoId: number;
	cursoNombre: string;
	horaInicio: string;
	horaFin: string;
	salonId: number;
	salonDescripcion: string;
	cantidadEstudiantes: number;
	dia: number;
	color: string;
	borderColor: string;
	topPx: number;
	heightPx: number;
	style: Record<string, string>;
	tooltip: string;
}
// #endregion

// #region Constants
/** Inicio del eje de tiempo de las grillas semanales (07:00), en minutos desde medianoche. */
export const DAY_START_MINUTES = 7 * 60;
/** Fin del eje de tiempo de las grillas semanales (17:00), en minutos desde medianoche. */
export const DAY_END_MINUTES = 17 * 60;
const PX_PER_HOUR = 60;
// #endregion

// #region Geometry
/** "HH:mm" → minutos desde medianoche. */
export function timeToMinutes(time: string): number {
	const [h, m] = time.split(':').map(Number);
	return h * 60 + m;
}

/**
 * Posición vertical de un bloque en una grilla de eje lineal que arranca en DAY_START_MINUTES.
 * Es la única fuente de la geometría: las vistas de estudiante, profesor y admin
 * comparten los minutos y cada una elige solo su escala (`pxPerHour`).
 */
export function blockGeometry(
	horaInicio: string,
	horaFin: string,
	pxPerHour: number,
): { topPx: number; heightPx: number } {
	const startMin = timeToMinutes(horaInicio);
	const endMin = timeToMinutes(horaFin);
	return {
		topPx: ((startMin - DAY_START_MINUTES) / 60) * pxPerHour,
		heightPx: ((endMin - startMin) / 60) * pxPerHour,
	};
}
// #endregion

// #region Block builder
export function buildBlocks(
	horarios: HorarioProfesorDto[],
	estudiantesPorSalon: Map<number, number>,
	dark = false,
): HorarioBlock[] {
	return horarios.map((h) => {
		const color = cursoColorFor(h.cursoId, dark);
		const borderColor = darkenColor(color);
		const { topPx, heightPx } = blockGeometry(h.horaInicio, h.horaFin, PX_PER_HOUR);

		return {
			id: h.id,
			cursoId: h.cursoId,
			cursoNombre: h.cursoNombre,
			horaInicio: h.horaInicio,
			horaFin: h.horaFin,
			salonId: h.salonId,
			salonDescripcion: h.salonDescripcion,
			cantidadEstudiantes: estudiantesPorSalon.get(h.salonId) ?? h.cantidadEstudiantes,
			dia: h.diaSemana,
			color,
			borderColor,
			topPx,
			heightPx,
			style: {
				top: `${topPx}px`,
				height: `${heightPx}px`,
				background: color,
				borderLeft: `4px solid ${borderColor}`,
			},
			tooltip: `${h.horaInicio} - ${h.horaFin}\n${h.salonDescripcion}`,
		};
	});
}
// #endregion

// #region Fecha / día de la semana
/** Día de bloque (1-5, lunes-viernes) correspondiente a `now`. Fin de semana colapsa a 0 (no matchea ningún bloque real). */
export function todayDia(now: Date): number {
	const jsDay = now.getDay();
	return jsDay >= 1 && jsDay <= 5 ? jsDay : 0;
}

/** Calcula la próxima fecha/hora en que ocurre un bloque, relativo a `now`. */
export function getNextOccurrence(block: HorarioBlock, now: Date): Date {
	const nowMinutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
	const startMin = timeToMinutes(block.horaInicio);

	if (todayDia(now) === block.dia && startMin > nowMinutes) {
		const d = new Date(now);
		d.setHours(Math.floor(startMin / 60), startMin % 60, 0, 0);
		return d;
	}

	for (let offset = 1; offset <= 7; offset++) {
		const target = new Date(now);
		target.setDate(target.getDate() + offset);
		if (todayDia(target) === block.dia) {
			target.setHours(Math.floor(startMin / 60), startMin % 60, 0, 0);
			return target;
		}
	}

	const fallback = new Date(now);
	fallback.setDate(fallback.getDate() + 7);
	fallback.setHours(Math.floor(startMin / 60), startMin % 60, 0, 0);
	return fallback;
}

/** Formatea una fecha como "yyyy-mm-dd" (formato esperado por los endpoints de asistencia). */
export function formatDateISO(date: Date): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}
// #endregion
