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

/**
 * Responsable económico. `OTRO` es legado (xrepo-131): el servidor lo sigue leyendo y guardando con el bloque `responsable`,
 * pero el formulario nuevo solo ofrece PADRE, MADRE y APODERADO.
 */
export const FICHA_RESPONSABLE_ROL = {
	Padre: 'PADRE',
	Madre: 'MADRE',
	Apoderado: 'APODERADO',
	Otro: 'OTRO',
} as const;
export type FichaResponsableRol = (typeof FICHA_RESPONSABLE_ROL)[keyof typeof FICHA_RESPONSABLE_ROL];

/** Roles de familiar que se pueden marcar en «Vive con» y «Responsable económico» (selección múltiple, xrepo-131). */
export const FICHA_ROL_FAMILIAR = {
	Padre: 'PADRE',
	Madre: 'MADRE',
	Apoderado: 'APODERADO',
} as const;
export type FichaRolFamiliar = (typeof FICHA_ROL_FAMILIAR)[keyof typeof FICHA_ROL_FAMILIAR];

/**
 * Texto canónico guardado de «Vive con» (INV-PG34): un rol, `AMBOS` (padre y madre; conserva la huella de las firmas ya
 * guardadas) o roles separados por coma en el orden PADRE, MADRE, APODERADO. Es el campo legado `viveConRol`.
 */
export const FICHA_VIVE_CON_ROL = {
	Padre: 'PADRE',
	Madre: 'MADRE',
	Ambos: 'AMBOS',
	Apoderado: 'APODERADO',
	PadreApoderado: 'PADRE,APODERADO',
	MadreApoderado: 'MADRE,APODERADO',
	PadreMadreApoderado: 'PADRE,MADRE,APODERADO',
} as const;
export type FichaViveConRol = (typeof FICHA_VIVE_CON_ROL)[keyof typeof FICHA_VIVE_CON_ROL];

/** Cómo pagó la inscripción. Solo informativo: no registra ningún pago. */
export const FICHA_MEDIO_PAGO = {
	Efectivo: 'EFECTIVO',
	Tarjeta: 'TARJETA',
	Yape: 'YAPE',
	Plin: 'PLIN',
	Transferencia: 'TRANSFERENCIA',
	Deposito: 'DEPOSITO',
	Otro: 'OTRO',
} as const;
export type FichaMedioPago = (typeof FICHA_MEDIO_PAGO)[keyof typeof FICHA_MEDIO_PAGO];

export type FichaSexo = 'M' | 'F';

/** Periodo de la ficha (xrepo-125 F7, INV-PG27): verano = enero y febrero; regular = marzo a diciembre. */
export const FICHA_PERIODO = {
	Verano: 'VERANO',
	Regular: 'REGULAR',
} as const;
export type FichaPeriodo = (typeof FICHA_PERIODO)[keyof typeof FICHA_PERIODO];

/**
 * Periodo sugerido para una ficha nueva (`GET api/pagos/fichas/periodo-vigente`, xrepo-131). Es solo una sugerencia:
 * no impide guardar una ficha de ningún periodo en ninguna fecha (INV-PG27). Las fechas son `YYYY-MM-DD` (hora de Perú).
 */
export interface FichaPeriodoVigente {
	periodo: FichaPeriodo;
	hoy: string;
	/** Inicio de la ventana de verano del año de `hoy`. */
	inicioVerano: string;
	/** Fin de la ventana de verano del año de `hoy` (incluido). */
	finVerano: string;
}

/** Tipo de ficha de verano (xrepo-131 F10): solo seguimiento, no cambia nada real. Solo aplica al periodo VERANO. */
export const FICHA_TIPO_VERANO = { Nivelacion: 'NIVELACION', Reforzamiento: 'REFORZAMIENTO', Adelanto: 'ADELANTO' } as const;
export type FichaTipoVerano = (typeof FICHA_TIPO_VERANO)[keyof typeof FICHA_TIPO_VERANO];

/** Estado de la firma en pantalla (xrepo-125 F8, INV-PG28). */
export const FICHA_FIRMA_ESTADO = {
	Firmada: 'FIRMADA',
	Pendiente: 'PENDIENTE',
} as const;
export type FichaFirmaEstado = (typeof FICHA_FIRMA_ESTADO)[keyof typeof FICHA_FIRMA_ESTADO];

/** Quién de la ficha es la persona de una advertencia o una sugerencia de hermano. */
export type FichaPersonaRol = 'PADRE' | 'MADRE' | 'APODERADO' | 'RESPONSABLE';

/** Los tres bloques de persona que admiten reutilización por documento. */
export type FichaBloquePersona = 'padre' | 'madre' | 'apoderado' | 'responsable';

