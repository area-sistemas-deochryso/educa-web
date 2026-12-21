import { describe, expect, it } from 'vitest';

import type { EmailOutboxLista } from '@data/models';

import { inboxChip, inboxDetailRows } from './inbox-row';

function item(over: Partial<EmailOutboxLista>): EmailOutboxLista {
	return {
		id: 1,
		tipo: 'ASISTENCIA',
		estado: 'PROCESSING',
		destinatario: 'foo@x.com',
		asunto: 'Asunto',
		entidadOrigen: null,
		entidadId: null,
		intentos: 1,
		maxIntentos: 5,
		ultimoError: null,
		tipoFallo: null,
		fechaEnvio: null,
		duracionMs: null,
		usuarioReg: 'sistema',
		fechaReg: '2026-12-21T10:00:00',
		correlationId: null,
		...over,
	};
}

describe('inboxChip', () => {
	it('en proceso con error transiente queda pendiente de reintento', () => {
		expect(inboxChip(item({ ultimoErrorTransiente: '4.2.2 mailbox full' })).label).toBe('Pendiente reintento');
	});

	it('en proceso sin error transiente dice «Procesando»', () => {
		expect(inboxChip(item({ ultimoErrorTransiente: null })).label).toBe('Procesando');
	});

	it('un enviado nunca muestra motivo de fallo', () => {
		const sent = item({ estado: 'SENT', ultimoErrorTransiente: '4.2.2 algún error' });
		expect(inboxChip(sent)).toEqual({ label: 'Enviado', tone: 'ok' });
		expect(inboxDetailRows(sent).map((row) => row.label)).not.toContain('Motivo');
	});

	it('un fallido muestra su motivo en urgente', () => {
		const chip = inboxChip(item({ estado: 'FAILED', tipoFallo: 'FAILED_MAILBOX_FULL' }));
		expect(chip.tone).toBe('critical');
		expect(chip.label).not.toBe('Fallido');
	});
});
