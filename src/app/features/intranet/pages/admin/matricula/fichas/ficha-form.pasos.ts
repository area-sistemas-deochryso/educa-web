// #region Imports
import type { BloquePersona, FichaForm } from './ficha-form.model';
import { COLEGIO_PROCEDENCIA_POR_DEFECTO, esPaisPorDefecto } from './ficha-form.model';
import { documentoNormalizado, personaTieneDatos } from './ficha-form.payload';
import { type ItemFalta, type OpcionesResumen, type TotalesFalta, faltantes, faltantesNecesarios, totalesDe } from './ficha-form.resumen';
// #endregion

// #region Tipos
/**
 * Pasos de la ficha. No son lineales: se puede ir a cualquiera sin completar el anterior.
 * - `alumno` (grupo Personas): con subpestañas `datos`, `familia` y `contacto`.
 * - `padre`, `madre`, `apoderado` (grupo Personas): solo si ese familiar está en «Cuenta con».
 * - `inscripcion` (grupo Inscripción): año, sede, grado, fecha, método de pago, tipo de verano (solo Verano), colegio de procedencia y hermanos.
 * - `adicionales` (grupo Datos adicionales): datos laborales y complementarios de los familiares.
 */
export type PasoId = 'alumno' | 'padre' | 'madre' | 'apoderado' | 'inscripcion' | 'adicionales';

/** Cómo se agrupan los pasos en pantalla. */
export type GrupoPaso = 'personas' | 'inscripcion' | 'adicionales';

/** Subpestañas internas del paso «Alumno». */
export type SubpasoAlumno = 'datos' | 'familia' | 'contacto';

/** `vacio`: sin datos; `incompleto`: con datos pero faltan; `completo`: no falta nada. */
export type EstadoPaso = 'vacio' | 'incompleto' | 'completo';

export interface SubpasoInfo {
	id: SubpasoAlumno;
	etiqueta: string;
	estado: EstadoPaso;
}

export interface PasoInfo {
	id: PasoId;
	etiqueta: string;
	grupo: GrupoPaso;
	estado: EstadoPaso;
	/** Subpestañas del paso (solo «alumno»); vacío en los demás. */
	subpasos: SubpasoInfo[];
}

/** Los pasos de un grupo, listos para pintar las cabeceras («Personas», «Inscripción», «Datos adicionales»). */
export interface GrupoPasosInfo {
	grupo: GrupoPaso;
	etiqueta: string;
	pasos: PasoInfo[];
}

export interface GrupoFalta {
	paso: PasoId;
	etiqueta: string;
	estado: EstadoPaso;
	/** Todo lo que falta en este paso, lo necesario primero. Vacío = nada pendiente. */
	items: ItemFalta[];
	necesarios: number;
	otros: number;
}

export interface ResumenFicha {
	/** Un grupo por paso visible, en el orden de los pasos. */
	grupos: GrupoFalta[];
	totales: TotalesFalta;
	/** Lo inmediatamente necesario para matricular, en orden de prioridad (lista corta, siempre visible). */
	necesarios: ItemFalta[];
	/** Todo lo demás que falta, por paso (se muestra tras «Ver más»). */
	otros: ItemFalta[];
	/** Primer dato necesario que falta (para «Ir al siguiente»); `null` si no falta ninguno. */
	siguienteNecesario: ItemFalta | null;
}

/** Orden fijo de los pasos. */
export const ORDEN_PASOS: readonly PasoId[] = ['alumno', 'padre', 'madre', 'apoderado', 'inscripcion', 'adicionales'];

/** Orden fijo de las subpestañas de «Alumno». */
export const ORDEN_SUBPASOS: readonly SubpasoAlumno[] = ['datos', 'familia', 'contacto'];

export const PASO_INICIAL: PasoId = 'alumno';
export const SUBPASO_INICIAL: SubpasoAlumno = 'datos';

const ETIQUETAS_PASO: Readonly<Record<PasoId, string>> = {
	alumno: 'Alumno',
	padre: 'Padre',
	madre: 'Madre',
	apoderado: 'Apoderado',
	inscripcion: 'Inscripción',
	adicionales: 'Datos adicionales',
};

const ETIQUETAS_SUBPASO: Readonly<Record<SubpasoAlumno, string>> = {
	datos: 'Datos',
	familia: 'Familia',
	contacto: 'Contacto',
};

const GRUPO_DE_PASO: Readonly<Record<PasoId, GrupoPaso>> = {
	alumno: 'personas',
	padre: 'personas',
	madre: 'personas',
	apoderado: 'personas',
	inscripcion: 'inscripcion',
	adicionales: 'adicionales',
};

