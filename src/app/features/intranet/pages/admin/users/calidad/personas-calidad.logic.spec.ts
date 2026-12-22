import { describe, expect, it } from 'vitest';

import type { AuditoriaCorreoAsistenciaDto } from '../../auditoria-correos/models';
import type { UsuarioLista } from '../models';
import { buildCalidadCards, casosAltasDelMes, casosSinApoderado, casosSinSalon, isSameMonth, openPersonQuery, totalProblemas } from './personas-calidad.logic';

function est(id: number, over: Partial<UsuarioLista> = {}): UsuarioLista {
	return {
		id,
		dni: '46027897',
		nombres: 'Ana',
		apellidos: 'Pérez',
		nombreCompleto: `Pérez, Ana ${id}`,
		rol: 'Estudiante',
		estado: true,
		fechaRegistro: '2026-12-03T10:00:00',
		salonNombre: '3ro A',
		nombreApoderado: 'María Pérez',
		correoApoderado: 'maria@example.com',
		...over,
	};
}

const now = new Date(2026, 11, 22);

describe('personas-calidad.logic', () => {
	it('builds the open-person query used by the directory auto-open contract', () => {
		expect(openPersonQuery(5, 'Estudiante', 'Ana')).toEqual({ autoOpen: 'true', openUserId: 5, openUserRol: 'Estudiante', openUserName: 'Ana' });
	});

	it('flags only active students without salon', () => {
		const casos = casosSinSalon([
			est(1, { salonNombre: undefined }),
			est(2, { salonNombre: '  ' }),
			est(3),
			est(4, { salonNombre: undefined, estado: false }),
			est(5, { salonNombre: undefined, rol: 'Profesor' }),
		]);
		expect(casos.map((c) => c.id)).toEqual(['sin-salon-1', 'sin-salon-2']);
	});

	it('flags active students without guardian name', () => {
		const casos = casosSinApoderado([est(1, { nombreApoderado: '' }), est(2), est(3, { nombreApoderado: undefined, estado: false })]);
		expect(casos.map((c) => c.id)).toEqual(['sin-apoderado-1']);
	});

	it('matches registration month by ISO prefix', () => {
		expect(isSameMonth('2026-12-03T10:00:00', now)).toBe(true);
		expect(isSameMonth('2026-11-30T23:59:00', now)).toBe(false);
		expect(isSameMonth(undefined, now)).toBe(false);
		expect(casosAltasDelMes([est(1), est(2, { fechaRegistro: '2025-12-03T10:00:00' })], now)).toHaveLength(1);
	});

	it('builds five cards and leaves a card null when its source failed', () => {
		const auditoria: AuditoriaCorreoAsistenciaDto[] = [
			{ tipoOrigen: 'Estudiante', entidadId: 9, dni: '***1234', nombreCompleto: 'Luis', correoActual: '', tipoFallo: 'FAILED_NO_EMAIL', razon: 'Sin correo' },
		];
		const cards = buildCalidadCards({ usuarios: null, auditoria }, now);
		expect(cards.map((c) => c.key)).toEqual(['correos', 'dni', 'sin-salon', 'sin-apoderado', 'altas-mes']);
		expect(cards[0].casos).toHaveLength(1);
		expect(cards[0].casos?.[0].queryParams['openUserId']).toBe(9);
		expect(cards.slice(1).every((c) => c.casos === null)).toBe(true);
	});

	it('detects invalid DNI through the existing validation helper and excludes altas from the problem total', () => {
		const cards = buildCalidadCards({ usuarios: [est(1, { dni: '123' }), est(2)], auditoria: [] }, now);
		const dni = cards.find((c) => c.key === 'dni');
		expect(dni?.casos?.map((c) => c.id)).toEqual(['dni-Estudiante-1']);
		expect(totalProblemas(cards)).toBe(1);
	});
});
