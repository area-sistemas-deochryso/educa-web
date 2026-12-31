import type { FichaPeriodo, FichaFirmaEstado } from './pagos-ficha.models';

// #region Fichas de alumnos (xrepo-125 F9)
export const FICHA_ALUMNO_ESTADO = {
	SinFicha: 'SIN_FICHA',
	ConFicha: 'CON_FICHA',
	Pendiente: 'PENDIENTE',
	Firmada: 'FIRMADA',
} as const;
export type FichaAlumnoEstado = (typeof FICHA_ALUMNO_ESTADO)[keyof typeof FICHA_ALUMNO_ESTADO];

/** Una fila de `GET /api/pagos/fichas/estudiantes`: el alumno y su ficha del año y periodo (`fichaId: null` = sin abrir). */
export interface FichaAlumnoItem {
	estudianteId: number;
	nombreCompleto: string;
	grado: string | null;
	sede: string | null;
	/** El BE omite las propiedades `null`: ausente = sin ficha abierta (se trata igual que `null`). */
	fichaId?: number | null;
	firmaEstado?: FichaFirmaEstado | null;
}

export interface FichaAlumnosLista {
	data: FichaAlumnoItem[];
	total: number;
	page: number;
	pageSize: number;
}

export interface FichaAlumnosFiltros {
	anio: number;
	periodo: FichaPeriodo;
	estado?: FichaAlumnoEstado | null;
	sedeId?: number | null;
	gradoId?: number | null;
	buscar?: string;
	page?: number;
	pageSize?: number;
}
// #endregion

// #region Promoción (xrepo-125 F4/F5)
/** Sede activa para elegir al promover (`GET /api/pagos/fichas/sedes`). */
export interface SedeFicha {
	id: number;
	nombre: string;
	/** Solo en `GET api/pagos/fichas/sedes`: la sede que el servidor usa por defecto (la del colegio). Ninguna si no hay una configurada. */
	esPrincipal?: boolean;
}

/** Un dato que falta para promover, con el motivo en lenguaje de pantalla (`FICHA_PROMOCION_INCOMPLETA`). */
export interface FaltantePromocion {
	campo: string;
	motivo: string;
}

/**
 * Resultado de `POST /api/pagos/fichas/{id}/promover` (`INV-PG22`). `yaPromovida`: la ficha ya tenía su estudiante y se
 * devolvió el mismo. `reactivado`: el DNI era de un estudiante inactivo y se reincorporó (no es nuevo). `esNuevo` decide
 * si el flujo de matrícula ofrece también la inscripción (`INV-PG06`). No genera cargos.
 */
export interface PromocionFichaResultado {
	fichaId: number;
	estudianteId: number;
	nombreCompleto: string;
	anio: number;
	esNuevo: boolean;
	yaPromovida: boolean;
	reactivado: boolean;
	/** Salón activo del estudiante en el año tras promover; `null`/ausente si no tiene (los cargos esperan a que tenga). */
	salonId?: number | null;
}
// #endregion
// #endregion
