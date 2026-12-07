// #region Imports
import type { NumeroPaso, PasoAnio, SeccionEditable } from './configurar-anio.logic';
// #endregion

/**
 * Qué pasos de «Configurar año» están abiertos en el acordeón (P12-bis F3). Sin Angular para poder probarla sola.
 * - Al entrar queda abierto solo el paso que la guía marca como el que sigue.
 * - Un paso con cambios sin guardar nunca se pliega: plegarlo lo sacaría de la vista con ediciones dentro.
 */

// #region Claves
/** Valor de cada panel del acordeón y `data-paso` de su encabezado. */
export type ClavePaso = SeccionEditable | 'generar';

export const CLAVE_POR_PASO: Readonly<Record<NumeroPaso, ClavePaso>> = {
	1: 'parametros',
	2: 'montos',
	3: 'cronograma',
	4: 'generar',
};

/** El orden en que se muestran los pasos: el acordeón y la guía lo comparten. */
const ORDEN: readonly ClavePaso[] = ['parametros', 'montos', 'cronograma', 'generar'];
// #endregion

// #region Qué queda abierto
/** Los pasos de los que se puede leer el estado: mientras alguno carga, «el que sigue» todavía no es confiable. */
export function lecturaTerminada(pasos: readonly PasoAnio[]): boolean {
	return pasos.every((p) => p.estado !== 'cargando');
}

/** Al entrar: solo el paso que sigue. Los «Listo» quedan plegados con su resumen. */
export function pasosAlEntrar(pasos: readonly PasoAnio[]): ClavePaso[] {
	return pasos.filter((p) => p.actual).map((p) => p.clave);
}

/**
 * Lo que la persona dejó abierto más los pasos con cambios sin guardar, en el orden de los pasos y sin repetir.
 * Se aplica después de cada clic en un encabezado: si intentó plegar un paso editado, vuelve a quedar abierto.
 */
export function conservarSinGuardar(
	elegidos: readonly string[],
	sinGuardar: readonly SeccionEditable[],
): ClavePaso[] {
	return ORDEN.filter((c) => elegidos.includes(c) || (sinGuardar as readonly string[]).includes(c));
}

/** `elegidos` con `clave` agregada, en el orden de los pasos. */
export function abrirPaso(elegidos: readonly ClavePaso[], clave: ClavePaso): ClavePaso[] {
	return conservarSinGuardar([...elegidos, clave], []);
}
// #endregion
