// #region Imports
import type { ConteoConcepto, GenerarCargosAlumnoPayload, ResultadoGeneracion, VistaPreviaGeneracion } from '@data/models';
import { formatCantidad, formatSoles } from '@shared/utils';
import { describirMotivoOmision, etiquetaConcepto } from '../utils/carga-inicial.logic';
// #endregion

/** Estudiante al que se le ofrece generar matrícula e inscripción (lo aloja el paso 2 del alta de usuario). */
export interface MatriculaOfertaContexto {
	estudianteId: number;
	nombre: string;
	anio: number;
}

// #region Payload
/** La inscripción solo nace para el alumno marcado como nuevo (`INV-PG06`); la matrícula siempre se ofrece. */
export function armarPayloadAlumno(anio: number, estudianteId: number, esNuevo: boolean): GenerarCargosAlumnoPayload {
	return { anio, estudianteId, esNuevo };
}
// #endregion

// #region Lectura de la vista previa
/** Lo que se va a escribir al confirmar. */
export function hayAlgoQueCrear(vp: VistaPreviaGeneracion | null): boolean {
	return (vp?.aCrear ?? 0) > 0;
}

/**
 * Por qué no hay nada que crear, dicho en una frase. `null` si sí hay cargos por crear.
 * - Todo ya existe → idempotencia (repetir no duplica), no es un problema.
 * - Hay omitidos → el motivo del BE (sin parámetros, sin monto, sin salón del año).
 */
export function motivoSinCargos(vp: VistaPreviaGeneracion | null): string | null {
	if (!vp || vp.aCrear > 0) return null;
	if (vp.omitidos.length > 0) return vp.omitidos.map(describirMotivoOmision).join(' ');
	if (vp.yaExisten > 0) return 'Este alumno ya tiene sus cargos de matrícula. No se crea nada nuevo.';
	return 'No hay cargos para crear con esta elección.';
}

/** «1 cargo» / «3 cargos». */
export const cargosTexto = (n: number): string => (n === 1 ? '1 cargo' : `${formatCantidad(n)} cargos`);

/** Línea de resumen sobre la tabla de la vista previa. */
export function resumenOferta(vp: VistaPreviaGeneracion): string {
	if (vp.aCrear === 0) return 'No se crea ningún cargo nuevo.';
	const yaExisten = vp.yaExisten > 0 ? ` (${formatCantidad(vp.yaExisten)} ${vp.yaExisten === 1 ? 'ya existía' : 'ya existían'})` : '';
	return `${vp.aCrear === 1 ? 'Se creará' : 'Se crearán'} ${cargosTexto(vp.aCrear)}${yaExisten}.`;
}

/**
 * Importe que se muestra junto al concepto, solo en lo que se va a crear: en lo que ya existe el BE informa el monto
 * vigente del año, que puede no ser el del cargo creado. Sin dato no se muestra nada, nunca «S/ 0.00».
 */
export function importeVisible(fila: ConteoConcepto): string | null {
	return fila.aCrear > 0 && typeof fila.importeBase === 'number' ? formatSoles(fila.importeBase) : null;
}

export function hayImportes(vp: VistaPreviaGeneracion): boolean {
	return vp.porConcepto.some((fila) => importeVisible(fila) !== null);
}
// #endregion

// #region Resultado
/** Qué se creó, nombrando los conceptos; «ya existían» solo si hubo alguno. */
export function resultadoOferta(res: ResultadoGeneracion, conceptos: readonly string[]): string {
	const nombres = conceptos.length > 0 ? ` (${conceptos.map(etiquetaConcepto).join(' e ')})` : '';
	const yaExisten = res.yaExisten > 0 ? ` ${formatCantidad(res.yaExisten)} ${res.yaExisten === 1 ? 'ya existía' : 'ya existían'}.` : '';
	return `Listo: ${res.creados === 1 ? 'se creó' : 'se crearon'} ${cargosTexto(res.creados)}${nombres}.${yaExisten}`;
}

/** Cada puerta recibe el nombre en un formato («APELLIDOS, NOMBRES» o sin coma): se muestra igual en las dos. */
export const nombreSinComa = (nombre: string): string => nombre.replace(/\s*,\s*/, ' ');
// #endregion

// #region Avisos
export const TITULO_AVISO_SIN_CARGO = 'Matrícula sin cargo';

/** Aviso suave de F7 cuando la persona omite el ofrecimiento: nunca bloquea. */
export function avisoSinCargo(nombre: string): string {
	return `${nombre} quedó matriculado sin cargo de matrícula. Puedes generarlo después desde Pagos › Matrícula y cargos.`;
}

/** Solo un Estudiante con salón y permiso de pagos recibe el ofrecimiento. */
export function debeOfrecerMatricula(rol: string | undefined, salonId: number | null | undefined, puedeGestionarPagos: boolean): boolean {
	return rol === 'Estudiante' && !!salonId && puedeGestionarPagos;
}
// #endregion
