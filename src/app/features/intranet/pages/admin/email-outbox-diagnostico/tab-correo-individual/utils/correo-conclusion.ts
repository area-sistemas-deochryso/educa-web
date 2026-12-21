import type { ConclusionTone } from '@shared/components';

import type { EmailDiagnosticoBlacklist, EmailDiagnosticoResumen } from '../models/correo-individual.models';

export interface CorreoConclusionInput {
	loading: boolean;
	failed: boolean;
	resumen: EmailDiagnosticoResumen | null;
	blacklist: EmailDiagnosticoBlacklist | null;
}

export interface CorreoConclusion {
	tone: ConclusionTone;
	conclusion: string;
	explanation: string | null;
}

export function buildCorreoConclusion(input: CorreoConclusionInput): CorreoConclusion {
	const { loading, failed, resumen, blacklist } = input;
	const result = (tone: ConclusionTone, conclusion: string, explanation: string | null = null) => ({
		tone,
		conclusion,
		explanation,
	});

	if (loading) return result('unknown', 'Consultando el correo…');
	if (failed || !resumen) {
		return result('unknown', 'No se pudo consultar el correo', 'Lo que veas debajo es de la consulta anterior.');
	}

	if (blacklist?.estado === 'ACTIVO') {
		return result(
			'critical',
			'Este correo está bloqueado: no recibe envíos',
			'Revisa el motivo del bloqueo antes de desbloquearlo.',
		);
	}
	if (resumen.totalIntentos === 0) return result('neutral', 'No hay envíos registrados a este correo');
	if (resumen.fallidos > 0) {
		return result(
			'warn',
			resumen.fallidos === 1 ? '1 envío fallido a este correo' : `${resumen.fallidos} envíos fallidos a este correo`,
			'Abre el detalle en la historia para ver la causa.',
		);
	}
	if (resumen.pendientes > 0) {
		return result('warn', 'Hay envíos pendientes a este correo', 'Vuelve a consultar en unos minutos.');
	}
	return result('ok', 'El correo no está bloqueado y no tiene envíos fallidos');
}
