// #region Imports
import type { ConceptoConMontos, CuotaCronograma, ParametroAnio } from '@data/models';

import { formatFechaConDia, formatSoles } from '../utils/pagos-format.util';
import { cantidadMontos } from './montos-resumen.logic';
// #endregion

/**
 * Resumen de lo **guardado** de cada paso, para el encabezado del acordeón cuando el paso está plegado (P12-bis F3).
 * La guía ya dice el estado («Listo», «Falta: …»); esto dice los valores. Sin Angular para poder probarla sola.
 * `null` = nada guardado que resumir: el encabezado no muestra línea. «Generar cargos» no tiene resumen propio: el
 * resultado de la visita ya está en su estado.
 */

export interface DatosResumenPasos {
	parametros: ParametroAnio | null;
	conceptos: readonly ConceptoConMontos[];
	cuotas: readonly CuotaCronograma[];
}

export interface ResumenesPasos {
	parametros: string | null;
	montos: string | null;
	cronograma: string | null;
}

/** «Pago mínimo S/ 50.00 · Recargo S/ 10.00». */
export function resumenParametros(parametros: ParametroAnio | null): string | null {
	if (!parametros) return null;
	return `Pago mínimo ${formatSoles(parametros.pagoMinimoPartes)} · Recargo ${formatSoles(parametros.montoRecargo)}`;
}

/** «12 montos guardados»; nada si ningún concepto tiene monto. */
export function resumenMontosGuardados(conceptos: readonly ConceptoConMontos[]): string | null {
	const total = conceptos.reduce((suma, c) => suma + c.montos.length, 0);
	if (total === 0) return null;
	return total === 1 ? '1 monto guardado' : `${cantidadMontos(total)} guardados`;
}

/** «10 cuotas, de lun 02/03/2026 a vie 11/12/2026» (las fechas ISO se ordenan como texto). */
export function resumenCronogramaGuardado(cuotas: readonly CuotaCronograma[]): string | null {
	if (cuotas.length === 0) return null;
	const fechas = cuotas.map((c) => c.fechaVencimiento.slice(0, 10)).sort();
	const cantidad = cuotas.length === 1 ? '1 cuota' : `${cuotas.length} cuotas`;
	return `${cantidad}, de ${formatFechaConDia(fechas[0])} a ${formatFechaConDia(fechas[fechas.length - 1])}`;
}

export function resumenesPasos(d: DatosResumenPasos): ResumenesPasos {
	return {
		parametros: resumenParametros(d.parametros),
		montos: resumenMontosGuardados(d.conceptos),
		cronograma: resumenCronogramaGuardado(d.cuotas),
	};
}
