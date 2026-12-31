// #region Imports
import type {
	FichaDetalle,
	FichaDocumentoTipo,
	FichaMedioPago,
	FichaPeriodo,
	FichaRolFamiliar,
	FichaSexo,
	FichaTipoVerano,
	FichaViveConRol,
	PersonaFichaDetalle,
} from '@data/models';
import { NACIONALIDAD_POR_DEFECTO, PAIS_POR_DEFECTO, paisYNacionalidadMostrados } from './ficha-form.pais';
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
	/** Regular o verano: una ficha por alumno, año y periodo (INV-PG27). Lo fija la pestaña abierta (Regular / Verano). */
	periodo: FichaPeriodo;
	/** `null` = sin elegir: el facade preselecciona la sede principal que informa el servidor y, si no hay, el servidor completa con la principal (xrepo-131 F10). Propia de cada pestaña. */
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
	/** Teléfono único del apoderado (xrepo-131 F10): nunca se pide número a menores. */
	telefono: string;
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
	/**
	 * Con quién vive el alumno (selección múltiple, en el orden padre, madre, apoderado); esas personas comparten el
	 * domicilio del alumno (INV-PG34). Vacío = sin decir.
	 */
	viveConRoles: FichaRolFamiliar[];
	/**
	 * Responsables económicos (selección múltiple, en el orden padre, madre, apoderado). Vacío = ninguno elegido. El rol
	 * legado `OTRO` nunca queda aquí: se convierte a apoderado al cargar.
	 */
	responsableRoles: FichaRolFamiliar[];
	responsableCorreo: string;
	/** Día en que se inscribió (informativo); nueva ficha: hoy. */
	fechaInscripcion: Date | null;
	/** Cómo pagó la inscripción. Informativo: no registra ningún pago. */
	medioPago: FichaMedioPago | null;
	/** Solo en la pestaña Verano: nivelación, reforzamiento o adelanto. Solo seguimiento; opcional. */
	tipoVerano: FichaTipoVerano | null;
}

/** Roles de familiar en el orden fijo del papel (también el del texto canónico guardado). */
export const ORDEN_ROLES_FAMILIAR: readonly FichaRolFamiliar[] = ['PADRE', 'MADRE', 'APODERADO'];

/** Etiqueta de cada rol tal como la ve la persona. */
export const ETIQUETA_ROL_FAMILIAR: Readonly<Record<FichaRolFamiliar, string>> = { PADRE: 'Padre', MADRE: 'Madre', APODERADO: 'Apoderado' };

/** Roles sin repetir, sin valores inválidos y en el orden fijo (padre, madre, apoderado). */
export function ordenarRoles(roles: readonly string[] | null | undefined): FichaRolFamiliar[] {
	const dados = new Set(roles ?? []);
	return ORDEN_ROLES_FAMILIAR.filter((rol) => dados.has(rol));
}

/** Alterna un rol del conjunto y devuelve uno nuevo, ordenado. */
export function alternarRol(roles: readonly FichaRolFamiliar[], rol: FichaRolFamiliar): FichaRolFamiliar[] {
	return ordenarRoles(roles.includes(rol) ? roles.filter((r) => r !== rol) : [...roles, rol]);
}

/** Texto legado de «Vive con» (`PADRE`, `AMBOS`, `MADRE,APODERADO`…) → roles. `AMBOS` = padre y madre. */
export function rolesDeTextoViveCon(texto: string | null | undefined): FichaRolFamiliar[] {
	if (!texto) return [];
	return ordenarRoles(texto.split(',').flatMap((parte) => (parte.trim() === 'AMBOS' ? ['PADRE', 'MADRE'] : [parte.trim()])));
}

