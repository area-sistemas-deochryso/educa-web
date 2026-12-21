// #region Imports
import type {
	FichaDetalle,
	FichaDocumentoTipo,
	FichaPeriodo,
	FichaResponsableRol,
	FichaSexo,
	PersonaFichaDetalle,
} from '@data/models';
// #endregion

// #region Modelo del formulario
/**
 * Valores del formulario tal como los edita la persona: texto siempre `string` (vacío = sin dato), fechas como `Date`.
 * La conversión al contrato (`null` por vacío, fecha ISO) vive en `ficha-form.payload.ts`.
 */
export interface PersonaForm {
	documentoTipo: FichaDocumentoTipo;
	documentoNumero: string;
	nombres: string;
	apellidoPaterno: string;
	apellidoMaterno: string;
	fechaNacimiento: Date | null;
	paisNacimiento: string;
	nacionalidad: string;
	ubigeo: string;
	domicilio: string;
	telefono: string;
	correo: string;
	estadoCivil: string;
	religion: string;
	gradoInstruccion: string;
	ocupacion: string;
	laboralCentro: string;
	laboralCargo: string;
	laboralDireccion: string;
	laboralTelefono: string;
	laboralCorreo: string;
	/** Departamento, provincia y distrito del domicilio (reemplazan al ubigeo en pantalla). */
	departamento: string;
	provincia: string;
	distrito: string;
	/** `null` = el papel no lo dice. Por sí solo no cuenta como dato de la persona. */
	vive: boolean | null;
	/** Autoriza a pisar los datos guardados de esta persona con lo escrito (INV-PG20). */
	confirmarActualizacion: boolean;
}

export interface FichaForm {
	anio: number | null;
	/** Verano (enero-febrero) o regular (marzo-diciembre): una ficha por alumno, año y periodo (INV-PG27). */
	periodo: FichaPeriodo;
	/** `null` = sin sede aún; en una ficha de postulante la sede se puede completar al promover. */
	sedeId: number | null;
	nombres: string;
	apellidoPaterno: string;
	apellidoMaterno: string;
	documentoTipo: FichaDocumentoTipo;
	documentoNumero: string;
	fechaNacimiento: Date | null;
	sexo: FichaSexo | null;
	paisNacimiento: string;
	nacionalidad: string;
	ubigeo: string;
	domicilio: string;
	departamento: string;
	provincia: string;
	distrito: string;
	telefono: string;
	telefonoEmergencia: string;
	preguntarPor: string;
	gradoId: number | null;
	viveCon: string;
	tieneNecesidadEspecial: boolean;
	necesidadEspecialDetalle: string;
	colegioProcedencia: string;
	tieneHermanos: boolean;
	hermanosGrado: string;
	padre: PersonaForm;
	madre: PersonaForm;
	responsableRol: FichaResponsableRol | null;
	responsable: PersonaForm;
	responsableCorreo: string;
}

/** Los tres bloques de persona, en el orden del papel. */
export const BLOQUES_PERSONA = ['padre', 'madre', 'responsable'] as const;
export type BloquePersona = (typeof BLOQUES_PERSONA)[number];

/** Campos de texto de una persona que se comparan y rellenan por nombre (todos menos el documento y los flags). */
export const CAMPOS_TEXTO_PERSONA = [
	'nombres',
	'apellidoPaterno',
	'apellidoMaterno',
	'paisNacimiento',
	'nacionalidad',
	'ubigeo',
	'domicilio',
	'telefono',
	'correo',
	'estadoCivil',
	'religion',
	'gradoInstruccion',
	'ocupacion',
	'laboralCentro',
	'laboralCargo',
	'laboralDireccion',
	'laboralTelefono',
	'laboralCorreo',
	'departamento',
	'provincia',
	'distrito',
] as const satisfies readonly (keyof PersonaForm)[];
export type CampoTextoPersona = (typeof CAMPOS_TEXTO_PERSONA)[number];
// #endregion

// #region Valores iniciales
export function personaVacia(): PersonaForm {
	return {
		documentoTipo: 'DNI',
		documentoNumero: '',
		nombres: '',
		apellidoPaterno: '',
		apellidoMaterno: '',
		fechaNacimiento: null,
		paisNacimiento: '',
		nacionalidad: '',
		ubigeo: '',
		domicilio: '',
		telefono: '',
		correo: '',
		estadoCivil: '',
		religion: '',
		gradoInstruccion: '',
		ocupacion: '',
		laboralCentro: '',
		laboralCargo: '',
		laboralDireccion: '',
		laboralTelefono: '',
		laboralCorreo: '',
		departamento: '',
		provincia: '',
		distrito: '',
		vive: null,
		confirmarActualizacion: false,
	};
}

