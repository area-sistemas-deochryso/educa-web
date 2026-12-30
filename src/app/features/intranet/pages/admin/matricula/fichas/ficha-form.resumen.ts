// #region Imports
import type { BloquePersona, FichaForm } from './ficha-form.model';
import { documentoNormalizado } from './ficha-form.payload';
import type { PasoId } from './ficha-form.pasos';
import { faltaParaPromover, tieneDniPostulante } from './ficha-form.validation';
// #endregion

// #region Tipos
/** `esencial`: identificar al alumno y poder contactar a su familia. `despues`: el resto relevante, sin urgencia. */
export type NivelFalta = 'esencial' | 'despues';

/** Un dato que falta, listo para mostrarlo y llevar a la persona al campo. */
export interface ItemFalta {
	paso: PasoId;
	/** Campo del formulario: `telefono`, `gradoId`… del alumno; `padre.telefono`… de un familiar. */
	campo: string;
	etiqueta: string;
	nivel: NivelFalta;
	/** Sin este dato no se puede matricular al alumno (lo exige la promoción de la ficha). */
	paraPromover: boolean;
}

export interface OpcionesResumen {
	/** Ficha reducida del verano: solo se piden los pasos «alumno» e «inscripción». */
	vacacional: boolean;
}

export interface TotalesFalta {
	esenciales: number;
	despues: number;
	total: number;
	/** «Faltan 3 esenciales», «Falta 1 esencial» o «Lo esencial está completo». */
	texto: string;
}
// #endregion

// #region Etiquetas
const DE_FAMILIAR: Readonly<Record<BloquePersona, string>> = { padre: 'del padre', madre: 'de la madre', apoderado: 'del apoderado' };
const COMO_FAMILIAR: Readonly<Record<BloquePersona, string>> = { padre: 'el padre', madre: 'la madre', apoderado: 'el apoderado' };

const BLOQUE_DE_RESPONSABLE = { PADRE: 'padre', MADRE: 'madre', APODERADO: 'apoderado' } as const;

const vacio = (v: string): boolean => v.trim() === '';

/** Texto de «Faltan N esenciales» según el total. */
export function textoEsenciales(esenciales: number): string {
	if (esenciales === 0) return 'Lo esencial está completo';
	return esenciales === 1 ? 'Falta 1 esencial' : `Faltan ${esenciales} esenciales`;
}

export function totalesDe(items: readonly ItemFalta[]): TotalesFalta {
	const esenciales = items.filter((i) => i.nivel === 'esencial').length;
	return { esenciales, despues: items.length - esenciales, total: items.length, texto: textoEsenciales(esenciales) };
}
// #endregion

// #region Qué falta
/**
 * Todo lo que falta de la ficha, con prioridad. Esencial: identificar al alumno (DNI o nombres y apellido paterno),
 * grado, sede, teléfono de contacto, y —con la ficha completa— responsable económico elegido y su teléfono o correo.
 * Después: el resto relevante, incluido lo que exige matricular al alumno (`faltaParaPromover`). Puro y sin Angular.
 * Los familiares que no están en «Cuenta con» no se piden. Orden: por paso y, dentro de cada uno, lo esencial primero.
 */
