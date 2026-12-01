// #region Imports
import { listaLegible } from './seccion.logic';
// #endregion

/**
 * Lectura y validación de lo escrito en «Parámetros» (P-F12 C1-P02). Nada se corrige en silencio: lo que no se
 * puede leer se explica. Las reglas son las de `parametrosValidos` (obligatorios, no negativos, dos decimales).
 */

export interface LecturaImporte {
	/** `null` si el campo está vacío o lo escrito no vale. */
	valor: number | null;
	/** Por qué no vale; `null` si vale o está vacío. */
	error: string | null;
}

const ERROR_NEGATIVO = 'El monto no puede ser negativo.';
const ERROR_FORMATO =
	'Escribe solo el número, con punto o coma para los céntimos (por ejemplo, 20.50).';
const ERROR_DECIMALES =
	'Usa como máximo dos decimales y no escribas separador de miles (por ejemplo, 1234.50).';
export const ERROR_OBLIGATORIO = 'Escribe un monto; puede ser 0.00.';

export function leerImporte(texto: string): LecturaImporte {
	const t = texto.trim().replace(/^s\/\s*/i, '');
	if (t === '') return { valor: null, error: null };
	if (t.startsWith('-')) return { valor: null, error: ERROR_NEGATIVO };
	const partes = /^(\d+)(?:[.,](\d*))?$/.exec(t);
	if (!partes) return { valor: null, error: ERROR_FORMATO };
	const [, entero = '', fraccion = ''] = partes;
	if (fraccion.length > 2) return { valor: null, error: ERROR_DECIMALES };
	return { valor: Number(`${entero}.${fraccion || '0'}`), error: null };
}

/** Lo guardado tal como se muestra en el campo; vacío si no hay nada. */
export const textoImporte = (valor: number | null | undefined): string =>
	valor === null || valor === undefined ? '' : valor.toFixed(2);

export interface EstadoFormularioParametros {
	/** Nombres de los campos obligatorios vacíos o con un valor que no vale. */
	camposPorCorregir: readonly string[];
	fechaEnAnio: boolean;
	hayCambios: boolean;
}

/** Por qué «Guardar parámetros» está apagado; `null` si se puede guardar. */
export function motivoNoGuardarParametros(e: EstadoFormularioParametros): string | null {
	const campos = e.camposPorCorregir.map((c) => `«${c}»`);
	if (!e.fechaEnAnio) campos.push('«Fecha inicial del sistema»');
	if (campos.length > 0) return `Para guardar, completa o corrige ${listaLegible(campos)}.`;
	return e.hayCambios ? null : 'No hay cambios que guardar.';
}
