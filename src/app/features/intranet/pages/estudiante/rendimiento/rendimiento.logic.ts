import type { ConfiguracionCalificacionListDto } from '@data/models';
import type { EduStatusTone } from '@edu-ui';
import { formatNotaConConfig, getNotaSeverity } from '@intranet-shared/services/calificacion-config';
import type { RendimientoCursoVm, RendimientoPeriodoEstudianteDto } from './services/estudiante-rendimiento.models';

/**
 * Lógica pura de «Mi rendimiento» (P127 F12). Sin Angular para probarla sola.
 * El servidor decide promedios, deltas y si un bimestre sigue en curso: aquí solo se presentan.
 */

export type RotuloCasilla = 'Parcial' | 'Final' | 'Por venir';

export interface CasillaBimestre {
	nombre: string;
	/** Letra o nota según la escala del curso (INV-U06); `null` = todavía sin nota. */
	valor: string | null;
	rotulo: RotuloCasilla;
	tono: EduStatusTone;
}

const DELTA = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });

const TONOS: Record<string, EduStatusTone> = { success: 'success', warn: 'warn', danger: 'danger' };

/** Una casilla por bimestre: «Parcial» si el servidor dice que sigue en curso, «Final» si cerró, «Por venir» sin nota. */
export function casillaDe(
	periodo: Pick<RendimientoPeriodoEstudianteDto, 'periodoNombre' | 'promedio' | 'enCurso'>,
	escala: ConfiguracionCalificacionListDto | null,
): CasillaBimestre {
	if (periodo.promedio === null) {
		return { nombre: periodo.periodoNombre, valor: null, rotulo: 'Por venir', tono: 'neutral' };
	}
	return {
		nombre: periodo.periodoNombre,
		valor: formatNotaConConfig(periodo.promedio, escala),
		rotulo: periodo.enCurso ? 'Parcial' : 'Final',
		tono: TONOS[getNotaSeverity(periodo.promedio, escala)] ?? 'neutral',
	};
}

export const casillasDe = (curso: RendimientoCursoVm): CasillaBimestre[] =>
	[...curso.periodos].sort((a, b) => a.periodoOrden - b.periodoOrden).map((p) => casillaDe(p, curso.escala));

/** Último bimestre con promedio: la referencia de las diferencias. */
const ultimoConNota = (curso: Pick<RendimientoCursoVm, 'periodos'>): RendimientoPeriodoEstudianteDto | null =>
	[...curso.periodos].sort((a, b) => b.periodoOrden - a.periodoOrden).find((p) => p.promedio !== null) ?? null;

/**
 * Una línea de texto por curso con las diferencias que entrega el servidor («+0,8 frente al bimestre anterior»).
 * No se recalcula nada; `null` si no hay ninguna diferencia que contar.
 */
export function lineaDeDiferencias(curso: Pick<RendimientoCursoVm, 'periodos'>): string | null {
	const ultimo = ultimoConNota(curso);
	if (!ultimo) return null;
	const partes: string[] = [];
	if (ultimo.outlierVsPeriodoAnterior !== null) {
		partes.push(`${DELTA.format(ultimo.outlierVsPeriodoAnterior)} frente al bimestre anterior`);
	}
	if (ultimo.outlierVsAnioAnterior !== null) {
		partes.push(`${DELTA.format(ultimo.outlierVsAnioAnterior)} frente al año anterior`);
	}
	return partes.length > 0 ? partes.join(' · ') : null;
}

/** Hay al menos una nota parcial: la cabecera avisa que puede cambiar. */
export const hayNotaParcial = (cursos: readonly Pick<RendimientoCursoVm, 'periodos'>[]): boolean =>
	cursos.some((c) => c.periodos.some((p) => p.enCurso && p.promedio !== null));