export function faltantes(f: FichaForm, opciones: OpcionesResumen): ItemFalta[] {
	const items: ItemFalta[] = [];
	const add = (paso: PasoId, campo: string, etiqueta: string, nivel: NivelFalta, paraPromover = false): void => {
		items.push({ paso, campo, etiqueta, nivel, paraPromover });
	};
	const tiene = (paso: PasoId, campo: string): boolean => items.some((i) => i.paso === paso && i.campo === campo);

	// --- Alumno: lo esencial
	const sinNombres = vacio(f.nombres);
	const sinPaterno = vacio(f.apellidoPaterno);
	if (!tieneDniPostulante(f)) {
		if (sinNombres && sinPaterno) add('alumno', 'documentoNumero', 'DNI del alumno (o sus nombres y apellido paterno)', 'esencial', true);
		else if (sinNombres) add('alumno', 'nombres', 'Nombres del alumno', 'esencial', true);
		else if (sinPaterno) add('alumno', 'apellidoPaterno', 'Apellido paterno del alumno', 'esencial', true);
	}
	if (f.gradoId === null) add('alumno', 'gradoId', 'Grado del alumno', 'esencial');
	if (f.sedeId === null) add('alumno', 'sedeId', 'Sede', 'esencial');
	if (vacio(f.telefono)) add('alumno', 'telefono', 'Teléfono de contacto del alumno', 'esencial');

	const activos = (['padre', 'madre', 'apoderado'] as const).filter((b) => f.familiaresActivos[b]);
	const responsable =
		f.responsableRol !== null && f.responsableRol !== 'OTRO' && f.familiaresActivos[BLOQUE_DE_RESPONSABLE[f.responsableRol]]
			? BLOQUE_DE_RESPONSABLE[f.responsableRol]
			: null;
	let contactoResponsableEsencial = false;
	if (!opciones.vacacional) {
		if (responsable === null) {
			add(
				'alumno',
				'responsableRol',
				activos.length === 0 ? 'Con quién cuenta el alumno y cuál es el responsable económico' : 'Responsable económico',
				'esencial',
			);
		} else {
			const persona = f[responsable];
			if (vacio(persona.telefono) && vacio(persona.correo) && vacio(f.responsableCorreo)) {
				add(responsable, `${responsable}.telefono`, `Teléfono o correo del responsable económico (${COMO_FAMILIAR[responsable]})`, 'esencial');
				contactoResponsableEsencial = true;
			}
		}
	}

	// --- Alumno: después
	if (vacio(f.telefonoEmergencia)) add('alumno', 'telefonoEmergencia', 'Teléfono de emergencia', 'despues');
	if (!opciones.vacacional) {
		if (f.fechaNacimiento === null) add('alumno', 'fechaNacimiento', 'Fecha de nacimiento del alumno', 'despues');
		if (f.sexo === null) add('alumno', 'sexo', 'Sexo del alumno', 'despues');
		if (vacio(f.domicilio)) add('alumno', 'domicilio', 'Dirección del alumno', 'despues');
		if (activos.length > 0 && f.viveConRol === null) add('alumno', 'viveConRol', 'Con quién vive el alumno', 'despues');
		if (vacio(f.preguntarPor)) add('alumno', 'preguntarPor', 'Preguntar por', 'despues');
	}

	// --- Familiares
	if (!opciones.vacacional) {
		for (const bloque of activos) {
			const p = f[bloque];
			const de = DE_FAMILIAR[bloque];
			if (documentoNormalizado(p.documentoNumero) === '') add(bloque, `${bloque}.documentoNumero`, `Documento ${de}`, 'despues');
			if (vacio(p.nombres)) add(bloque, `${bloque}.nombres`, `Nombres ${de}`, 'despues');
			if (vacio(p.apellidoPaterno)) add(bloque, `${bloque}.apellidoPaterno`, `Apellido paterno ${de}`, 'despues');
			if (vacio(p.telefono) && !(contactoResponsableEsencial && bloque === responsable)) {
				add(bloque, `${bloque}.telefono`, `Teléfono ${de}`, 'despues');
			}
			if (bloque !== responsable && vacio(p.correo)) add(bloque, `${bloque}.correo`, `Correo ${de}`, 'despues');
			if (bloque === 'apoderado' && vacio(f.apoderadoParentesco)) {
				add('apoderado', 'apoderadoParentesco', 'Parentesco del apoderado (tía, abuelo…)', 'despues');
			}
		}
		// El correo del responsable agrupa a los hermanos: se pide aparte del correo de la persona.
		if (responsable !== null && vacio(f.responsableCorreo) && !contactoResponsableEsencial) {
			add(responsable, 'responsableCorreo', 'Correo del responsable económico', 'despues');
		}
	}

	// --- Inscripción
	if (f.fechaInscripcion === null) add('inscripcion', 'fechaInscripcion', 'Fecha de inscripción', 'despues');
	if (f.medioPago === null) add('inscripcion', 'medioPago', 'Método de pago', 'despues');
	if (!opciones.vacacional && f.tieneHermanos && vacio(f.hermanosGrado)) {
		add('inscripcion', 'hermanosGrado', 'Grado de los hermanos', 'despues');
	}

	// --- Más datos
	if (!opciones.vacacional) {
		if (vacio(f.nacionalidad)) add('mas', 'nacionalidad', 'Nacionalidad del alumno', 'despues');
		if (vacio(f.colegioProcedencia)) add('mas', 'colegioProcedencia', 'Colegio de procedencia', 'despues');
		if (f.tieneNecesidadEspecial && vacio(f.necesidadEspecialDetalle)) {
			add('mas', 'necesidadEspecialDetalle', 'Detalle de la necesidad especial', 'despues');
		}
		for (const bloque of activos) {
			const p = f[bloque];
			if (vacio(p.ocupacion)) add('mas', `${bloque}.ocupacion`, `Ocupación ${DE_FAMILIAR[bloque]}`, 'despues');
			if (vacio(p.laboralCentro)) add('mas', `${bloque}.laboralCentro`, `Lugar de trabajo ${DE_FAMILIAR[bloque]}`, 'despues');
		}
	}

	// --- Lo que exige matricular (nunca falta por no estar en la lista de arriba)
	for (const falta of faltaParaPromover(f).filter((x) => x.nivel === 'exigido')) {
		if (falta.clave === 'nombre') {
			if (sinNombres && !tiene('alumno', 'nombres') && !tiene('alumno', 'documentoNumero')) add('alumno', 'nombres', 'Nombres del alumno', 'despues', true);
			if (sinPaterno && !tiene('alumno', 'apellidoPaterno') && !tiene('alumno', 'documentoNumero')) {
				add('alumno', 'apellidoPaterno', 'Apellido paterno del alumno', 'despues', true);
			}
		} else if (falta.clave === 'documento' && !tiene('alumno', 'documentoNumero')) {
			const otroDocumento = documentoNormalizado(f.documentoNumero) !== '';
			add(
				'alumno',
				otroDocumento ? 'documentoTipo' : 'documentoNumero',
				otroDocumento ? 'DNI del alumno (con otro documento no se puede matricular)' : 'DNI del alumno (para matricularlo)',
				'despues',
				true,
			);
		}
	}

	const orden: Record<NivelFalta, number> = { esencial: 0, despues: 1 };
	const pasos: PasoId[] = ['alumno', 'padre', 'madre', 'apoderado', 'inscripcion', 'mas'];
	return items
		.map((item, i) => ({ item, i }))
		.sort((a, b) => pasos.indexOf(a.item.paso) - pasos.indexOf(b.item.paso) || orden[a.item.nivel] - orden[b.item.nivel] || a.i - b.i)
		.map(({ item }) => item);
}
// #endregion