// #region Lectura
export interface FichaListaItem {
	id: number;
	anio: number;
	periodo?: FichaPeriodo;
	sede?: string | null;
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
	firmaEstado?: FichaFirmaEstado | null;
	/** xrepo-131: nombre del apoderado, fecha de inscripción (ISO) y medio de pago; ausente = sin dato. */
	apoderado?: string | null;
	fechaInscripcion?: string | null;
	medioPago?: FichaMedioPago | null;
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
	periodo?: FichaPeriodo | null;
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
	/** Departamento, provincia y distrito del domicilio. El BE omite las propiedades `null`: ausente = sin dato. */
	departamento?: string | null;
	provincia?: string | null;
	distrito?: string | null;
	laboralCorreo?: string | null;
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
	periodo?: FichaPeriodo;
	sedeId?: number | null;
	sede?: string | null;
	firmaEstado?: FichaFirmaEstado;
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
	/** Departamento, provincia y distrito del domicilio, y contactos del papel (ausente = sin dato). */
	departamento?: string | null;
	provincia?: string | null;
	distrito?: string | null;
	telefono?: string | null;
	/** Legado (xrepo-131 F10): el teléfono único es `telefono`, el del apoderado. El FE lo ignora. */
	telefonoEmergencia?: string | null;
	preguntarPor?: string | null;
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
	/** Legado: primer responsable (o `OTRO`). Con varios, los roles completos vienen en `responsableRoles`. */
	responsableRol: FichaResponsableRol | null;
	/** Responsables económicos ya expandidos; ausente en un servidor anterior (se deriva de `responsableRol`). */
	responsableRoles?: FichaRolFamiliar[];
	/** Legado (`responsableRol` OTRO). Con `responsableRol` APODERADO viene `null` y la persona está en `apoderado`. */
	responsable: PersonaFichaDetalle | null;
	responsableCorreo: string | null;
	/** xrepo-131: tercer familiar (tía, abuelo…), su parentesco en texto libre, con quién vive, y la inscripción. Ausente = sin dato. */
	apoderado?: PersonaFichaDetalle | null;
	apoderadoParentesco?: string | null;
	/** Texto canónico guardado de «Vive con» (legado). */
	viveConRol?: FichaViveConRol | null;
	/** «Vive con» ya expandido (`AMBOS` => padre y madre); ausente en un servidor anterior (se deriva de `viveConRol`). */
	viveConRoles?: FichaRolFamiliar[];
	fechaInscripcion?: string | null;
	medioPago?: FichaMedioPago | null;
	/** xrepo-131 F10: tipo de verano (solo en periodo VERANO) y nombre del adjunto de la necesidad especial (`null`/ausente = sin adjunto). */
	tipoVerano?: FichaTipoVerano | null;
	necesidadEspecialAdjuntoNombre?: string | null;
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
	laboralCorreo: string | null;
	departamento: string | null;
	provincia: string | null;
	distrito: string | null;
	vive: boolean | null;
	confirmarActualizacion: boolean;
}

/** `POST`/`PUT /api/pagos/fichas`. Un bloque `padre`/`madre` ausente (`null`) desvincula a esa persona en el `PUT`. */
export interface GuardarFichaPayload {
	anio: number;
	/** Omitido (`null`) en el `PUT` conserva lo guardado; al crear, `REGULAR`. */
	periodo: FichaPeriodo | null;
	sedeId: number | null;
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
	departamento: string | null;
	provincia: string | null;
	distrito: string | null;
	/** Teléfono único del apoderado (xrepo-131 F10). `telefonoEmergencia` ya no se envía: el servidor lo ignora y conserva lo guardado. */
	telefono: string | null;
	preguntarPor: string | null;
	gradoId: number | null;
	viveCon: string | null;
	tieneNecesidadEspecial: boolean;
	necesidadEspecialDetalle: string | null;
	colegioProcedencia: string | null;
	tieneHermanos: boolean;
	hermanosGrado: string | null;
	padre: PersonaFichaPayload | null;
	madre: PersonaFichaPayload | null;
	/** Legado derivado: primer rol de `responsableRoles`, para que un servidor anterior no pierda el dato. */
	responsableRol: FichaResponsableRol | null;
	/** Responsables económicos (cualquier combinación de padre, madre y apoderado; vacío = ninguno). */
	responsableRoles: FichaRolFamiliar[];
	/** Solo con el rol legado `OTRO`: el formulario nuevo manda `null` y usa `apoderado`. */
	responsable: PersonaFichaPayload | null;
	responsableCorreo: string | null;
	/** xrepo-131. `apoderadoParentesco` solo se guarda si hay apoderado; `fechaInscripcion` `null` en el `PUT` conserva lo guardado. */
	apoderado: PersonaFichaPayload | null;
	apoderadoParentesco: string | null;
	/** Legado derivado: texto canónico de `viveConRoles`, para que un servidor anterior no pierda el dato. */
	viveConRol: FichaViveConRol | null;
	/** Con quién vive el alumno (cualquier combinación; vacío = sin decir). Esas personas comparten su domicilio. */
	viveConRoles: FichaRolFamiliar[];
	fechaInscripcion: string | null;
	medioPago: FichaMedioPago | null;
	/** xrepo-131 F10. `null` = sin tipo; el servidor lo descarta si el periodo no es VERANO y, omitido en el `PUT`, conserva el guardado. */
	tipoVerano: FichaTipoVerano | null;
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
	AlumnoDatoFijo: 'FICHA_ALUMNO_DATO_FIJO',
	SedeInvalida: 'FICHA_SEDE_INVALIDA',
	DomicilioNoCoincide: 'FICHA_DOMICILIO_NO_COINCIDE',
	EstudianteNoEncontrado: 'FICHA_ESTUDIANTE_NO_ENCONTRADO',
	EstudianteInactivo: 'FICHA_ESTUDIANTE_INACTIVO',
	CampoInvalido: 'FICHA_CAMPO_INVALIDO',
	AdjuntoTipoNoPermitido: 'PAGO_ADJUNTO_TIPO_NO_PERMITIDO',
	AdjuntoTamanoExcedido: 'PAGO_ADJUNTO_TAMANO_EXCEDIDO',
	AdjuntoVacio: 'PAGO_ADJUNTO_VACIO',
} as const;
// #endregion
