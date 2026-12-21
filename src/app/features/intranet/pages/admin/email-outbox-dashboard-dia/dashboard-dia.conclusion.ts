import type { EmailDashboardResumen } from '@features/intranet/pages/admin/email-outbox-shared';
import type { ConclusionTone } from '@shared/components';

/** Rechazos + retrasos del día a partir de los que se avisa y se escala (referencia gruesa del límite del servidor). */
export const DEFER_FAIL_DAY_WARNING = 20;
export const DEFER_FAIL_DAY_CRITICAL = 50;

export interface DashboardDiaConclusionInput {
	resumen: EmailDashboardResumen | null;
	loading: boolean;
	failed: boolean;
	/** Fecha consultada `YYYY-MM-DD`; `null` = hoy. */
	fecha: string | null;
}

export interface DashboardDiaConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
	hasFailed: boolean;
}

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

export function buildDashboardDiaConclusion(input: DashboardDiaConclusionInput): DashboardDiaConclusion {
	const { resumen, loading, failed, fecha } = input;
	const day = fecha ? fecha.split('-').reverse().join('/') : 'hoy';
	const eyebrow = `Dashboard del día · ${day}`;

	// Al cambiar de fecha (o si falla) lo que queda en memoria es de otro día.
	if (loading || failed || !resumen) {
		const conclusion = loading ? 'Cargando el envío del día' : 'Sin datos del envío del día';
		return { tone: 'unknown', eyebrow, conclusion, explanation: null, hasFailed: false };
	}

	const { enviados, fallidos, deferFailContadorCpanel: rejections } = resumen;
	const waiting = resumen.pendientes + resumen.reintentando;
	const base = { eyebrow, hasFailed: fallidos > 0 };
	const piled =
		rejections >= DEFER_FAIL_DAY_WARNING ? `El servidor acumula ${rejections} rechazos o retrasos en el día.` : null;
	const urgent = rejections >= DEFER_FAIL_DAY_CRITICAL;

	if (fallidos > 0) {
		const sent = `Se enviaron ${enviados}.`;
		return {
			...base,
			tone: urgent || fallidos > enviados ? 'critical' : 'warn',
			conclusion: `${plural(fallidos, 'correo no se entregó', 'correos no se entregaron')} ${fecha ? 'ese día' : 'hoy'}`,
			explanation: piled ? `${sent} ${piled}` : sent,
		};
	}
	if (piled) {
		return { ...base, tone: urgent ? 'critical' : 'warn', conclusion: 'Sin fallidos, pero el servidor está rechazando', explanation: piled };
	}
	if (waiting > 0) {
		return {
			...base,
			tone: 'neutral',
			conclusion: `${plural(enviados, 'correo enviado', 'correos enviados')} y ${waiting} en espera`,
			explanation: 'Sin fallos hasta ahora.',
		};
	}
	if (enviados === 0) {
		return { ...base, tone: 'neutral', conclusion: 'No se registraron envíos', explanation: null };
	}
	return {
		...base,
		tone: 'ok',
		conclusion: `Envío sano: ${plural(enviados, 'correo enviado', 'correos enviados')} sin fallos`,
		explanation: 'Sin correos pendientes en cola.',
	};
}
