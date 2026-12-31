// #region Imports
import { bloquesDeRoles, responsablesActivos } from './ficha-form.familia';
import type { BloquePersona, FichaForm } from './ficha-form.model';
import { documentoNormalizado } from './ficha-form.payload';
import type { PasoId, SubpasoAlumno } from './ficha-form.pasos';
import { faltaParaPromover, tieneDniPostulante } from './ficha-form.validation';
// #endregion

// #region Tipos
/**
 * `necesario`: lo inmediato para matricular (identificar al alumno, grado, el teléfono del apoderado, responsable económico y su
 * contacto; la sede ya no se pide: el servidor completa con la principal, xrepo-131 F10). `otro`: el resto, útil pero sin urgencia.
 */
export type NivelFalta = 'necesario' | 'otro';

/** Un dato que falta, listo para mostrarlo y llevar a la persona al campo (paso y, en «Alumno», subpestaña). */
export interface ItemFalta {
	paso: PasoId;
	/** Subpestaña de «Alumno» donde se completa; `null` en los demás pasos. */
	subpaso: SubpasoAlumno | null;
	/** Campo del formulario: `telefono`, `gradoId`… del alumno; `padre.telefono`… de un familiar. */
	campo: string;
	etiqueta: string;
	nivel: NivelFalta;
	/** Sin este dato no se puede promover al alumno (lo exige la promoción de la ficha). */
	paraPromover: boolean;
}

export interface OpcionesResumen {
	/** Ficha reducida del verano: solo se piden los pasos «alumno» e «inscripción». */
	vacacional: boolean;
}

export interface TotalesFalta {
	necesarios: number;
	otros: number;
	total: number;
	/** «Faltan 3 datos para matricular», «Falta 1 dato para matricular» o «Listo para matricular». */
	texto: string;
}
// #endregion

// #region Etiquetas
const DE_FAMILIAR: Readonly<Record<BloquePersona, string>> = { padre: 'del padre', madre: 'de la madre', apoderado: 'del apoderado' };
const COMO_FAMILIAR: Readonly<Record<BloquePersona, string>> = { padre: 'el padre', madre: 'la madre', apoderado: 'el apoderado' };

const vacio = (v: string): boolean => v.trim() === '';

/** Texto de «Faltan N datos para matricular» según el total de necesarios. */
export function textoNecesarios(necesarios: number): string {
	if (necesarios === 0) return 'Listo para matricular';
	return necesarios === 1 ? 'Falta 1 dato para matricular' : `Faltan ${necesarios} datos para matricular`;
}

export function totalesDe(items: readonly ItemFalta[]): TotalesFalta {
	const necesarios = items.filter((i) => i.nivel === 'necesario').length;
	return { necesarios, otros: items.length - necesarios, total: items.length, texto: textoNecesarios(necesarios) };
}
// #endregion

// #region Qué falta
/**
 * Todo lo que falta de la ficha, en el orden en que se descubre (el de prioridad de «necesario»). Necesario para
 * matricular: identificar al alumno (DNI o nombres y apellido paterno), grado, un teléfono de contacto (el del apoderado o
 * el de un familiar) y —con la ficha completa— responsable económico elegido y su contacto (teléfono o
 * correo). Otros: el resto relevante, incluido lo que exige promover al alumno (`faltaParaPromover`). Los familiares que
 * no están en «Cuenta con» no se piden. Puro y sin Angular.
 */
