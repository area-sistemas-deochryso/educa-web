// #region Ficha de inscripción digital (xrepo-125 F2/F3)
// Contrato: `educa-coord/contracts/api-catalog.md` § «Ficha de inscripción digital». Solo viaja bajo `/api/pagos/fichas`
// (INV-PG21): estado civil, religión, ocupación, datos laborales y necesidad educativa especial son datos sensibles.

export const FICHA_SITUACION = {
	EnProceso: 'EN_PROCESO',
	Promovido: 'PROMOVIDO',
	Descartado: 'DESCARTADO',
} as const;
export type FichaSituacion = (typeof FICHA_SITUACION)[keyof typeof FICHA_SITUACION];

export const FICHA_DOCUMENTO_TIPO = {
	Dni: 'DNI',
	CarneExtranjeria: 'CE',
	Otro: 'OTRO',
} as const;
export type FichaDocumentoTipo = (typeof FICHA_DOCUMENTO_TIPO)[keyof typeof FICHA_DOCUMENTO_TIPO];

export const FICHA_RESPONSABLE_ROL = {
	Padre: 'PADRE',
	Madre: 'MADRE',
	Otro: 'OTRO',
} as const;
export type FichaResponsableRol = (typeof FICHA_RESPONSABLE_ROL)[keyof typeof FICHA_RESPONSABLE_ROL];

export type FichaSexo = 'M' | 'F';

/** Quién de la ficha es la persona de una advertencia o una sugerencia de hermano. */
export type FichaPersonaRol = 'PADRE' | 'MADRE' | 'RESPONSABLE';

/** Los tres bloques de persona que admiten reutilización por documento. */
export type FichaBloquePersona = 'padre' | 'madre' | 'responsable';

// #region Lectura
export interface FichaListaItem {
	id: number;
	anio: number;
	situacion: FichaSituacion;
	nombreCompleto: string;
	documentoTipo: FichaDocumentoTipo | null;
	documentoNumero: string | null;
	grado: string | null;
	padre: string | null;
	madre: string | null;
	fechaReg: string;
	/** Solo en una ficha promovida: el estudiante que nació de ella (xrepo-125 F5). */
	estudianteId?: number | null;
}

/** `GET /api/pagos/fichas`: `pageSize` máximo 100. */
export interface FichaLista {
	data: FichaListaItem[];
	total: number;
	page: number;
	pageSize: number;
}

export interface FichaFiltros {
	anio?: number | null;
	situacion?: FichaSituacion | null;
	buscar?: string;
	page?: number;
	pageSize?: number;
}

export interface PersonaFichaDetalle {
	id: number;
	documentoTipo: FichaDocumentoTipo | null;
	documentoNumero: string | null;
	nombres: string;
	apellidoPaterno: string;
	apellidoMaterno: string | null;
	fechaNacimiento: string | null;
	paisNacimiento: string | null;
	nacionalidad: string | null;
	ubigeo: string | null;
	domicilio: string | null;
	telefono: string | null;
	correo: string | null;
	estadoCivil: string | null;
	religion: string | null;
	gradoInstruccion: string | null;
	ocupacion: string | null;
	laboralCentro: string | null;
	laboralCargo: string | null;
	laboralDireccion: string | null;
	laboralTelefono: string | null;
	vive: boolean;
}

export interface HermanoSugerido {
	fichaId: number;
	anio: number;
	situacion: FichaSituacion;
	nombreCompleto: string;
	comparte: FichaPersonaRol[];
}

export interface FichaDetalle {
	id: number;
	anio: number;
	situacion: FichaSituacion;
	nombres: string;
	apellidoPaterno: string;
	apellidoMaterno: string | null;
	documentoTipo: FichaDocumentoTipo | null;
	documentoNumero: string | null;
	fechaNacimiento: string | null;
	sexo: FichaSexo | null;
	paisNacimiento: string | null;
	nacionalidad: string | null;
	ubigeo: string | null;
	domicilio: string | null;
	gradoId: number | null;
	grado: string | null;
	viveCon: string | null;
	tieneNecesidadEspecial: boolean;
	necesidadEspecialDetalle: string | null;
	colegioProcedencia: string | null;
	tieneHermanos: boolean;
	hermanosGrado: string | null;
	padre: PersonaFichaDetalle | null;
	madre: PersonaFichaDetalle | null;
	responsableRol: FichaResponsableRol | null;
	responsable: PersonaFichaDetalle | null;
	responsableCorreo: string | null;
	usuarioReg: string;
	fechaReg: string;
	usuarioMod: string | null;
	fechaMod: string | null;
	rowVersion: string;
	hermanosSugeridos: HermanoSugerido[];
	/** Solo en una ficha promovida: el estudiante que nació de ella. */
	estudianteId?: number | null;
}

