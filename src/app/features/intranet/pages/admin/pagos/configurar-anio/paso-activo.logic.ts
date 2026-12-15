// #region Imports
import type { NumeroPaso, PasoAnio } from './configurar-anio.logic';
// #endregion

/**
 * Qué paso de «Configurar año» se ve (P12-bis F3, rediseño 1045). Sin Angular para poder probarla sola.
 * - Hay un solo paso visible a la vez; los otros tres siguen montados pero ocultos, así que no pierden lo escrito.
 * - Al entrar queda visible el paso que la guía marca como el que sigue.
 * - Ya no existe «un paso con cambios nunca se pliega»: con un panel único no hay nada que plegar. Los cambios sin guardar
 *   los avisan el stepper («Sin guardar»), la barra de cambios, el guard de la ruta y `beforeunload`.
 */

// #region Claves
/** Valor de cada paso: `data-paso` del botón del stepper y del panel. */
export type ClavePaso = 'parametros' | 'montos' | 'cronograma' | 'generar';

export const CLAVE_POR_PASO: Readonly<Record<NumeroPaso, ClavePaso>> = {
	1: 'parametros',
	2: 'montos',
	3: 'cronograma',
	4: 'generar',
};
// #endregion

// #region Qué se ve
/** Los pasos de los que se puede leer el estado: mientras alguno carga, «el que sigue» todavía no es confiable. */
export function lecturaTerminada(pasos: readonly PasoAnio[]): boolean {
	return pasos.every((p) => p.estado !== 'cargando');
}

/** Al entrar: el paso que sigue (siempre hay uno solo). */
export function pasoInicial(pasos: readonly PasoAnio[]): ClavePaso {
	return pasos.find((p) => p.actual)?.clave ?? 'parametros';
}

/** Un paso cuenta como listo cuando ya no hay nada que hacer en él: «Listo» (1 a 3) o «Hecho» (4). */
export function pasosListos(pasos: readonly PasoAnio[]): number {
	return pasos.filter((p) => p.estado === 'listo' || p.estado === 'hecho').length;
}

/** «1 de 4 pasos listos». */
export function textoProgreso(pasos: readonly PasoAnio[]): string {
	return `${pasosListos(pasos)} de ${pasos.length} pasos listos`;
}
// #endregion