function reunirFaltantes(f: FichaForm, opciones: OpcionesResumen): ItemFalta[] {
	const items: ItemFalta[] = [];
	const add = (paso: PasoId, subpaso: SubpasoAlumno | null, campo: string, etiqueta: string, nivel: NivelFalta, paraPromover = false): void => {
		items.push({ paso, subpaso, campo, etiqueta, nivel, paraPromover });
	};
	const tiene = (paso: PasoId, campo: string): boolean => items.some((i) => i.paso === paso && i.campo === campo);

	const activos = (['padre', 'madre', 'apoderado'] as const).filter((b) => f.familiaresActivos[b]);
	const responsables = bloquesDeRoles(responsablesActivos(f));

	// --- Necesario para matricular
	const sinNombres = vacio(f.nombres);
	const sinPaterno = vacio(f.apellidoPaterno);
	if (!tieneDniPostulante(f)) {
		if (sinNombres && sinPaterno) add('alumno', 'datos', 'documentoNumero', 'DNI del alumno (o sus nombres y apellido paterno)', 'necesario', true);
		else if (sinNombres) add('alumno', 'datos', 'nombres', 'Nombres del alumno', 'necesario', true);
		else if (sinPaterno) add('alumno', 'datos', 'apellidoPaterno', 'Apellido paterno del alumno', 'necesario', true);
	}
	if (f.gradoId === null) add('inscripcion', null, 'gradoId', 'Grado del alumno', 'necesario');

	const hayTelefono = !vacio(f.telefono) || activos.some((b) => !vacio(f[b].telefono));
	if (!hayTelefono) add('alumno', 'contacto', 'telefono', 'Teléfono del apoderado', 'necesario');

	let contactoResponsableNecesario: BloquePersona | null = null;
	if (!opciones.vacacional) {
		if (responsables.length === 0) {
			add(
				'alumno',
				'familia',
				'responsableRoles',
				activos.length === 0 ? 'Con quién cuenta el alumno y cuál es el responsable económico' : 'Responsable económico',
				'necesario',
			);
		} else {
			const hayContacto = !vacio(f.responsableCorreo) || responsables.some((b) => !vacio(f[b].telefono) || !vacio(f[b].correo));
			if (!hayContacto) {
				const primero = responsables[0];
				const quien = responsables.length === 1 ? COMO_FAMILIAR[primero] : 'alguno de los responsables';
				add(primero, null, `${primero}.telefono`, `Teléfono o correo del responsable económico (${quien})`, 'necesario');
				contactoResponsableNecesario = primero;
			}
		}
	}

	// --- Alumno: otros
	if (f.tieneNecesidadEspecial && vacio(f.necesidadEspecialDetalle)) {
		add('alumno', 'datos', 'necesidadEspecialDetalle', 'Detalle de la necesidad especial', 'otro');
	}
	if (!opciones.vacacional) {
		if (f.fechaNacimiento === null) add('alumno', 'datos', 'fechaNacimiento', 'Fecha de nacimiento del alumno', 'otro');
		if (f.sexo === null) add('alumno', 'datos', 'sexo', 'Sexo del alumno', 'otro');
		if (vacio(f.nacionalidad)) add('alumno', 'datos', 'nacionalidad', 'Nacionalidad del alumno', 'otro');
		if (activos.length > 0 && f.viveConRoles.length === 0) add('alumno', 'familia', 'viveConRoles', 'Con quién vive el alumno', 'otro');
		if (vacio(f.domicilio)) add('alumno', 'contacto', 'domicilio', 'Dirección del alumno', 'otro');
		if (vacio(f.preguntarPor)) add('alumno', 'contacto', 'preguntarPor', 'Preguntar por', 'otro');
	}

	// --- Familiares: otros
	if (!opciones.vacacional) {
		for (const bloque of activos) {
			const p = f[bloque];
			const de = DE_FAMILIAR[bloque];
			if (documentoNormalizado(p.documentoNumero) === '') add(bloque, null, `${bloque}.documentoNumero`, `Documento ${de}`, 'otro');
			if (vacio(p.nombres)) add(bloque, null, `${bloque}.nombres`, `Nombres ${de}`, 'otro');
			if (vacio(p.apellidoPaterno)) add(bloque, null, `${bloque}.apellidoPaterno`, `Apellido paterno ${de}`, 'otro');
			if (vacio(p.telefono) && contactoResponsableNecesario !== bloque) add(bloque, null, `${bloque}.telefono`, `Teléfono ${de}`, 'otro');
			if (!responsables.includes(bloque) && vacio(p.correo)) add(bloque, null, `${bloque}.correo`, `Correo ${de}`, 'otro');
			if (bloque === 'apoderado' && vacio(f.apoderadoParentesco)) {
				add('apoderado', null, 'apoderadoParentesco', 'Parentesco del apoderado (tía, abuelo…)', 'otro');
			}
		}
		// El correo del responsable agrupa a los hermanos: se pide aparte del correo de la persona.
		if (responsables.length > 0 && vacio(f.responsableCorreo) && contactoResponsableNecesario === null) {
			add('alumno', 'familia', 'responsableCorreo', 'Correo del responsable económico', 'otro');
		}
	}

	// --- Inscripción: otros
	if (f.fechaInscripcion === null) add('inscripcion', null, 'fechaInscripcion', 'Fecha de inscripción', 'otro');
	if (f.medioPago === null) add('inscripcion', null, 'medioPago', 'Método de pago', 'otro');
	if (!opciones.vacacional) {
		if (vacio(f.colegioProcedencia)) add('inscripcion', null, 'colegioProcedencia', 'Colegio de procedencia', 'otro');
		if (f.tieneHermanos && vacio(f.hermanosGrado)) add('inscripcion', null, 'hermanosGrado', 'Grado de los hermanos', 'otro');
	}

	// --- Datos adicionales: otros
	if (!opciones.vacacional) {
		for (const bloque of activos) {
			const p = f[bloque];
			if (vacio(p.ocupacion)) add('adicionales', null, `${bloque}.ocupacion`, `Ocupación ${DE_FAMILIAR[bloque]}`, 'otro');
			if (vacio(p.laboralCentro)) add('adicionales', null, `${bloque}.laboralCentro`, `Lugar de trabajo ${DE_FAMILIAR[bloque]}`, 'otro');
		}
	}

	// --- Lo que exige promover (nunca falta por no estar en la lista de arriba)
	for (const falta of faltaParaPromover(f).filter((x) => x.nivel === 'exigido')) {
		if (falta.clave === 'nombre') {
			if (sinNombres && !tiene('alumno', 'nombres') && !tiene('alumno', 'documentoNumero')) add('alumno', 'datos', 'nombres', 'Nombres del alumno', 'otro', true);
			if (sinPaterno && !tiene('alumno', 'apellidoPaterno') && !tiene('alumno', 'documentoNumero')) {
				add('alumno', 'datos', 'apellidoPaterno', 'Apellido paterno del alumno', 'otro', true);
			}
		} else if (falta.clave === 'tipoVerano' && !tiene('inscripcion', 'tipoVerano')) {
			add('inscripcion', null, 'tipoVerano', 'Tipo de verano (nivelación, reforzamiento o adelanto)', 'otro', true);
		} else if (falta.clave === 'documento' && !tiene('alumno', 'documentoNumero')) {
			const otroDocumento = documentoNormalizado(f.documentoNumero) !== '';
			add(
				'alumno',
				'datos',
				otroDocumento ? 'documentoTipo' : 'documentoNumero',
				otroDocumento ? 'DNI del alumno (con otro documento no se puede matricular)' : 'DNI del alumno (para matricularlo)',
				'otro',
				true,
			);
		}
	}
	return items;
}

