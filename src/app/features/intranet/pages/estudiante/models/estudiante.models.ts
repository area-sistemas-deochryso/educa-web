// Re-export shared DTOs from profesor models
import type { HorarioProfesorDto } from '../../profesor/models';
export type {
	HorarioProfesorDto,
	CursoContenidoDetalleDto,
	CursoContenidoSemanaDto,
	CursoContenidoArchivoDto,
	CursoContenidoTareaDto,
	TareaArchivoDto,
	CambiarPublicacionRequest,
	CalificacionDto,
	CalificacionNotaDto,
	CalificacionConNotasDto,
	CalificacionConMiNotaDto,
	PeriodoCalificacionDto,
	EstudianteMisNotasDto,
	EstudiantePromediosDto,
	PromedioSemanaDto,
	PromedioPeriodoDto,
	GruposResumenDto,
	GrupoContenidoDto,
	GrupoEstudianteDto,
	EstudianteSinGrupoDto,
} from '../../profesor/models';
export {
	calcularPromedioPonderado,
	esNotaEditable,
	NOTA_MINIMA,
	NOTA_MAXIMA,
	TIPOS_EVALUACION,
	MESES_LIMITE_EDICION,
} from '../../profesor/models';
export type { TipoEvaluacion, VistaPromedio } from '../../profesor/models';

// #region Student file DTOs
export type { EstudianteArchivoDto } from '@data/models';

export interface RegistrarEstudianteArchivoRequest {
	nombreArchivo: string;
	urlArchivo: string;
	tipoArchivo: string | null;
	tamanoBytes: number | null;
}

// #endregion
// #region Student task file DTOs
export type { EstudianteTareaArchivoDto } from '@data/models';

export interface RegistrarEstudianteTareaArchivoRequest {
	nombreArchivo: string;
	urlArchivo: string;
	tipoArchivo: string | null;
	tamanoBytes: number | null;
}
// #endregion

// #region Salon DTOs (derived from horarios on frontend)
export interface EstudianteSalon {
	salonId: number;
	salonDescripcion: string;
	seccion: string;
	cantidadEstudiantes: number;
	cursos: EstudianteSalonCurso[];
}

export interface EstudianteSalonCurso {
	cursoId: number;
	cursoNombre: string;
	horarioId: number;
}
// #endregion

// #region Attendance DTOs (student view — own records only)
// Import for local use + re-export from canonical source (profesor models)
import type { EstadoAsistenciaCurso } from '../../profesor/models';
export type { EstadoAsistenciaCurso };
export {
	ESTADO_ASISTENCIA_LABELS,
	ESTADO_ASISTENCIA_SEVERITIES,
	ESTADO_ASISTENCIA_ICONS,
} from '../../profesor/models';

export interface MiAsistenciaCursoItemDto {
	asistenciaCursoId: number;
	fecha: string;
	estado: EstadoAsistenciaCurso;
	justificacion: string | null;
	/** `INV-AC10`: la clase fue una recuperación fuera del día de horario. Ausente en un BE anterior a P110-F5. */
	esRecuperacion?: boolean;
}

export interface MiAsistenciaCursoResumenDto {
	cursoId?: number | null;
	horarioId: number;
	cursoNombre: string;
	salonDescripcion: string;
	totalPresente: number;
	totalTarde: number;
	totalFalto: number;
	/** Faltas con justificación aprobada (INV-AC11); salen del denominador del porcentaje. */
	totalJustificadas?: number;
	/** Porcentaje del servidor (INV-AC11), entero 0-100; `null` = sin registros. No se recalcula en el cliente. */
	porcentaje?: number | null;
	totalClases: number;
	detalle: MiAsistenciaCursoItemDto[];
}

/** Estado de la asistencia de un curso del salón: cada curso carga y falla por su cuenta. */
export interface AsistenciaResumenEstado {
	status: 'loading' | 'error' | 'ok';
	data: MiAsistenciaCursoResumenDto | null;
}

// Respuesta discriminada de la resolución de curso activo: con un único horario
// activo `resumen` viene poblado (ahorra un round-trip); con 0 o varios, `horarios`
// viene poblado (mismo shape que mis-horarios) para caer al selector manual.
export interface MiAsistenciaResolucionDto {
	resumen?: MiAsistenciaCursoResumenDto;
	horarios?: HorarioProfesorDto[];
}
// #endregion

// #region Solicitud de justificación (autoservicio estudiante)
export type { SolicitudJustificacionAsistenciaDto, EstadoSolicitudJustificacion } from '@data/models';

export interface JustificarInasistenciaContext {
	asistenciaCursoId: number;
	fecha: string;
	motivoRechazoAnterior: string | null;
}
// #endregion

// #region Plazos de Inicio
/** Tarea pendiente con `fechaLimite` en los próximos 7 días (widget de Inicio). */
export interface TareaPorVencerDto {
	cursoId?: number | null;
	tareaId: number;
	titulo: string;
	cursoNombre: string;
	fechaLimite: string;
	horarioId: number;
}
// #endregion
