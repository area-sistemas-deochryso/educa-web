/**
 * Asistencia Models - Interfaces que coinciden con el backend educa.API
 * Basado en DTOs/AsistenciaConsultaDto.cs
 */
// * Attendance DTOs used by asistencia services.

// Response de una asistencia individual (AsistenciaDetalleDto)
export interface AsistenciaDetalle {
	asistenciaId: number;
	fecha: string;
	sede: string;
	horaEntrada: string | null;
	horaSalida: string | null;
	estado: 'Completa' | 'Incompleta';
	observacion: string | null;
	/** Discriminador polimórfico: umbral de asistencia correcto por tipo de persona (INV-C01). */
	tipoPersona: TipoPersona;

	// Estados calculados (agregados para mover lógica al backend)
	estadoCodigo: AttendanceStatus;
	estadoDescripcion: string;
	puedeJustificar: boolean;
	esJustificado: boolean;

	// Estados separados para tablas de ingreso/salida
	estadoIngreso: AttendanceStatus;
	estadoSalida: AttendanceStatus;
}

// Conteo de estados por tipo (ingreso o salida) para un mes (ConteoEstadosDto)
export interface ConteoEstados {
	asistio: number;
	tardanza: number;
	falta: number;
	justificado: number;
	pendiente: number;
}

// Conteos mensuales separados por ingreso y salida (ConteoEstadosMensualDto)
export interface ConteoEstadosMensual {
	ingresos: ConteoEstados;
	salidas: ConteoEstados;
}

// Cifra de asistencia diaria calculada por el servidor (ResumenAsistenciaDiariaDto) — INV-C19.
// El cliente solo la pinta: ninguna pantalla recalcula el porcentaje.
export interface ResumenAsistenciaDiaria {
	presentes: number;
	tardanzas: number;
	faltas: number;
	justificados: number;
	diasExigibles: number;
	/** Entero 0-100; `null` = «Sin registros» (sin base de cálculo). Nunca 0 % ni 100 % por falta de base. */
	porcentaje: number | null;
}

// Resumen de asistencias (ResumenAsistenciaDto)
// Response del endpoint GET /api/ConsultaAsistencia/estudiante/mis-asistencias
export interface ResumenAsistencia {
	/** @deprecated Campo legado: la fuente de la cifra es `resumen` (INV-C19). */
	totalDias: number;
	/** @deprecated Campo legado: la fuente de la cifra es `resumen` (INV-C19). */
	diasAsistidos: number;
	/** @deprecated Campo legado: la fuente de la cifra es `resumen` (INV-C19). */
	faltas: number;
	/** @deprecated Campo legado: la fuente de la cifra es `resumen` (INV-C19). */
	tardanzas: number;
	/** @deprecated Espejo de `resumen.porcentaje` pero vale 0 cuando es `null`: no distingue «Sin registros». */
	porcentajeAsistencia: number;
	/** Cifra del servidor (INV-C19). Ausente si el BE desplegado aún no la entrega. */
	resumen?: ResumenAsistenciaDiaria | null;
	detalle: AsistenciaDetalle[];
	conteoEstados: ConteoEstadosMensual;
	// Plan 27 · INV-C11: GRA_Orden del salón activo; null si no tiene salón.
	// El FE lo compara contra UMBRAL_GRADO_ASISTENCIA_DIARIA para decidir
	// si muestra el mensaje "este alumno aún no usa asistencia biométrica".
	graOrden?: number | null;
	// Feriados del rango consultado (fechas ISO). Un día hábil pasado sin registro es F salvo feriado.
	feriados?: string[];
}

// Hijo del apoderado (HijoApoderadoDto)
export interface HijoApoderado {
	estudianteId: number;
	dni: string;
	nombreCompleto: string;
	grado: string;
	seccion: string;
	relacion: string;
	// Plan 27 · INV-C11: GRA_Orden del salón activo; null si no tiene salón.
	graOrden?: number | null;
}

