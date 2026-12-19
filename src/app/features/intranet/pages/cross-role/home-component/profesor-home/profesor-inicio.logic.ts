// #region Imports
import { EDU_ATTENDANCE_STATUS } from '@edu-ui';
import type { EduStatusDescriptor, EduStatusTone } from '@edu-ui';

import type { AsistenciaDetalle, CalificacionPendienteDto, EstadisticasAsistenciaDia } from '@data/models';
import type { HorarioProfesorDto } from '@features/intranet/pages/profesor/models';
// #endregion

// #region Types
export type MomentoClase = 'en_curso' | 'proxima' | 'terminada';

export interface ClaseProfesor {
	readonly horarioId: number;
	readonly horaInicio: string;
	readonly horaFin: string;
	readonly cursoId: number | null;
	readonly salonId: number | null;
	readonly cursoNombre: string;
	readonly salonNombre: string;
	/** Grado y sección que dice el servidor; si el servidor aún no lo envía, el nombre del salón. */
	readonly gradoSeccion: string;
	/** «Termina en N min» / «Empieza en N min» a partir de los minutos del servidor; `null` si no los envía. */
	readonly tiempoRestante: string | null;
	readonly momento: MomentoClase;
	readonly estado: EduStatusDescriptor;
}

export interface ClaseDestacada {
	readonly clase: ClaseProfesor;
	/** `en_curso` = «Ahora»; `proxima` = «Siguiente». */
	readonly titulo: 'Ahora' | 'Siguiente';
}

export interface MarcacionPropia {
	readonly estado: EduStatusDescriptor;
	readonly entrada: string | null;
	readonly salida: string | null;
}

export interface FilaReparto {
	readonly clave: 'asistio' | 'tardanza' | 'falta' | 'justificada' | 'sinMarcar';
	readonly label: string;
	readonly cantidad: number;
	readonly tone: EduStatusTone;
}

/** Tramo de la dona: longitud sobre un perímetro de 100 y desplazamiento acumulado (solo geometría). */
export interface SegmentoDona {
	readonly clave: FilaReparto['clave'];
	readonly tone: EduStatusTone;
	readonly largo: number;
	readonly desplazamiento: number;
}

export interface RepartoSalon {
	readonly total: number;
	readonly sinMarcar: number;
	/** Presentes y porcentaje tal como los entrega el servidor; `null` si no vienen (servidor viejo o salón vacío). */
	readonly presentes: number | null;
	readonly porcentaje: number | null;
	readonly segmentos: readonly SegmentoDona[];
	readonly filas: readonly FilaReparto[];
	/** Frase que resume el estado del día sin recalcular porcentajes (INV-C19). */
	readonly resumen: string;
}

export interface PendienteVista {
	readonly key: string;
	readonly titulo: string;
	readonly cursoNombre: string;
	readonly sinNota: number;
	readonly sinNotaTexto: string;
	readonly cursoId: number | null;
	readonly salonId: number | null;
	readonly horarioId: number;
	readonly evaluacionId: number;
}
// #endregion

// #region Saludo
function tituloCase(palabra: string): string {
	return palabra.charAt(0).toLocaleUpperCase('es-PE') + palabra.slice(1).toLocaleLowerCase('es-PE');
}

/**
 * Nombre de pila desde «APELLIDO APELLIDO NOMBRE(S)» (así llega `nombreCompleto` en la sesión): con 3 o más palabras,
 * la tercera; con 2, la última; con 1, esa. Vacío si no hay nombre.
 */
export function nombreDePila(nombreCompleto: string | null | undefined): string {
	const palabras = (nombreCompleto ?? '').trim().split(/\s+/).filter(Boolean);
	if (palabras.length === 0) return '';
	return tituloCase(palabras.length >= 3 ? palabras[2] : palabras[palabras.length - 1]);
}
// #endregion

