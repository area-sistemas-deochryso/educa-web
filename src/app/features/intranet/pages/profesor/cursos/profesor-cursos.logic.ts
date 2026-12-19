// #region Imports
import type { CursoHubPairGroup } from '@intranet-shared/helpers';
import type { HorarioProfesorDto } from '../models';
// #endregion

// #region Types
/** Las cuatro cifras de la cabecera: son conteos de la lista de horarios, no medidas del servidor. */
export interface ResumenCursos {
	readonly cursos: number;
	readonly clasesPorSemana: number;
	readonly estudiantes: number;
	readonly clasesSinContenido: number;
}

/** Filtro «Ver por día»: `null` = todos. */
export type DiaFiltro = number | null;

export interface OpcionDia {
	readonly dia: DiaFiltro;
	readonly etiqueta: string;
	/** Cursos (pares curso-salón) con clase ese día. */
	readonly cantidad: number;
	/** El servidor dice que hay clase hoy ese día (`momentoHoy`); nunca el reloj del navegador. */
	readonly esHoy: boolean;
}
// #endregion

/** El servidor dice si la clase es hoy (`tieneClaseHoy`); `momentoHoy` cubre respuestas que aún no lo traen. */
function esDeHoy(h: HorarioProfesorDto): boolean {
	return h.tieneClaseHoy ?? h.momentoHoy !== undefined;
}

function claveDePar(h: HorarioProfesorDto): string {
	return `${h.cursoId}-${h.salonId}`;
}

// #region Resumen
/** Estudiantes: suma por salón distinto, para no contar dos veces al mismo salón que comparte varios cursos. */
export function resumenCursos(horarios: readonly HorarioProfesorDto[]): ResumenCursos {
	const porSalon = new Map<number, number>();
	for (const h of horarios) porSalon.set(h.salonId, h.cantidadEstudiantes);
	return {
		cursos: new Set(horarios.map(claveDePar)).size,
		clasesPorSemana: horarios.length,
		estudiantes: [...porSalon.values()].reduce((suma, n) => suma + n, 0),
		clasesSinContenido: horarios.filter((h) => !h.contenidoResumen).length,
	};
}
// #endregion

// #region Avance de la tarjeta
export interface ProgresoPar {
	readonly hecho: number;
	readonly total: number;
	readonly porcentaje: number;
}

/** Semanas con material del curso: la franja más avanzada del par; `null` si ninguna franja trae resumen del servidor. */
export function progresoPar(group: CursoHubPairGroup): ProgresoPar | null {
	const resumenes = group.slots.flatMap((s) => (s.contenidoResumen ? [s.contenidoResumen] : []));
	if (resumenes.length === 0) return null;
	const mejor = resumenes.reduce((a, b) => (b.semanasConMaterial > a.semanasConMaterial ? b : a));
	const { semanasConMaterial: hecho, numeroSemanas: total } = mejor;
	return { hecho, total, porcentaje: total > 0 ? Math.min(100, (hecho / total) * 100) : 0 };
}
// #endregion

// #region Filtro por día
/** «Todos» primero y después un día por cada día con clases, en orden de semana. */
export function opcionesDia(horarios: readonly HorarioProfesorDto[]): OpcionDia[] {
	const dias = new Map<number, string>();
	for (const h of horarios) if (!dias.has(h.diaSemana)) dias.set(h.diaSemana, h.diaSemanaDescripcion);
	const todos: OpcionDia = {
		dia: null,
		etiqueta: 'Todos',
		cantidad: new Set(horarios.map(claveDePar)).size,
		esHoy: false,
	};
	const porDia = [...dias]
		.sort(([a], [b]) => a - b)
		.map(([dia, etiqueta]) => ({
			dia,
			etiqueta,
			cantidad: new Set(horarios.filter((h) => h.diaSemana === dia).map(claveDePar)).size,
			esHoy: horarios.some((h) => h.diaSemana === dia && esDeHoy(h)),
		}));
	return [todos, ...porDia];
}

/** Con un día elegido: solo los cursos con clase ese día, en orden de hora de esa clase. */
export function filtrarPorDia(grupos: readonly CursoHubPairGroup[], dia: DiaFiltro): CursoHubPairGroup[] {
	if (dia === null) return [...grupos];
	const inicioDelDia = (g: CursoHubPairGroup): string =>
		g.slots
			.filter((s) => s.diaSemana === dia)
			.map((s) => s.horaInicio)
			.sort()[0] ?? '';
	return grupos
		.filter((g) => g.slots.some((s) => s.diaSemana === dia))
		.sort((a, b) => inicioDelDia(a).localeCompare(inicioDelDia(b)));
}

export function textoMostrando(mostrados: number, total: number, dia: DiaFiltro): string {
	if (dia === null) return mostrados === 1 ? 'Mostrando el curso' : `Mostrando los ${mostrados} cursos`;
	return `Mostrando ${mostrados} de ${total} ${total === 1 ? 'curso' : 'cursos'}, en orden de hora`;
}
// #endregion

// #region Horario semanal
export interface BloqueSemana {
	readonly horario: HorarioProfesorDto;
	/** Minutos desde el inicio de la rejilla. */
	readonly desdeMin: number;
	readonly duracionMin: number;
}

export interface DiaSemana {
	readonly dia: number;
	readonly etiqueta: string;
	readonly esHoy: boolean;
	readonly bloques: readonly BloqueSemana[];
}

export interface RejillaSemana {
	/** Horas enteras que cubre la rejilla, de la primera clase a la última. */
	readonly horas: readonly number[];
	readonly dias: readonly DiaSemana[];
}

export function aMinutos(hora: string): number {
	const [h, m] = hora.split(':');
	return Number(h) * 60 + Number(m ?? 0);
}

/** Un día por cada día con clases; las horas de la rejilla salen de las clases, no de un rango fijo. */
export function rejillaSemana(horarios: readonly HorarioProfesorDto[]): RejillaSemana {
	if (horarios.length === 0) return { horas: [], dias: [] };
	const primera = Math.floor(Math.min(...horarios.map((h) => aMinutos(h.horaInicio))) / 60);
	const ultima = Math.ceil(Math.max(...horarios.map((h) => aMinutos(h.horaFin))) / 60);
	const horas = Array.from({ length: Math.max(ultima - primera, 1) }, (_, i) => primera + i);
	const dias = opcionesDia(horarios)
		.filter((o): o is OpcionDia & { dia: number } => o.dia !== null)
		.map((o) => ({
			dia: o.dia,
			etiqueta: o.etiqueta,
			esHoy: o.esHoy,
			bloques: horarios
				.filter((h) => h.diaSemana === o.dia)
				.sort((a, b) => aMinutos(a.horaInicio) - aMinutos(b.horaInicio))
				.map((h) => ({
					horario: h,
					desdeMin: aMinutos(h.horaInicio) - primera * 60,
					duracionMin: Math.max(aMinutos(h.horaFin) - aMinutos(h.horaInicio), 15),
				})),
		}));
	return { horas, dias };
}
// #endregion