// Estudiante con asistencias (EstudianteAsistenciaDto) - Para profesor
export interface EstudianteAsistencia {
	estudianteId: number;
	dni: string;
	nombreCompleto: string;
	grado: string;
	seccion: string;
	asistencias: AsistenciaDetalle[];
	// Feriados del rango consultado (fechas ISO).
	feriados?: string[];
	/** Cifra del mes (INV-C19). Ausente si el BE desplegado es anterior. */
	resumen?: ResumenAsistenciaDiaria | null;
}

/** Revisión del día de un salón (`INV-AD10`). El FE pinta estos campos, no recalcula la regla. */
export interface RevisionDiaSalon {
	salonId: number;
	nombreSalon: string;
	totalEstudiantes: number;
	sinRegistro: number;
	// Reparto del día por estado; suman `totalEstudiantes`.
	presentes: number;
	tardanzas: number;
	faltas: number;
	justificados: number;
	pendientes: number;
	cerrado: boolean;
	cerradoPor?: string | null;
	cerradoEn?: string | null;
	puedeCerrar: boolean;
	codigoNoCierre?: string | null;
	motivoNoCierre?: string | null;
	puedeReabrir: boolean;
	requiereObservacion: boolean;
}

export interface RevisionDiaEstado {
	fecha: string;
	salonesSinCerrar: number;
	/** Cómo se lee ese día un estudiante sin ninguna marcación: `F` o `-` (`INV-C15`). */
	estadoSinRegistro: 'F' | '-';
	salones: RevisionDiaSalon[];
}

// Estudiante en lista de asistencia (EstudianteSalonDto)
export interface EstudianteAsistenciaItem {
	estudianteId: number;
	dni: string;
	nombreCompleto: string;
}

// Salón del profesor (SalonProfesorDto)
export interface SalonProfesor {
	salonId: number;
	grado: string;
	gradoCodigo: string;
	graOrden: number | null;
	seccion: string;
	nombreSalon: string;
	anio: number;
	esTutor: boolean;
	totalEstudiantes: number;
	estudiantes: EstudianteAsistenciaItem[];
}

// Estados de asistencia para la UI
// A = Asistió (ingreso +50min), T = Tardanza (+50min a +2h), F = Falta (después de +2h)
// J = Justificado, - = Pendiente, X = Antes del registro
export type AttendanceStatus = 'A' | 'T' | 'F' | 'J' | '-' | 'X';

// #region Tipo de persona (Plan 21 Chat 3)

/**
 * Discriminador polimórfico de `AsistenciaPersona` (backend):
 * 'E' = Estudiante, 'P' = Profesor, 'A' = Asistente Administrativo (Plan 28).
 */
export const TIPO_PERSONA = ['E', 'P', 'A', 'C', 'M', 'D', 'N'] as const;
export type TipoPersona = (typeof TIPO_PERSONA)[number];

// #endregion
// #region DTO Profesor (Plan 21 Chat 2 backend)

/**
 * Espejo frontend de `AsistenciaProfesorDto` (backend).
 * Vista de un profesor con sus asistencias en un rango dado.
 */
export interface AsistenciaProfesorDto {
	profesorId: number;
	dni: string;
	nombreCompleto: string;
	sede: string;
	sedeId: number;
	tipoPersona: TipoPersona;
	asistencias: AsistenciaDetalle[];
	// Feriados del rango consultado (fechas ISO).
	feriados?: string[];
}
// #endregion

// #region DTO Asistente Administrativo (Plan 28 Chat 4 backend)

/**
 * Espejo frontend de `AsistenciaAsistenteAdminDto` (backend).
 * Vista de un Asistente Administrativo con sus asistencias en un rango dado.
 */