const ETIQUETAS_GRUPO: Readonly<Record<GrupoPaso, string>> = {
	personas: 'Personas',
	inscripcion: 'Inscripción',
	adicionales: 'Datos adicionales',
};

const ORDEN_GRUPOS: readonly GrupoPaso[] = ['personas', 'inscripcion', 'adicionales'];
// #endregion

// #region Pasos visibles
export function etiquetaDePaso(paso: PasoId): string {
	return ETIQUETAS_PASO[paso];
}

export function etiquetaDeSubpaso(subpaso: SubpasoAlumno): string {
	return ETIQUETAS_SUBPASO[subpaso];
}

export function grupoDePaso(paso: PasoId): GrupoPaso {
	return GRUPO_DE_PASO[paso];
}

/** Pasos que se muestran: la ficha reducida del verano solo tiene alumno e inscripción. */
export function pasosVisiblesDe(f: FichaForm, vacacional: boolean): PasoId[] {
	if (vacacional) return ['alumno', 'inscripcion'];
	return ORDEN_PASOS.filter((paso) => paso === 'alumno' || paso === 'inscripcion' || paso === 'adicionales' || f.familiaresActivos[paso]);
}

/** Subpestañas de «Alumno» que se muestran: la ficha reducida del verano no tiene «familia». */
export function subpasosVisiblesDe(vacacional: boolean): SubpasoAlumno[] {
	return vacacional ? ['datos', 'contacto'] : [...ORDEN_SUBPASOS];
}

/** Si el paso pedido ya no existe (se apagó un familiar, se volvió a la ficha reducida) se vuelve a «alumno». */
export function pasoValido(paso: PasoId, visibles: readonly PasoId[]): PasoId {
	return visibles.includes(paso) ? paso : PASO_INICIAL;
}

/** Si la subpestaña pedida ya no existe (ficha reducida) se vuelve a «datos». */
export function subpasoValido(subpaso: SubpasoAlumno, visibles: readonly SubpasoAlumno[]): SubpasoAlumno {
	return visibles.includes(subpaso) ? subpaso : SUBPASO_INICIAL;
}

/** Paso siguiente o anterior entre los visibles; `null` en los extremos. */
export function pasoVecino(paso: PasoId, visibles: readonly PasoId[], salto: 1 | -1): PasoId | null {
	const i = visibles.indexOf(paso);
	if (i < 0) return null;
	return visibles[i + salto] ?? null;
}
// #endregion

// #region Estado por paso y subpestaña
const texto = (v: string): boolean => v.trim() !== '';

/** ¿La persona ya escribió algo en esta subpestaña de «Alumno»? */
function tieneDatosEnSubpaso(f: FichaForm, subpaso: SubpasoAlumno): boolean {
	switch (subpaso) {
		case 'datos':
			return (
				documentoNormalizado(f.documentoNumero) !== '' ||
				[f.nombres, f.apellidoPaterno, f.apellidoMaterno, f.necesidadEspecialDetalle].some(texto) ||
				((texto(f.paisNacimiento) || texto(f.nacionalidad)) && !esPaisPorDefecto(f.paisNacimiento, f.nacionalidad)) ||
				f.fechaNacimiento !== null ||
				f.sexo !== null ||
				f.tieneNecesidadEspecial
			);
		case 'familia':
			return (
				f.familiaresActivos.padre ||
				f.familiaresActivos.madre ||
				f.familiaresActivos.apoderado ||
				f.viveConRoles.length > 0 ||
				f.responsableRoles.length > 0 ||
				texto(f.responsableCorreo)
			);
		case 'contacto':
			return [f.telefono, f.preguntarPor, f.domicilio, f.departamento, f.provincia, f.distrito, f.ubigeo].some(texto);
	}
}

