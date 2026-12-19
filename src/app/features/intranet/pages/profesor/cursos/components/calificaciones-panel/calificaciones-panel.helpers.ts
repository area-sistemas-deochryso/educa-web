import type { CalificacionConNotasDto } from '@features/intranet/pages/profesor/models';

export type EvaluacionEstado = 'atrasada' | 'pendiente' | 'completa';
export type FiltroEvaluacion = 'todas' | EvaluacionEstado;

export const FILTROS_EVALUACION: readonly { value: FiltroEvaluacion; label: string }[] = [
	{ value: 'todas', label: 'Todas' },
	{ value: 'atrasada', label: 'Atrasadas' },
	{ value: 'pendiente', label: 'Pendientes' },
	{ value: 'completa', label: 'Completas' },
];

export type TipoTono = 'info' | 'danger' | 'warn' | 'success' | 'neutral';

/** Ícono y tono por tipo de evaluación (cualquier otro tipo cae en «neutral»). */
export function tipoVisual(tipo: string): { icon: string; tono: TipoTono } {
	switch (tipo) {
		case 'Tarea':
			return { icon: 'pi pi-book', tono: 'info' };
		case 'Examen':
			return { icon: 'pi pi-file-edit', tono: 'danger' };
		case 'Exposicion':
			return { icon: 'pi pi-desktop', tono: 'warn' };
		case 'Participacion':
			return { icon: 'pi pi-comments', tono: 'success' };
		default:
			return { icon: 'pi pi-ellipsis-h', tono: 'neutral' };
	}
}

/** Fecha local `YYYY-MM-DD` (sin hora, para comparar por día). */
export function diaLocal(fecha: Date): string {
	const mm = String(fecha.getMonth() + 1).padStart(2, '0');
	const dd = String(fecha.getDate()).padStart(2, '0');
	return `${fecha.getFullYear()}-${mm}-${dd}`;
}

/** Estudiantes distintos con nota. El BE omite a quien no tiene nota, así que no se compara con `null`. */
export function contarCalificados(cal: CalificacionConNotasDto): number {
	return new Set(cal.notas.map((n) => n.estudianteId)).size;
}

/** «Vencida» es por estudiante y la decide el BE (INV-C12): acá solo Atrasada / Pendiente / Completa. */
export function estadoEvaluacion(cal: CalificacionConNotasDto, totalEstudiantes: number, hoy: string): EvaluacionEstado | null {
	if (totalEstudiantes <= 0) return null;
	if (contarCalificados(cal) >= totalEstudiantes) return 'completa';
	// La fecha llega con hora desde el BE: se compara por día, no por instante.
	return cal.fechaEvaluacion.slice(0, 10) < hoy ? 'atrasada' : 'pendiente';
}

export interface ConteoEstados {
	todas: number;
	atrasada: number;
	pendiente: number;
	completa: number;
}

export function contarPorEstado(cals: readonly CalificacionConNotasDto[], totalEstudiantes: number, hoy: string): ConteoEstados {
	const conteo: ConteoEstados = { todas: cals.length, atrasada: 0, pendiente: 0, completa: 0 };
	for (const cal of cals) {
		const estado = estadoEvaluacion(cal, totalEstudiantes, hoy);
		if (estado) conteo[estado]++;
	}
	return conteo;
}

export function coincideFiltro(estado: EvaluacionEstado | null, filtro: FiltroEvaluacion): boolean {
	return filtro === 'todas' || estado === filtro;
}

/** Suma de los pesos mostrados en una semana, en % entero. Solo presentación: el peso total del curso lo da el servidor. */
export function pesoSemanaPercent(cals: readonly CalificacionConNotasDto[]): number {
	return Math.round(cals.reduce((acc, c) => acc + c.peso, 0) * 100);
}

/** Fracción 0–1 del servidor a % entero. */
export function fraccionAPercent(fraccion: number): number {
	return Math.round(fraccion * 100);
}