/** Un dato de una persona ya guardada que difiere de lo enviado; no se pisó salvo `actualizado`. */
export interface AdvertenciaFicha {
	persona: FichaPersonaRol;
	campo: string;
	valorGuardado: string | null;
	valorIngresado: string | null;
	actualizado: boolean;
}

export interface GuardarFichaResultado {
	ficha: FichaDetalle;
	advertencias: AdvertenciaFicha[];
}

export interface FichaDePersona {
	fichaId: number;
	anio: number;
	situacion: FichaSituacion;
	nombreCompleto: string;
	roles: FichaPersonaRol[];
}

/** `GET /api/pagos/fichas/personas`; el servidor responde `data: null` si no existe (no es un error). */
export interface PersonaPorDocumento {
	persona: PersonaFichaDetalle;
	fichas: FichaDePersona[];
}
// #endregion

// #region Escritura
export interface PersonaFichaPayload {
	documentoTipo: FichaDocumentoTipo | null;
	documentoNumero: string | null;
	nombres: string | null;
	apellidoPaterno: string | null;
	apellidoMaterno: string | null;
	fechaNacimiento: string | null;
	paisNacimiento: string | null;
	nacionalidad: string | null;
	ubigeo: string | null;
	domicilio: string | null;
	telefono: string | null;
	correo: string | null;
	estadoCivil: string | null;
	religion: string | null;
	gradoInstruccion: string | null;
	ocupacion: string | null;
	laboralCentro: string | null;
	laboralCargo: string | null;
	laboralDireccion: string | null;
	laboralTelefono: string | null;
	vive: boolean | null;
	confirmarActualizacion: boolean;
}

/** `POST`/`PUT /api/pagos/fichas`. Un bloque `padre`/`madre` ausente (`null`) desvincula a esa persona en el `PUT`. */
export interface GuardarFichaPayload {
	anio: number;
	nombres: string | null;
	apellidoPaterno: string | null;
	apellidoMaterno: string | null;
	documentoTipo: FichaDocumentoTipo | null;
	documentoNumero: string | null;
	fechaNacimiento: string | null;
	sexo: FichaSexo | null;
	paisNacimiento: string | null;
	nacionalidad: string | null;
	ubigeo: string | null;
	domicilio: string | null;
	gradoId: number | null;
	viveCon: string | null;
	tieneNecesidadEspecial: boolean;
	necesidadEspecialDetalle: string | null;
	colegioProcedencia: string | null;
	tieneHermanos: boolean;
	hermanosGrado: string | null;
	padre: PersonaFichaPayload | null;
	madre: PersonaFichaPayload | null;
	responsableRol: FichaResponsableRol | null;
	responsable: PersonaFichaPayload | null;
	responsableCorreo: string | null;
	/** Obligatorio en el `PUT` (el del último detalle leído); el `POST` lo ignora. */
	rowVersion: string | null;
}
// #endregion

// #region Códigos de error con datos
export const FICHA_ERROR = {
	PostulanteDuplicado: 'FICHA_POSTULANTE_DUPLICADO',
	PostulanteEsEstudiante: 'FICHA_POSTULANTE_ES_ESTUDIANTE',
	Conflicto: 'FICHA_CONFLICTO',
	NoEncontrada: 'FICHA_NO_ENCONTRADA',
	Promovida: 'FICHA_PROMOVIDA_NO_MODIFICABLE',
	DescartadaReabrirPrimero: 'FICHA_DESCARTADA_REABRIR_PRIMERO',
	PromocionIncompleta: 'FICHA_PROMOCION_INCOMPLETA',
	PostulanteEgresado: 'FICHA_POSTULANTE_EGRESADO',
} as const;
// #endregion

// #region Promoción (xrepo-125 F4/F5)
/** Sede activa para elegir al promover (`GET /api/pagos/fichas/sedes`). */
export interface SedeFicha {
	id: number;
	nombre: string;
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