/** ¿La persona ya escribió algo en este paso? Los valores por defecto (año, periodo, fecha de hoy, país Perú, «Educa») no cuentan. */
function tieneDatosEnPaso(f: FichaForm, paso: PasoId): boolean {
	switch (paso) {
		case 'alumno':
			return ORDEN_SUBPASOS.some((s) => tieneDatosEnSubpaso(f, s));
		case 'padre':
		case 'madre':
			return personaTieneDatos(f[paso]);
		case 'apoderado':
			return personaTieneDatos(f.apoderado) || texto(f.apoderadoParentesco);
		case 'inscripcion': {
			const colegio = f.colegioProcedencia.trim();
			return (
				f.sedeId !== null ||
				f.gradoId !== null ||
				f.medioPago !== null ||
				f.tipoVerano !== null ||
				f.tieneHermanos ||
				texto(f.hermanosGrado) ||
				(colegio !== '' && colegio !== COLEGIO_PROCEDENCIA_POR_DEFECTO)
			);
		}
		case 'adicionales': {
			const familiares = (['padre', 'madre', 'apoderado'] as const).filter((b: BloquePersona) => f.familiaresActivos[b]);
			return familiares.some((b) =>
				[f[b].ocupacion, f[b].estadoCivil, f[b].religion, f[b].gradoInstruccion, f[b].laboralCentro, f[b].laboralCargo, f[b].laboralDireccion, f[b].laboralTelefono, f[b].laboralCorreo].some(texto),
			);
		}
	}
}

/**
 * Estado de un paso a partir de lo que falta en él y de si ya tiene datos. «Datos adicionales» sin ningún familiar en
 * «Cuenta con» no tiene nada que pedir, pero tampoco está «completo»: se muestra vacío.
 */
export function estadoDePaso(f: FichaForm, paso: PasoId, faltan: readonly ItemFalta[]): EstadoPaso {
	if (!faltan.some((i) => i.paso === paso)) {
		const sinFamiliares = !f.familiaresActivos.padre && !f.familiaresActivos.madre && !f.familiaresActivos.apoderado;
		return paso === 'adicionales' && sinFamiliares ? 'vacio' : 'completo';
	}
	return tieneDatosEnPaso(f, paso) ? 'incompleto' : 'vacio';
}

/** Estado de una subpestaña de «Alumno» a partir de lo que falta en ella y de si ya tiene datos. */
export function estadoDeSubpaso(f: FichaForm, subpaso: SubpasoAlumno, faltan: readonly ItemFalta[]): EstadoPaso {
	if (!faltan.some((i) => i.paso === 'alumno' && i.subpaso === subpaso)) return 'completo';
	return tieneDatosEnSubpaso(f, subpaso) ? 'incompleto' : 'vacio';
}

/** Los pasos visibles con su grupo, su estado y, en «alumno», el de cada subpestaña. */
export function pasosConEstado(f: FichaForm, opciones: OpcionesResumen): PasoInfo[] {
	const faltan = faltantes(f, opciones);
	return pasosVisiblesDe(f, opciones.vacacional).map((id) => ({
		id,
		etiqueta: ETIQUETAS_PASO[id],
		grupo: GRUPO_DE_PASO[id],
		estado: estadoDePaso(f, id, faltan),
		subpasos:
			id === 'alumno'
				? subpasosVisiblesDe(opciones.vacacional).map((s) => ({ id: s, etiqueta: ETIQUETAS_SUBPASO[s], estado: estadoDeSubpaso(f, s, faltan) }))
				: [],
	}));
}

/** Agrupa los pasos por grupo (Personas, Inscripción, Datos adicionales), omitiendo los grupos sin pasos visibles. */
export function agruparPasos(pasos: readonly PasoInfo[]): GrupoPasosInfo[] {
	return ORDEN_GRUPOS.map((grupo) => ({ grupo, etiqueta: ETIQUETAS_GRUPO[grupo], pasos: pasos.filter((p) => p.grupo === grupo) })).filter(
		(g) => g.pasos.length > 0,
	);
}
// #endregion

// #region Resumen agrupado
/** Lo que falta, agrupado por paso visible y con totales («Faltan 3 datos para matricular»), más la lista corta de lo necesario. */
export function resumenDeFicha(f: FichaForm, opciones: OpcionesResumen): ResumenFicha {
	const items = faltantes(f, opciones);
	const grupos = pasosVisiblesDe(f, opciones.vacacional).map((paso): GrupoFalta => {
		const propios = items.filter((i) => i.paso === paso);
		const necesarios = propios.filter((i) => i.nivel === 'necesario').length;
		return {
			paso,
			etiqueta: ETIQUETAS_PASO[paso],
			estado: estadoDePaso(f, paso, items),
			items: propios,
			necesarios,
			otros: propios.length - necesarios,
		};
	});
	const visibles = grupos.flatMap((g) => g.items);
	const necesarios = faltantesNecesarios(f, opciones);
	return {
		grupos,
		totales: totalesDe(visibles),
		necesarios,
		otros: visibles.filter((i) => i.nivel === 'otro'),
		siguienteNecesario: necesarios[0] ?? null,
	};
}
// #endregion
