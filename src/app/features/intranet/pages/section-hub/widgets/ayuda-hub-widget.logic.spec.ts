import { describe, expect, it } from 'vitest';

import type { TicketAdminDto } from '../../admin/ayuda-tickets/models/ticket-admin.models';
import { buildAyudaSummary, formatAge } from './ayuda-hub-widget.logic';

const NOW = new Date(2026, 11, 22, 12, 0, 0);

function ticket(id: number, estado: TicketAdminDto['estado'], hoursAgo: number): TicketAdminDto {
	return {
		id,
		tipoNombre: 'Error',
		descripcion: 'Descripción del problema',
		propuesta: null,
		estado,
		usuarioNombre: 'Ana',
		fechaReg: new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString(),
		fechaMod: null,
		rowVersion: 'x',
	};
}

describe('buildAyudaSummary', () => {
	it('shows all-green KPIs and no attention rows when empty', () => {
		const s = buildAyudaSummary([], NOW);
		expect(s.kpis.map((k) => k.value)).toEqual([0, 0, 0]);
		expect(s.kpis.every((k) => k.tone === 'success')).toBe(true);
		expect(s.attention).toEqual([]);
	});

	it('counts open, new today and stale tickets, ignoring resolved ones', () => {
		const s = buildAyudaSummary(
			[ticket(1, 'PENDIENTE', 1), ticket(2, 'EN_REVISION', 100), ticket(3, 'RESUELTO', 200), ticket(4, 'PENDIENTE', 72)],
			NOW,
		);
		const byKey = Object.fromEntries(s.kpis.map((k) => [k.key, k]));
		expect(byKey['abiertos'].value).toBe(3);
		expect(byKey['nuevosHoy'].value).toBe(1);
		expect(byKey['sinResponder'].value).toBe(2);
		expect(byKey['sinResponder'].tone).toBe('danger');
	});

	it('lists the oldest stale open tickets first, capped at 4', () => {
		const tickets = [1, 2, 3, 4, 5, 6].map((i) => ticket(i, 'PENDIENTE', 50 + i * 10));
		const s = buildAyudaSummary(tickets, NOW);
		expect(s.attention).toHaveLength(4);
		expect(s.attention[0].id).toBe(6);
	});
});

describe('formatAge', () => {
	it('formats hours and days', () => {
		expect(formatAge(0.2)).toBe('hace menos de 1 h');
		expect(formatAge(5.9)).toBe('hace 5 h');
		expect(formatAge(72)).toBe('hace 3 días');
	});
});
