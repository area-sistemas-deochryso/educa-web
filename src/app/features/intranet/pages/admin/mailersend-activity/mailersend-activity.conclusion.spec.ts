import { describe, expect, it } from 'vitest';

import { buildMailerSendConclusion, type MailerSendConclusionInput } from './mailersend-activity.conclusion';
import type { MailerSendEmail } from './mailersend-activity.models';

const day = new Date(2026, 11, 21);
const mail = (status: string) => ({ status }) as MailerSendEmail;

function input(over: Partial<MailerSendConclusionInput> = {}): MailerSendConclusionInput {
	return {
		applied: { desde: day, hasta: day, estados: ['queued', 'rejected'], destinatario: '', page: 1 },
		items: [],
		hasNext: false,
		loading: false,
		failed: false,
		today: '2026-12-21',
		estadoLabels: { queued: 'En cola', sent: 'Enviado', delivered: 'Entregado', rejected: 'Rechazado' },
		...over,
	};
}

describe('buildMailerSendConclusion', () => {
	it.each([{ applied: null }, { failed: true }, { loading: true }])('sin respuesta no afirma nada: %o', (over) => {
		expect(buildMailerSendConclusion(input(over)).tone).toBe('unknown');
	});

	it('vacío con el filtro de problemas está en orden y muestra el filtro aplicado', () => {
		const result = buildMailerSendConclusion(input());
		expect(result.tone).toBe('ok');
		expect(result.eyebrow).toContain('hoy');
		expect(result.explanation).toBe('Filtro aplicado: 21/12, estados: En cola, Rechazado.');
	});

	it('vacío con un filtro más angosto no es «en orden»', () => {
		const applied = { desde: day, hasta: day, estados: ['delivered' as const], destinatario: '', page: 1 };
		expect(buildMailerSendConclusion(input({ applied })).tone).toBe('neutral');
	});

	it('con más páginas la cifra es de la página', () => {
		const result = buildMailerSendConclusion(input({ items: [mail('rejected')], hasNext: true }));
		expect(result.conclusion).toBe('1 correo rechazado en esta página');
	});
});