/** Texto canónico guardado de «Vive con»: un rol, `AMBOS` (padre y madre) o roles separados por coma. Vacío = `null`. */
export function textoViveConDeRoles(roles: readonly FichaRolFamiliar[]): FichaViveConRol | null {
	const orden = ordenarRoles(roles);
	if (orden.length === 0) return null;
	if (orden.length === 2 && orden[0] === 'PADRE' && orden[1] === 'MADRE') return 'AMBOS';
	return orden.join(',') as FichaViveConRol;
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

/**
 * Colegio de procedencia que el servidor manda para un alumno que ya estuvo en el colegio. Ya NO es el valor de una ficha en
 * blanco (xrepo-131 F10): solo sirve para no contarlo como «dato de más» en la ficha reducida del verano.
 */
export const COLEGIO_PROCEDENCIA_POR_DEFECTO = 'Educa';

export * from './ficha-form.pais';
export * from './ficha-form.periodos';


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
 * inscripción es hoy, el país es Perú (nacionalidad «peruano») y el colegio de procedencia queda vacío (xrepo-131 F10: el
 * servidor manda «Educa» solo para un alumno que ya estuvo). Una ficha cargada conserva lo que tenga (`fichaDesdeDetalle`).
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
		paisNacimiento: PAIS_POR_DEFECTO,
		nacionalidad: NACIONALIDAD_POR_DEFECTO,
		ubigeo: '',
		domicilio: '',
		departamento: '',
		provincia: '',
		distrito: '',
		telefono: '',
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
		apoderado: personaVacia(),
		apoderadoParentesco: '',
		familiaresActivos: SIN_FAMILIARES,
		viveConRoles: [],
		responsableRoles: [],
		responsableCorreo: '',
		fechaInscripcion: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
		medioPago: null,
		tipoVerano: null,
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

/** Servidor anterior (sin `responsableRoles`): un solo rol; `OTRO` pasa a apoderado si la persona se pudo mostrar como tal. */
function rolesResponsableLegado(d: FichaDetalle, hayApoderado: boolean): FichaRolFamiliar[] {
	if (d.responsableRol === null || d.responsableRol === undefined) return [];
	if (d.responsableRol === 'OTRO') return hayApoderado ? ['APODERADO'] : [];
	return [d.responsableRol];
}

/**
 * El BE omite en el JSON las propiedades `null` (`gradoId`, `sexo`, `viveConRoles` llegan `undefined`): se normalizan a
 * `null` para que `faltaParaPromover` y los controles vean «vacío» y no un valor desconocido.
 *
 * Selección múltiple: si el servidor trae `viveConRoles` / `responsableRoles` mandan; si no (servidor anterior), se derivan de
 * los campos legados (`AMBOS` => padre y madre).
 *
 * Legado: una ficha con `responsableRol` OTRO guardaba a esa persona en el bloque `responsable`. El formulario ya no tiene
 * ese bloque: la persona se muestra como **apoderado** (parentesco vacío, para completar), activa el interruptor Apoderado
 * y el rol pasa a APODERADO; al guardar viaja como `apoderado` con `responsableRoles` [APODERADO]. Si la ficha ya trae
 * apoderado, manda ese y OTRO solo normaliza el rol.
 */
export function fichaDesdeDetalle(d: FichaDetalle): FichaForm {
	const origen = paisYNacionalidadMostrados(d.paisNacimiento, d.nacionalidad);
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
		paisNacimiento: origen.paisNacimiento,
		nacionalidad: origen.nacionalidad,
		ubigeo: d.ubigeo ?? '',
		domicilio: d.domicilio ?? '',
		departamento: d.departamento ?? '',
		provincia: d.provincia ?? '',
		distrito: d.distrito ?? '',
		telefono: d.telefono ?? '',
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
		viveConRoles: d.viveConRoles && d.viveConRoles.length > 0 ? ordenarRoles(d.viveConRoles) : rolesDeTextoViveCon(d.viveConRol),
		responsableRoles: d.responsableRoles && d.responsableRoles.length > 0 ? ordenarRoles(d.responsableRoles) : rolesResponsableLegado(d, apoderadoDetalle !== null),
		responsableCorreo: d.responsableCorreo ?? '',
		fechaInscripcion: fechaDesdeIso(d.fechaInscripcion ?? null),
		medioPago: d.medioPago ?? null,
		tipoVerano: d.tipoVerano ?? null,
	};
}
// #endregion