export interface AsistenciaAsistenteAdminDto {
	asistenteAdminId: number;
	dni: string;
	nombreCompleto: string;
	sede: string;
	sedeId: number;
	tipoPersona: TipoPersona;
	asistencias: AsistenciaDetalle[];
	// Feriados del rango consultado (fechas ISO).
	feriados?: string[];
}
/**
 * Generic staff daily attendance response (C/M/D roles).
 * GET /api/ConsultaAsistencia/director/staff-asistencia-dia?tipoPersona={C|M|D}
 */
export interface AsistenciaDiaStaffConEstadisticas {
	staff: AsistenciaAsistenteAdminDto[];
	estadisticas: EstadisticasAsistenciaDia;
}

// #endregion

// Director: Estadísticas del día
export interface EstadisticasDia {
	fecha: string;
	totalEstudiantes: number;
	conEntrada: number;
	asistenciasCompletas: number;
	faltas: number;
	porcentajeAsistencia: number;
}

// Director: Dashboard enriquecido (endpoint /director/dashboard)
export interface DashboardDirectorDia {
	fecha: string;
	totalEstudiantes: number;
	conEntrada: number;
	asistenciasCompletas: number;
	faltas: number;
	porcentajeAsistencia: number;
	totalSalones: number;
	salonesConRegistro: number;
	salonesSinRegistro: number;
}

// Director: Grado disponible para filtro
export interface GradoSeccion {
	grado: string;
	gradoCodigo: string;
	seccion: string;
	graOrden: number;
}

// Director: Profesor de la sede
export interface ProfesorSede {
	profesorId: number;
	dni: string;
	nombreCompleto: string;
	salones: string[];
}

// Estados válidos de asistencia para leyenda
export interface EstadoAsistencia {
	codigo: AttendanceStatus;
	descripcion: string;
}

// #region Estadísticas de asistencia del día

/**
 * Estadísticas de asistencia calculadas en el backend
 * Contiene los contadores de cada estado de asistencia
 */
export interface EstadisticasAsistenciaDia {
	total: number;
	asistio: number;
	tardanza: number;
	falta: number;
	justificado: number;
	pendiente: number;
	/** Server: asistió + tardanza. The client never sums it (INV-C19). */
	presentes?: number;
	/** Server: whole-number percent of present students. Absent when `total` is 0. */
	porcentajePresentes?: number;
}

/**
 * Estadísticas de leyenda a partir de los conteos de una tabla Ingresos/Salidas.
 * A diferencia de `computeStatsFromAsistencias` (solo cuenta registros existentes), los conteos de la
 * tabla incluyen los días hábiles pasados sin registro como F (INV-C15), así la leyenda cuadra con la tabla.
 */
export function computeStatsFromTableCounts(counts: {
	A: number;
	T: number;
	F: number;
	J: number;
	'-': number;
}): EstadisticasAsistenciaDia {
	const { A, T, F, J, '-': pendiente } = counts;
	return {
		total: A + T + F + J + pendiente,
		asistio: A,
		tardanza: T,
		falta: F,
		justificado: J,
		pendiente,
	};
}

export function computeStatsFromAsistencias(
	asistencias: AsistenciaDetalle[],
	field: 'estadoCodigo' | 'estadoIngreso' | 'estadoSalida' = 'estadoCodigo',
): EstadisticasAsistenciaDia {
	let asistio = 0, tardanza = 0, falta = 0, justificado = 0, pendiente = 0;
	for (const a of asistencias) {
		switch (a[field]) {
			case 'A': asistio++; break;
			case 'T': tardanza++; break;
			case 'F': falta++; break;
			case 'J': justificado++; break;
			case '-': pendiente++; break;
		}
	}
	return { total: asistencias.length, asistio, tardanza, falta, justificado, pendiente };
}

/**
 * Respuesta del endpoint de asistencia del día con estadísticas incluidas
 * GET /api/ConsultaAsistencia/profesor/asistencia-dia
 * GET /api/ConsultaAsistencia/director/asistencia-dia
 */
export interface AsistenciaDiaConEstadisticas {
	estudiantes: EstudianteAsistencia[];
	estadisticas: EstadisticasAsistenciaDia;
}

