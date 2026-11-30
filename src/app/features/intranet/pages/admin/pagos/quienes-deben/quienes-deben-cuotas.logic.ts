import { etiquetaConcepto } from '@shared/utils';

import type { QuienDebeCuota } from '@data/models';

export interface ResumenCuotas {
	/** Concepto común a **todas** las cuotas, ya con su tilde; `null` si hay mezcla o no se conoce. */
	conceptoUnico: string | null;
	/** Frase del encabezado del detalle: «Pensión · 8 cuotas vencidas» o, con mezcla, «3 cuotas vencidas». */
	titulo: string;
}

/**
 * Resume el detalle de un alumno (A3-P09). El concepto va **una vez** en el título solo si todas las cuotas lo comparten:
 * con mezcla (p. ej. matrícula y pensión) la columna «Concepto» sigue siendo necesaria para distinguirlas.
 */
export function resumenCuotas(cuotas: readonly QuienDebeCuota[]): ResumenCuotas {
	const cantidad = `${cuotas.length} ${cuotas.length === 1 ? 'cuota vencida' : 'cuotas vencidas'}`;
	const conceptos = new Set(cuotas.map((c) => etiquetaConcepto(c.concepto)));
	const [unico] = conceptos;
	if (conceptos.size === 1 && unico !== '—') return { conceptoUnico: unico, titulo: `${unico} · ${cantidad}` };
	return { conceptoUnico: null, titulo: cantidad };
}
