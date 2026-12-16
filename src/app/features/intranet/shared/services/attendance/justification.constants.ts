export const JUSTIFICATION_REASONS = ['Salud', 'Trámite', 'Otro'] as const;

/** La observación admite 500 caracteres y el servidor antepone «Justificado: ». */
export const JUSTIFICATION_DETAIL_MAX_LENGTH = 450;

/** Observación lista para enviar (`INV-AD11`): `[Motivo] texto`. */
export function buildJustification(reason: string, detail: string): string {
	return `[${reason}] ${detail.trim()}`.trim();
}
