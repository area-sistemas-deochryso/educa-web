import type { HorarioResponseDto, SalonAdminListDto } from '@data/models';
import { formatCantidad } from '@shared/utils';
import { type ReporteRendimientoDto, ordenarPorOutlier, tieneOutlier } from '../../admin/admin-rendimiento/models';

export type AcademicoKpiTone = 'danger' | 'warn' | 'success' | 'neutral';

export interface AcademicoKpi {
	id: 'cursos' | 'salones' | 'horarios-sin-profesor' | 'rendimiento';
	titulo: string;
	valor: string;
	subtitulo: string;
	tone: AcademicoKpiTone;
}

export interface AcademicoAtencion {
	id: 'salones-sin-horario' | 'horarios-sin-profesor' | 'rendimiento';
	texto: string;
	ruta: string;
}

/** Datos crudos del widget; `null` = la fuente no se consultó o falló (su KPI se omite). */
export interface AcademicoData {
	cursosActivos: number | null;
	salonesActivos: number | null;
	salonesSinHorario: number | null;
	horariosSinProfesor: number | null;
	cursosFueraDeRango: number | null;
	peorCurso: string | null;
}

export const EMPTY_ACADEMICO_DATA: AcademicoData = {
	cursosActivos: null,
	salonesActivos: null,
	salonesSinHorario: null,
	horariosSinProfesor: null,
	cursosFueraDeRango: null,
	peorCurso: null,
};

function plural(n: number, uno: string, varios: string): string {
	return `${formatCantidad(n)} ${n === 1 ? uno : varios}`;
}

export function activeSalones(salones: SalonAdminListDto[]): SalonAdminListDto[] {
	return salones.filter((s) => s.estado);
}

/** Salones activos que no aparecen en ningún horario activo. */
export function countSalonesSinHorario(salones: SalonAdminListDto[], horarios: HorarioResponseDto[]): number {
	const conHorario = new Set(horarios.filter((h) => h.estado).map((h) => h.salonId));
	return activeSalones(salones).filter((s) => !conHorario.has(s.id)).length;
}

/** Horarios activos sin profesor asignado. */
export function countHorariosSinProfesor(horarios: HorarioResponseDto[]): number {
	return horarios.filter((h) => h.estado && h.profesorId === null).length;
}

/** Cursos con desvío de rendimiento y el que más se alejó de su línea base. */
export function summarizePerformance(cursos: ReporteRendimientoDto[]): { fuera: number; peor: string | null } {
	const fuera = cursos.filter(tieneOutlier);
	const peor = fuera.length ? ordenarPorOutlier(fuera)[0] : null;
	return { fuera: fuera.length, peor: peor ? `${peor.cursoNombre} · ${peor.salonDescripcion}` : null };
}

export function mapKpis(d: AcademicoData): AcademicoKpi[] {
	const kpis: AcademicoKpi[] = [];
	if (d.cursosActivos !== null) {
		kpis.push({ id: 'cursos', titulo: 'Cursos activos', valor: formatCantidad(d.cursosActivos), subtitulo: 'en el catálogo', tone: 'neutral' });
	}
	if (d.salonesActivos !== null) {
		kpis.push({
			id: 'salones',
			titulo: 'Salones activos',
			valor: formatCantidad(d.salonesActivos),
			subtitulo: d.salonesSinHorario ? `${formatCantidad(d.salonesSinHorario)} sin horario` : 'del período actual',
			tone: d.salonesSinHorario ? 'warn' : 'neutral',
		});
	}
	if (d.horariosSinProfesor !== null) {
		const n = d.horariosSinProfesor;
		kpis.push({
			id: 'horarios-sin-profesor',
			titulo: 'Horarios sin asignar',
			valor: formatCantidad(n),
			subtitulo: 'sin profesor',
			tone: n > 0 ? 'warn' : 'success',
		});
	}
	if (d.cursosFueraDeRango !== null) {
		const n = d.cursosFueraDeRango;
		kpis.push({
			id: 'rendimiento',
			titulo: 'Rendimiento fuera de rango',
			valor: formatCantidad(n),
			subtitulo: n === 1 ? 'curso con desvío' : 'cursos con desvío',
			tone: n > 0 ? 'danger' : 'success',
		});
	}
	return kpis;
}

export function mapAtencion(d: AcademicoData): AcademicoAtencion[] {
	const filas: AcademicoAtencion[] = [];
	if (d.salonesSinHorario) {
		filas.push({
			id: 'salones-sin-horario',
			texto: plural(d.salonesSinHorario, 'salón activo sin horario', 'salones activos sin horario'),
			ruta: '/intranet/admin/horarios',
		});
	}
	if (d.horariosSinProfesor) {
		filas.push({
			id: 'horarios-sin-profesor',
			texto: plural(d.horariosSinProfesor, 'horario sin profesor', 'horarios sin profesor'),
			ruta: '/intranet/admin/horarios',
		});
	}
	if (d.cursosFueraDeRango) {
		const base = plural(d.cursosFueraDeRango, 'curso con rendimiento fuera de rango', 'cursos con rendimiento fuera de rango');
		filas.push({
			id: 'rendimiento',
			texto: d.peorCurso ? `${base} (mayor desvío: ${d.peorCurso})` : base,
			ruta: '/intranet/admin/rendimiento',
		});
	}
	return filas;
}