/** Lo que falta, ordenado por paso y, dentro de cada uno, lo necesario primero. */
export function faltantes(f: FichaForm, opciones: OpcionesResumen): ItemFalta[] {
	const orden: Record<NivelFalta, number> = { necesario: 0, otro: 1 };
	const pasos: PasoId[] = ['alumno', 'padre', 'madre', 'apoderado', 'inscripcion', 'adicionales'];
	return reunirFaltantes(f, opciones)
		.map((item, i) => ({ item, i }))
		.sort((a, b) => pasos.indexOf(a.item.paso) - pasos.indexOf(b.item.paso) || orden[a.item.nivel] - orden[b.item.nivel] || a.i - b.i)
		.map(({ item }) => item);
}

/**
 * Lo inmediatamente necesario para matricular, en orden de prioridad (identificar al alumno, grado, teléfono,
 * responsable y su contacto). Lista corta: es lo que el resumen muestra siempre.
 */
export function faltantesNecesarios(f: FichaForm, opciones: OpcionesResumen): ItemFalta[] {
	return reunirFaltantes(f, opciones).filter((i) => i.nivel === 'necesario');
}

/** Todo lo demás que falta (se muestra tras «Ver más»), ordenado por paso. */
export function faltantesOtros(f: FichaForm, opciones: OpcionesResumen): ItemFalta[] {
	return faltantes(f, opciones).filter((i) => i.nivel === 'otro');
}
// #endregion
