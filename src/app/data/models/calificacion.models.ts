import type { ConfiguracionCalificacionListDto } from './classroom.models';

// #region Types
export const TIPOS_EVALUACION = [
  'Tarea',
  'Examen',
  'Exposicion',
  'Participacion',
  'Otro',
] as const;

export type TipoEvaluacion = (typeof TIPOS_EVALUACION)[number];

// El valor sin tilde es el contrato con el BE (`ValidarTipoEvaluacion`); la tilde vive solo en el label.
export const TIPO_EVALUACION_LABEL: Record<TipoEvaluacion, string> = {
  Tarea: 'Tarea',
  Examen: 'Examen',
  Exposicion: 'Exposición',
  Participacion: 'Participación',
  Otro: 'Otro',
};

export function tipoEvaluacionLabel(tipo: string): string {
  return TIPO_EVALUACION_LABEL[tipo as TipoEvaluacion] ?? tipo;
}
// #endregion

// #region Response DTOs compartidos
// Estos DTOs son usados por múltiples features (profesor, salones)
// y por eso viven en la capa de datos compartida.

export interface CalificacionDto {
  id: number;
  cursoContenidoId: number;
  tareaId: number | null;
  semanaId: number;
  numeroSemana: number;
  titulo: string;
  peso: number;
  fechaEvaluacion: string;
  tipo: TipoEvaluacion;
  esGrupal: boolean;
  estado: boolean;
}

export interface PeriodoCalificacionDto {
  id: number;
  nombre: string;
  orden: number;
  semanaInicio: number;
  semanaFin: number;
}

export interface PromedioDto {
  periodo: string;
  promedio: number | null;
}

export interface NotaResumenDto {
  calificacionId: number;
  nota: number | null;
}

export interface EstudianteNotasResumenDto {
  estudianteId: number;
  dni: string;
  nombreCompleto: string;
  notas: NotaResumenDto[];
  promedios: PromedioDto[];
  /** Promedio general del estudiante en el curso. Lo calcula el BE; ausente en un BE anterior. */
  promedioGeneral?: number | null;
  /** Cantidad de evaluaciones del curso con nota del estudiante. Lo calcula el BE; ausente en un BE anterior. */
  evaluacionesCalificadas?: number;
  /** % del curso con nota (0-100, entero). Lo calcula el BE; ausente en un BE anterior. */
  coberturaEvaluada?: number;
}

export interface SalonNotasResumenDto {
  salonId: number;
  cursoNombre: string;
  evaluaciones: CalificacionDto[];
  periodos: PeriodoCalificacionDto[];
  estudiantes: EstudianteNotasResumenDto[];
  /** Suma de los pesos de las evaluaciones, en fracción 0-1. Lo calcula el BE; ausente en un BE anterior. */
  pesoTotalEvaluaciones?: number;
  /** Misma suma en porcentaje 0-100 (lista para mostrar). Lo calcula el BE; ausente en un BE anterior. */
  pesoTotalEvaluacionesPercent?: number;
  /** Escala de calificación del salón; ausente si no hay configuración. */
  escalaCalificacion?: ConfiguracionCalificacionListDto | null;
}
// #endregion
