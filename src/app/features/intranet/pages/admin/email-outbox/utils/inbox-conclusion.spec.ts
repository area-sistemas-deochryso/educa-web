import { describe, expect, it } from 'vitest';

import { buildInboxConclusion, type InboxConclusionInput } from './inbox-conclusion';

const stats = { total: 100, enviados: 37, fallidos: 63, pendientes: 0, enProceso: 0, porcentajeExito: 37 };
const clean = { ...stats, fallidos: 0 };

function input(over: Partial<InboxConclusionInput> = {}): InboxConclusionInput {
	return { stats, trend: [], ready: true, loading: false, failed: false, hasDateFilter: false, today: '2026-12-21', ...over };
}

describe('buildInboxConclusion', () => {
	it('dice los fallidos del histórico y lo de hoy si la tendencia lo trae', () => {
		const trend = [{ fecha: '2026-12-21T00:00:00', enviados: 2, fallidos: 0, pendientes: 0, total: 2 }];
		const result = buildInboxConclusion(input({ trend }));
		expect(result.eyebrow).toContain('histórico');
		expect(result.conclusion).toBe('63 correos no llegaron a su destinatario');
		expect(result.explanation).toBe('Hoy: 2 enviados y 0 fallidos.');
	});

	it('sin punto de hoy no inventa cifras de hoy', () => {
		expect(buildInboxConclusion(input()).explanation).toBeNull();
	});

	it.each([{ failed: true }, { ready: false }, { loading: true, stats: clean }])(
		'sin dato confiable queda en «unknown»: %o',
		(over) => {
			expect(buildInboxConclusion(input(over)).tone).toBe('unknown');
		},
	);

	it('solo está en orden sin fallidos ni pendientes', () => {
		expect(buildInboxConclusion(input({ stats: clean })).tone).toBe('ok');
		expect(buildInboxConclusion(input({ stats: { ...clean, pendientes: 4 } })).tone).toBe('neutral');
	});
});
