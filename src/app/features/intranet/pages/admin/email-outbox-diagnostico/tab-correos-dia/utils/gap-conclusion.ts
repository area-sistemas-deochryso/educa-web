import type { ConclusionTone } from '@shared/components';

import type { DiagnosticoRazon, EntradaSinCorreoEnviado } from '../models/correos-dia.models';
import { RAZON_LABELS } from '../pipes/razon-label.pipe';

/** Orden de atención: primero lo que se puede resolver ahora. */
export const RAZONES_POR_PRIORIDAD: readonly DiagnosticoRazon[] = [
	'SIN_RASTRO',
	'FALLIDO',
	'BLACKLISTED',
	'SIN_CORREO',
	'PENDIENTE',
];

const QUE_HACER: Record<DiagnosticoRazon, string> = {
	SIN_RASTRO: 'Reencola esos correos.',
	FALLIDO: 'Reencola esos correos o revisa el tipo de fallo.',
	BLACKLISTED: 'Revisa el bloqueo del correo del apoderado.',
	SIN_CORREO: 'Registra el correo del apoderado en matrícula.',
	PENDIENTE: 'Vuelve a actualizar en unos minutos.',
};

export interface GapConclusionInput {
	loading: boolean;
	failed: boolean;
	/** `null` mientras no haya datos. */
	entradasMarcadas: number | null;
	/** Lista completa (sin paginar) de entradas sin correo enviado. */
	rows: readonly EntradaSinCorreoEnviado[];
}

export interface GapConclusion {
	tone: ConclusionTone;
	conclusion: string;
	explanation: string | null;
	/** Causa a filtrar desde la acción principal. */
	cause: DiagnosticoRazon | null;
}

export function buildGapConclusion(input: GapConclusionInput): GapConclusion {
	const { loading, failed, entradasMarcadas, rows } = input;
	const result = (
		tone: ConclusionTone,
		conclusion: string,
		explanation: string | null = null,
		cause: DiagnosticoRazon | null = null,
	): GapConclusion => ({ tone, conclusion, explanation, cause });

	if (loading) return result('unknown', 'Consultando las entradas y sus correos…');
	if (failed) {
		return result('unknown', 'No se pudo cargar el diagnóstico', 'Lo que veas debajo puede ser de la consulta anterior.');
	}
	if (entradasMarcadas === null) return result('unknown', 'Sin datos de la fecha consultada');

	if (rows.length === 0) {
		return entradasMarcadas === 0
			? result('neutral', 'No hay entradas registradas en la fecha')
			: result('ok', 'Ninguna entrada quedó sin su correo');
	}

	const cause = RAZONES_POR_PRIORIDAD.find((r) => rows.some((row) => row.razon === r)) ?? null;
	const count = rows.filter((row) => row.razon === cause).length;
	const urgent = rows.some((row) => ['SIN_RASTRO', 'FALLIDO', 'BLACKLISTED'].includes(row.razon));

	return result(
		urgent ? 'critical' : 'warn',
		rows.length === 1 ? '1 entrada sin correo enviado' : `${rows.length} entradas sin correo enviado`,
		cause ? `Empieza por «${RAZON_LABELS[cause]}» (${count}). ${QUE_HACER[cause]}` : null,
		cause,
	);
}
