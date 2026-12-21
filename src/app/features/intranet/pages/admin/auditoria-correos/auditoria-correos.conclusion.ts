import type { ConclusionTone } from '@shared/components';

export interface AuditoriaConclusionInput {
	stats: { total: number; estudiantes: number; apoderados: number; profesores: number };
	ready: boolean;
	loading: boolean;
	failed: boolean;
}

export interface AuditoriaConclusion {
	tone: ConclusionTone;
	conclusion: string;
	explanation: string | null;
}

export function buildAuditoriaConclusion({ stats, ready, loading, failed }: AuditoriaConclusionInput): AuditoriaConclusion {
	if (failed || !ready || loading) {
		const conclusion = loading || !ready ? 'Revisando los correos' : 'Sin datos de la validación';
		return { tone: 'unknown', conclusion, explanation: null };
	}

	if (stats.total === 0) {
		return {
			tone: 'ok',
			conclusion: 'No hay correos inválidos que corregir',
			explanation: 'Revisados: estudiantes, apoderados y profesores.',
		};
	}

	const groups = [
		{ label: 'estudiantes', count: stats.estudiantes },
		{ label: 'apoderados', count: stats.apoderados },
		{ label: 'profesores', count: stats.profesores },
	]
		.filter((g) => g.count > 0)
		.map((g) => `${g.label}: ${g.count}`)
		.join(', ');

	return {
		tone: 'warn',
		conclusion: stats.total === 1 ? '1 correo inválido por corregir' : `${stats.total} correos inválidos por corregir`,
		explanation: `El sistema no les envía nada hasta que se corrijan (${groups}).`,
	};
}
