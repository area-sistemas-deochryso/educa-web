// #region Imports
import type { BloquePersona, FichaForm } from './ficha-form.model';
import { COLEGIO_PROCEDENCIA_POR_DEFECTO } from './ficha-form.model';
import { documentoNormalizado, personaTieneDatos } from './ficha-form.payload';
import { type ItemFalta, type OpcionesResumen, type TotalesFalta, faltantes, totalesDe } from './ficha-form.resumen';
// #endregion

// #region Tipos
/**
 * Pasos de la ficha. No son lineales: se puede ir a cualquiera sin completar el anterior.
 * - `alumno`: siempre. Datos del alumno y «Cuenta con» / «Vive con» / responsable económico.
 * - `padre`, `madre`, `apoderado`: solo si ese familiar está en «Cuenta con».
 * - `inscripcion`: fecha, método de pago y hermanos.
 * - `mas`: datos laborales y complementarios.
 */
export type PasoId = 'alumno' | 'padre' | 'madre' | 'apoderado' | 'inscripcion' | 'mas';

/** `vacio`: sin datos; `incompleto`: con datos pero faltan; `completo`: no falta nada. */
export type EstadoPaso = 'vacio' | 'incompleto' | 'completo';

export interface PasoInfo {
	id: PasoId;
	etiqueta: string;
	estado: EstadoPaso;
}

export interface GrupoFalta {
	paso: PasoId;
	etiqueta: string;
	estado: EstadoPaso;
	/** Lo que falta en este paso, lo esencial primero. Vacío = nada pendiente. */
	items: ItemFalta[];
	esenciales: number;
	despues: number;
}

export interface ResumenFicha {
	/** Un grupo por paso visible, en el orden de los pasos. */
	grupos: GrupoFalta[];
	totales: TotalesFalta;
	/** Primer dato esencial que falta (para «Ir al siguiente»); `null` si no falta ninguno. */
	siguienteEsencial: ItemFalta | null;
}

/** Orden fijo de los pasos. */
export const ORDEN_PASOS: readonly PasoId[] = ['alumno', 'padre', 'madre', 'apoderado', 'inscripcion', 'mas'];

export const PASO_INICIAL: PasoId = 'alumno';

const ETIQUETAS_PASO: Readonly<Record<PasoId, string>> = {
	alumno: 'Alumno',
	padre: 'Padre',
	madre: 'Madre',
	apoderado: 'Apoderado',
	inscripcion: 'Inscripción',
	mas: 'Más datos',
};
// #endregion

// #region Pasos visibles
export function etiquetaDePaso(paso: PasoId): string {
	return ETIQUETAS_PASO[paso];
}

/** Pasos que se muestran: la ficha reducida del verano solo tiene alumno e inscripción. */
export function pasosVisiblesDe(f: FichaForm, vacacional: boolean): PasoId[] {
	if (vacacional) return ['alumno', 'inscripcion'];
	return ORDEN_PASOS.filter((paso) => paso === 'alumno' || paso === 'inscripcion' || paso === 'mas' || f.familiaresActivos[paso]);
}

/** Si el paso pedido ya no existe (se apagó un familiar, se volvió a la ficha reducida) se vuelve a «alumno». */
export function pasoValido(paso: PasoId, visibles: readonly PasoId[]): PasoId {
	return visibles.includes(paso) ? paso : PASO_INICIAL;
}

/** Paso siguiente o anterior entre los visibles; `null` en los extremos. */
export function pasoVecino(paso: PasoId, visibles: readonly PasoId[], salto: 1 | -1): PasoId | null {
	const i = visibles.indexOf(paso);
	if (i < 0) return null;
	return visibles[i + salto] ?? null;
}
// #endregion

// #region Estado por paso
const texto = (v: string): boolean => v.trim() !== '';

/** ¿La persona ya escribió algo en este paso? Los valores por defecto (año, periodo, fecha de hoy, «Educa») no cuentan. */
function tieneDatosEnPaso(f: FichaForm, paso: PasoId): boolean {
	switch (paso) {
		case 'alumno':
			return (
				documentoNormalizado(f.documentoNumero) !== '' ||
				[f.nombres, f.apellidoPaterno, f.apellidoMaterno, f.telefono, f.telefonoEmergencia, f.preguntarPor, f.domicilio].some(texto) ||
				f.fechaNacimiento !== null ||
				f.sexo !== null ||
				f.gradoId !== null ||
				f.sedeId !== null ||
				f.viveConRol !== null ||
				f.responsableRol !== null ||
				f.familiaresActivos.padre ||
				f.familiaresActivos.madre ||
				f.familiaresActivos.apoderado
			);
		case 'padre':
		case 'madre':
			return personaTieneDatos(f[paso]);
		case 'apoderado':
			return personaTieneDatos(f.apoderado) || texto(f.apoderadoParentesco);
		case 'inscripcion':
			return f.medioPago !== null || f.tieneHermanos || texto(f.hermanosGrado);
		case 'mas': {
			const colegio = f.colegioProcedencia.trim();
			const familiares = (['padre', 'madre', 'apoderado'] as const).filter((b: BloquePersona) => f.familiaresActivos[b]);
			return (
				texto(f.nacionalidad) ||
				(colegio !== '' && colegio !== COLEGIO_PROCEDENCIA_POR_DEFECTO) ||
				f.tieneNecesidadEspecial ||
				familiares.some((b) => [f[b].ocupacion, f[b].laboralCentro, f[b].laboralCargo, f[b].laboralDireccion, f[b].laboralTelefono, f[b].laboralCorreo].some(texto))
			);
		}
	}
}

/** Estado de un paso a partir de lo que falta en él y de si ya tiene datos. */
export function estadoDePaso(f: FichaForm, paso: PasoId, faltan: readonly ItemFalta[]): EstadoPaso {
	if (!faltan.some((i) => i.paso === paso)) return 'completo';
	return tieneDatosEnPaso(f, paso) ? 'incompleto' : 'vacio';
}

/** Los pasos visibles con su estado. */
export function pasosConEstado(f: FichaForm, opciones: OpcionesResumen): PasoInfo[] {
	const faltan = faltantes(f, opciones);
	return pasosVisiblesDe(f, opciones.vacacional).map((id) => ({ id, etiqueta: ETIQUETAS_PASO[id], estado: estadoDePaso(f, id, faltan) }));
}
// #endregion

// #region Resumen agrupado
/** Lo que falta, agrupado por paso visible y con totales («Faltan 3 esenciales»). */
export function resumenDeFicha(f: FichaForm, opciones: OpcionesResumen): ResumenFicha {
	const items = faltantes(f, opciones);
	const grupos = pasosVisiblesDe(f, opciones.vacacional).map((paso): GrupoFalta => {
		const propios = items.filter((i) => i.paso === paso);
		const esenciales = propios.filter((i) => i.nivel === 'esencial').length;
		return {
			paso,
			etiqueta: ETIQUETAS_PASO[paso],
			estado: estadoDePaso(f, paso, items),
			items: propios,
			esenciales,
			despues: propios.length - esenciales,
		};
	});
	const visibles = grupos.flatMap((g) => g.items);
	return { grupos, totales: totalesDe(visibles), siguienteEsencial: visibles.find((i) => i.nivel === 'esencial') ?? null };
}
// #endregion
