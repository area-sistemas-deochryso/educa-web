import type { CalificacionConMiNotaDto } from '../../models';

/** Nota simulada: nota original + nota editada por el estudiante */
export interface NotaSimulada {
	calificacionId: number;
	notaOriginal: number | null;
	notaSimulada: number | null;
	peso: number;
}

/**
 * Nota que cuenta para el promedio (INV-C12): la registrada; sin nota y vencida = 0; sin nota
 * antes del plazo = `null` (no cuenta). La usan la tarjeta y el simulador para que, sin tocar
 * nada, el promedio simulado sea el real. El BE puede omitir `nota` (llega `undefined`).
 */
export function notaEfectiva(e: Pick<CalificacionConMiNotaDto, 'nota' | 'vencida'>): number | null {
	return e.nota ?? (e.vencida ? 0 : null);
}
