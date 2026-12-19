import type { AsistenciaCursoResumenDto } from '@features/intranet/pages/profesor/models';

export type PorcentajeSeverity = 'success' | 'warn' | 'danger' | 'secondary';

export interface PorcentajeView {
	text: string;
	severity: PorcentajeSeverity;
}

export interface ResumenConteos {
	totalClases: number;
	presentes: number;
	tardes: number;
	faltas: number;
	justificadas: number;
}

/**
 * Presentación del % que ya calcula el servidor (`INV-AC11`). Nunca se recalcula acá:
 * `null`/ausente es «Sin registros», no «0 %» (`INV-C19`).
 */
export function formatPorcentaje(porcentaje: number | null | undefined): PorcentajeView {
	if (porcentaje === null || porcentaje === undefined) return { text: 'Sin registros', severity: 'secondary' };
	const severity: PorcentajeSeverity = porcentaje >= 80 ? 'success' : porcentaje >= 60 ? 'warn' : 'danger';
	return { text: `${Math.round(porcentaje)} %`, severity };
}

/** Sumas de conteos del resumen (no es un porcentaje: el % global lo entrega el servidor en `porcentajeAsistenciaGlobal`). */
export function sumarConteos(resumen: AsistenciaCursoResumenDto): ResumenConteos {
	const sum = (pick: (e: AsistenciaCursoResumenDto['estudiantes'][number]) => number): number =>
		resumen.estudiantes.reduce((total, e) => total + pick(e), 0);
	return {
		totalClases: resumen.totalClases,
		presentes: sum((e) => e.totalPresente),
		tardes: sum((e) => e.totalTarde),
		faltas: sum((e) => e.totalFalto),
		justificadas: sum((e) => e.totalJustificadas ?? 0),
	};
}