// #region Clases de hoy
const MOMENTOS: Readonly<Record<MomentoClase, EduStatusDescriptor>> = {
	en_curso: { label: 'En curso', tone: 'success' },
	proxima: { label: 'Próxima', tone: 'info' },
	terminada: { label: 'Terminada', tone: 'neutral' },
};

function esMomento(valor: string | undefined): valor is MomentoClase {
	return valor === 'en_curso' || valor === 'proxima' || valor === 'terminada';
}

/** `true` si el servidor desplegado aún no dice en qué momento está cada clase: no se puede afirmar «sin clases». */
export function faltaMomentoDelServidor(horarios: readonly HorarioProfesorDto[]): boolean {
	return horarios.length > 0 && horarios.every((h) => h.salaAbierta === undefined);
}

function textoMinutos(minutos: number): string {
	if (minutos < 60) return `${minutos} min`;
	const horas = Math.floor(minutos / 60);
	const resto = minutos % 60;
	return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

function tiempoRestante(h: HorarioProfesorDto): string | null {
	if (h.momentoHoy === 'en_curso' && h.minutosParaFin !== undefined) return `Termina en ${textoMinutos(h.minutosParaFin)}`;
	if (h.momentoHoy === 'proxima' && h.minutosParaInicio !== undefined) return `Empieza en ${textoMinutos(h.minutosParaInicio)}`;
	return null;
}

/** Qué clases son de hoy y en qué momento están lo decide el servidor (`momentoHoy`); aquí solo se ordenan. */
export function clasesDeHoy(horarios: readonly HorarioProfesorDto[]): ClaseProfesor[] {
	return horarios
		.flatMap((h) => {
			if (!esMomento(h.momentoHoy)) return [];
			return [
				{
					horarioId: h.id,
					horaInicio: h.horaInicio,
					horaFin: h.horaFin,
					cursoId: h.cursoId ?? null,
					salonId: h.salonId ?? null,
					cursoNombre: h.cursoNombre,
					salonNombre: h.salonDescripcion,
					gradoSeccion: h.gradoSeccionDescripcion ?? h.salonDescripcion,
					tiempoRestante: tiempoRestante(h),
					momento: h.momentoHoy,
					estado: MOMENTOS[h.momentoHoy],
				},
			];
		})
		.sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
}

/** La clase en curso o, si no hay, la primera próxima; `null` si hoy no queda ninguna. */
export function claseDestacada(clases: readonly ClaseProfesor[]): ClaseDestacada | null {
	const enCurso = clases.find((c) => c.momento === 'en_curso');
	if (enCurso) return { clase: enCurso, titulo: 'Ahora' };
	const proxima = clases.find((c) => c.momento === 'proxima');
	return proxima ? { clase: proxima, titulo: 'Siguiente' } : null;
}

/** Tomar asistencia solo es posible con curso y salón; sin ellos no hay destino. */
export function enlaceAsistencia(clase: ClaseProfesor): string[] | null {
	if (!clase.cursoId || !clase.salonId) return null;
	return ['/intranet/profesor/cursos', String(clase.cursoId), String(clase.salonId), 'asistencia'];
}

export function enlaceCurso(clase: ClaseProfesor): string[] | null {
	if (!clase.cursoId || !clase.salonId) return null;
	return ['/intranet/profesor/cursos', String(clase.cursoId), String(clase.salonId)];
}
// #endregion

// #region Marcación propia
const POR_CODIGO: Readonly<Record<string, EduStatusDescriptor>> = {
	A: EDU_ATTENDANCE_STATUS.present,
	T: EDU_ATTENDANCE_STATUS.late,
	F: EDU_ATTENDANCE_STATUS.absent,
	J: EDU_ATTENDANCE_STATUS.justified,
	'-': { label: 'Pendiente', tone: 'neutral' },
};

/** Estado de la marcación del profesor hoy; la marcación es biométrica, no se registra desde la web. */
export function marcacionPropia(detalle: AsistenciaDetalle | null): MarcacionPropia {
	if (!detalle) return { estado: EDU_ATTENDANCE_STATUS.unregistered, entrada: null, salida: null };
	return {
		estado: POR_CODIGO[detalle.estadoCodigo] ?? EDU_ATTENDANCE_STATUS.unregistered,
		entrada: detalle.horaEntrada,
		salida: detalle.horaSalida,
	};
}
// #endregion

// #region Reparto del salón
function pluralizar(n: number, singular: string, plural: string): string {
	return n === 1 ? `${n} ${singular}` : `${n} ${plural}`;
}

/** Geometría de la dona: el largo de cada tramo es solo dibujo; las cifras mostradas vienen del servidor. */
function segmentosDona(filas: readonly FilaReparto[], total: number): SegmentoDona[] {
	if (total <= 0) return [];
	let acumulado = 0;
	return filas
		.filter((f) => f.clave !== 'sinMarcar' && f.cantidad > 0)
		.map((f) => {
			const largo = (f.cantidad / total) * 100;
			const segmento: SegmentoDona = { clave: f.clave, tone: f.tone, largo, desplazamiento: 0 - acumulado };
			acumulado += largo;
			return segmento;
		});
}

/** Lo que entrega el servidor tal cual; el cliente no suma presentes ni calcula porcentajes. */
export function repartoSalon(stats: EstadisticasAsistenciaDia): RepartoSalon {
	const filas: FilaReparto[] = [
		{ clave: 'asistio', label: 'Asistió', cantidad: stats.asistio, tone: EDU_ATTENDANCE_STATUS.present.tone },
		{ clave: 'tardanza', label: 'Tardanza', cantidad: stats.tardanza, tone: EDU_ATTENDANCE_STATUS.late.tone },
		{ clave: 'falta', label: 'Falta', cantidad: stats.falta, tone: EDU_ATTENDANCE_STATUS.absent.tone },
		{ clave: 'justificada', label: 'Justificada', cantidad: stats.justificado, tone: EDU_ATTENDANCE_STATUS.justified.tone },
		{ clave: 'sinMarcar', label: 'Sin marcar', cantidad: stats.pendiente, tone: 'neutral' },
	];
	let resumen: string;
	if (stats.total === 0) resumen = 'Este salón no tiene estudiantes.';
	else if (stats.pendiente > 0)
		resumen = `${pluralizar(stats.pendiente, 'estudiante sin marcar', 'estudiantes sin marcar')} de ${stats.total}.`;
	else resumen = `Los ${stats.total} estudiantes ya tienen su asistencia registrada.`;
	return {
		total: stats.total,
		sinMarcar: stats.pendiente,
		presentes: stats.presentes ?? null,
		porcentaje: stats.porcentajePresentes ?? null,
		segmentos: segmentosDona(filas, stats.total),
		filas,
		resumen,
	};
}
// #endregion

// #region Calificaciones pendientes
export const MAX_PENDIENTES = 5;

export function pendientesVista(items: readonly CalificacionPendienteDto[]): PendienteVista[] {
	return items.map((e) => ({
		key: `calificacion-${e.calificacionId}`,
		titulo: e.titulo,
		cursoNombre: e.cursoNombre,
		sinNota: e.sinNota,
		sinNotaTexto: `${e.sinNota} sin nota`,
		cursoId: e.cursoId ?? null,
		salonId: e.salonId ?? null,
		horarioId: e.horarioId,
		evaluacionId: e.calificacionId,
	}));
}

/** Calificaciones del curso/salón; `null` si falta alguno (ítem no navegable). */
export function enlaceCalificaciones(p: PendienteVista): string[] | null {
	if (!p.cursoId || !p.salonId) return null;
	return ['/intranet/profesor/cursos', String(p.cursoId), String(p.salonId), 'calificaciones'];
}
// #endregion