/**
 * Respuesta del endpoint de asistencia del día de profesores (Plan 21 Chat 7)
 * GET /api/ConsultaAsistencia/director/profesores-asistencia-dia
 */
export interface AsistenciaDiaProfesoresConEstadisticas {
	profesores: AsistenciaProfesorDto[];
	estadisticas: EstadisticasAsistenciaDia;
}

/**
 * Respuesta del endpoint de asistencia del día de Asistentes Administrativos (Plan 28 Chat 3d).
 * GET /api/ConsultaAsistencia/director/asistentes-admin-asistencia-dia
 */
export interface AsistenciaDiaAsistentesAdminConEstadisticas {
	asistentesAdmin: AsistenciaAsistenteAdminDto[];
	estadisticas: EstadisticasAsistenciaDia;
}
// #endregion

// #region Persona polimórfica para day-list compartido (Plan 21 Chat 7)

/**
 * Representación polimórfica de una persona (estudiante o profesor) con sus asistencias.
 * Consumida por `AttendancePersonaDayListComponent`, que es la variante genérica
 * del `AttendanceDayListComponent` legacy (ligado a `EstudianteAsistencia`).
 *
 * El caller adapta desde el shape específico:
 * - `EstudianteAsistencia` (estudiantes): `{ personaId: estudianteId, tipoPersona: 'E', ... }`
 * - `AsistenciaProfesorDto` (profesores): `{ personaId: profesorId, tipoPersona: 'P', ... }`
 */
export interface PersonaAsistencia {
	personaId: number;
	tipoPersona: TipoPersona;
	dni: string;
	nombreCompleto: string;
	asistencias: AsistenciaDetalle[];
}

/** Adapter: profesor → persona (preserva tipoPersona='P'). */
export function profesorToPersonaAsistencia(profesor: AsistenciaProfesorDto): PersonaAsistencia {
	return {
		personaId: profesor.profesorId,
		tipoPersona: profesor.tipoPersona,
		dni: profesor.dni,
		nombreCompleto: profesor.nombreCompleto,
		asistencias: profesor.asistencias,
	};
}

/** Adapter: asistente administrativo → persona (preserva tipoPersona='A'). */
export function asistenteAdminToPersonaAsistencia(
	aa: AsistenciaAsistenteAdminDto,
): PersonaAsistencia {
	return {
		personaId: aa.asistenteAdminId,
		tipoPersona: aa.tipoPersona,
		dni: aa.dni,
		nombreCompleto: aa.nombreCompleto,
		asistencias: aa.asistencias,
	};
}

// #endregion

// #region Multi-rol stats

export interface EstadisticasRol {
	tipoPersona: TipoPersona;
	total: number;
	conEntrada: number;
	completas: number;
	tardanza: number;
	faltas: number;
	porcentaje: number;
}

export interface EstadisticasMultiRolDia {
	fecha: string;
	roles: EstadisticasRol[];
	totalSalones?: number | null;
	salonesConRegistro?: number | null;
}

// #endregion

// #region Solicitud de justificación de inasistencia
export type EstadoSolicitudJustificacion = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';

/**
 * Consumida tanto por el autoservicio del estudiante como por la bandeja
 * de aprobación (Profesor + roles administrativos) — vive en `data/models`
 * porque no es exclusiva de ninguna página.
 */
export interface SolicitudJustificacionAsistenciaDto {
	id: number;
	asistenciaCursoId: number;
	horarioId: number;
	cursoNombre: string;
	salonDescripcion: string;
	fecha: string;
	estudianteId: number;
	estudianteNombre: string;
	estado: EstadoSolicitudJustificacion;
	comentario: string | null;
	documentoUrl: string | null;
	documentoNombre: string | null;
	motivoRechazo: string | null;
	resueltoPorRol: string | null;
	fechaResolucion: string | null;
	fechaSolicitud: string;
}
// #endregion