/** Ficha nueva: el año de la inscripción es el siguiente al actual (se llena a fines del año anterior). */
export function fichaVacia(hoy: Date): FichaForm {
	return {
		anio: hoy.getFullYear() + 1,
		periodo: 'REGULAR',
		sedeId: null,
		nombres: '',
		apellidoPaterno: '',
		apellidoMaterno: '',
		documentoTipo: 'DNI',
		documentoNumero: '',
		fechaNacimiento: null,
		sexo: null,
		paisNacimiento: '',
		nacionalidad: '',
		ubigeo: '',
		domicilio: '',
		departamento: '',
		provincia: '',
		distrito: '',
		telefono: '',
		telefonoEmergencia: '',
		preguntarPor: '',
		gradoId: null,
		viveCon: '',
		tieneNecesidadEspecial: false,
		necesidadEspecialDetalle: '',
		colegioProcedencia: '',
		tieneHermanos: false,
		hermanosGrado: '',
		padre: personaVacia(),
		madre: personaVacia(),
		responsableRol: null,
		responsable: personaVacia(),
		responsableCorreo: '',
	};
}
// #endregion

// #region Desde el servidor
/** `2015-03-09T00:00:00` → fecha local 9/3/2015, sin pasar por UTC (que la correría un día). */
export function fechaDesdeIso(iso: string | null): Date | null {
	const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
	return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export function personaDesdeDetalle(p: PersonaFichaDetalle | null): PersonaForm {
	if (!p) return personaVacia();
	return {
		documentoTipo: p.documentoTipo ?? 'DNI',
		documentoNumero: p.documentoNumero ?? '',
		nombres: p.nombres,
		apellidoPaterno: p.apellidoPaterno,
		apellidoMaterno: p.apellidoMaterno ?? '',
		fechaNacimiento: fechaDesdeIso(p.fechaNacimiento),
		paisNacimiento: p.paisNacimiento ?? '',
		nacionalidad: p.nacionalidad ?? '',
		ubigeo: p.ubigeo ?? '',
		domicilio: p.domicilio ?? '',
		telefono: p.telefono ?? '',
		correo: p.correo ?? '',
		estadoCivil: p.estadoCivil ?? '',
		religion: p.religion ?? '',
		gradoInstruccion: p.gradoInstruccion ?? '',
		ocupacion: p.ocupacion ?? '',
		laboralCentro: p.laboralCentro ?? '',
		laboralCargo: p.laboralCargo ?? '',
		laboralDireccion: p.laboralDireccion ?? '',
		laboralTelefono: p.laboralTelefono ?? '',
		laboralCorreo: p.laboralCorreo ?? '',
		departamento: p.departamento ?? '',
		provincia: p.provincia ?? '',
		distrito: p.distrito ?? '',
		vive: p.vive,
		confirmarActualizacion: false,
	};
}

/**
 * El BE omite en el JSON las propiedades `null` (`gradoId`, `sexo`, `responsableRol` llegan `undefined`): se normalizan a
 * `null` para que `faltaParaPromover` y los controles vean «vacío» y no un valor desconocido.
 */
export function fichaDesdeDetalle(d: FichaDetalle): FichaForm {
	return {
		anio: d.anio,
		periodo: d.periodo ?? 'REGULAR',
		sedeId: d.sedeId ?? null,
		nombres: d.nombres,
		apellidoPaterno: d.apellidoPaterno,
		apellidoMaterno: d.apellidoMaterno ?? '',
		documentoTipo: d.documentoTipo ?? 'DNI',
		documentoNumero: d.documentoNumero ?? '',
		fechaNacimiento: fechaDesdeIso(d.fechaNacimiento),
		sexo: d.sexo ?? null,
		paisNacimiento: d.paisNacimiento ?? '',
		nacionalidad: d.nacionalidad ?? '',
		ubigeo: d.ubigeo ?? '',
		domicilio: d.domicilio ?? '',
		departamento: d.departamento ?? '',
		provincia: d.provincia ?? '',
		distrito: d.distrito ?? '',
		telefono: d.telefono ?? '',
		telefonoEmergencia: d.telefonoEmergencia ?? '',
		preguntarPor: d.preguntarPor ?? '',
		gradoId: d.gradoId ?? null,
		viveCon: d.viveCon ?? '',
		tieneNecesidadEspecial: d.tieneNecesidadEspecial,
		necesidadEspecialDetalle: d.necesidadEspecialDetalle ?? '',
		colegioProcedencia: d.colegioProcedencia ?? '',
		tieneHermanos: d.tieneHermanos,
		hermanosGrado: d.hermanosGrado ?? '',
		padre: personaDesdeDetalle(d.padre),
		madre: personaDesdeDetalle(d.madre),
		responsableRol: d.responsableRol ?? null,
		responsable: personaDesdeDetalle(d.responsable),
		responsableCorreo: d.responsableCorreo ?? '',
	};
}
// #endregion
