// #region Imports
import type {
	FichaDetalle,
	FichaDocumentoTipo,
	FichaMedioPago,
	FichaPeriodo,
	FichaResponsableRol,
	FichaSexo,
	FichaViveConRol,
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

/** Qué familiares trae la ficha («Cuenta con»). Solo los activos se muestran, se validan y viajan al servidor. */
export type FamiliaresActivos = Readonly<Record<'padre' | 'madre' | 'apoderado', boolean>>;

export interface FichaForm {
	anio: number | null;
	/** Regular o verano: una ficha por alumno, año y periodo (INV-PG27). */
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
	/** Tercer familiar: tía, tío, abuelo… Su parentesco va en `apoderadoParentesco`. Reemplaza al «responsable» legado. */
	apoderado: PersonaForm;
	/** Texto libre (máx. 40): «tía», «abuelo»… Solo viaja si hay apoderado. */
	apoderadoParentesco: string;
	familiaresActivos: FamiliaresActivos;
	/** Con quién vive el alumno; ese familiar comparte el domicilio del alumno (INV-PG34). `null` = sin decir. */
	viveConRol: FichaViveConRol | null;
	/** Padre, madre o apoderado. `OTRO` (legado) nunca queda en el formulario: se convierte a apoderado al cargar. */
	responsableRol: FichaResponsableRol | null;
	responsableCorreo: string;
	/** Día en que se inscribió (informativo); nueva ficha: hoy. */
	fechaInscripcion: Date | null;
	/** Cómo pagó la inscripción. Informativo: no registra ningún pago. */
	medioPago: FichaMedioPago | null;
}

/** Los tres bloques de persona (familiares), en el orden del papel. */
export const BLOQUES_PERSONA = ['padre', 'madre', 'apoderado'] as const;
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

/** Valor por defecto del colegio de procedencia en una ficha nueva: casi siempre el alumno viene del mismo colegio. */
export const COLEGIO_PROCEDENCIA_POR_DEFECTO = 'Educa';

/** Periodos de la ficha, como los ve la persona: solo el nombre (ya sabe a qué meses corresponde cada uno). */
export const OPCIONES_PERIODO_FICHA: readonly { valor: FichaPeriodo; etiqueta: string }[] = [
	{ valor: 'REGULAR', etiqueta: 'Regular' },
	{ valor: 'VERANO', etiqueta: 'Verano' },
];

/** Medios de pago de la inscripción, en el orden en que se muestran. */
export const OPCIONES_MEDIO_PAGO: readonly { valor: FichaMedioPago; etiqueta: string }[] = [
	{ valor: 'EFECTIVO', etiqueta: 'Efectivo' },
	{ valor: 'TARJETA', etiqueta: 'Tarjeta' },
	{ valor: 'YAPE', etiqueta: 'Yape' },
	{ valor: 'PLIN', etiqueta: 'Plin' },
	{ valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
	{ valor: 'DEPOSITO', etiqueta: 'Depósito' },
	{ valor: 'OTRO', etiqueta: 'Otro' },
];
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

const SIN_FAMILIARES: FamiliaresActivos = { padre: false, madre: false, apoderado: false };

/**
 * Ficha nueva: el año de la inscripción es el siguiente al actual (se llena a fines del año anterior), la fecha de
 * inscripción es hoy y el colegio de procedencia parte en «Educa». Ese valor por defecto es solo de la ficha nueva: una
 * ficha cargada conserva lo que tenga (`fichaDesdeDetalle`).
 */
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
		colegioProcedencia: COLEGIO_PROCEDENCIA_POR_DEFECTO,
		tieneHermanos: false,
		hermanosGrado: '',
		padre: personaVacia(),
		madre: personaVacia(),
		apoderado: personaVacia(),
		apoderadoParentesco: '',
		familiaresActivos: SIN_FAMILIARES,
		viveConRol: null,
		responsableRol: null,
		responsableCorreo: '',
		fechaInscripcion: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
		medioPago: null,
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
 *
 * Legado: una ficha con `responsableRol` OTRO guardaba a esa persona en el bloque `responsable`. El formulario ya no tiene
 * ese bloque: la persona se muestra como **apoderado** (parentesco vacío, para completar), activa el interruptor Apoderado
 * y el rol pasa a APODERADO; al guardar viaja como `apoderado` con `responsableRol` APODERADO. Si la ficha ya trae
 * apoderado, manda ese y OTRO solo normaliza el rol.
 */
export function fichaDesdeDetalle(d: FichaDetalle): FichaForm {
	const apoderadoDetalle = d.apoderado ?? (d.responsableRol === 'OTRO' ? d.responsable : null);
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
		apoderado: personaDesdeDetalle(apoderadoDetalle),
		apoderadoParentesco: d.apoderadoParentesco ?? '',
		familiaresActivos: { padre: !!d.padre, madre: !!d.madre, apoderado: !!apoderadoDetalle },
		viveConRol: d.viveConRol ?? null,
		responsableRol: d.responsableRol === 'OTRO' ? (apoderadoDetalle ? 'APODERADO' : null) : (d.responsableRol ?? null),
		responsableCorreo: d.responsableCorreo ?? '',
		fechaInscripcion: fechaDesdeIso(d.fechaInscripcion ?? null),
		medioPago: d.medioPago ?? null,
	};
}
// #endregion
