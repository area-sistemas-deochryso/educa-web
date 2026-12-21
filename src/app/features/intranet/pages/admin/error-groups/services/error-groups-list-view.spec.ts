import { describe, expect, it } from 'vitest';

import type { ErrorGroupLista } from '../models';
import { buildGroupBars, groupChip, groupDetailRows, groupMeta } from './error-groups-list-view';

function makeGroup(overrides: Partial<ErrorGroupLista> = {}): ErrorGroupLista {
	return {
		id: 1,
		fingerprintCorto: 'abc123',
		severidad: 'CRITICAL',
		mensajeRepresentativo: 'Fallo de prueba',
		url: '/api/test',
		httpStatus: 500,
		errorCode: null,
		origen: 'BACKEND',
		estado: 'NUEVO',
		primeraFecha: '2026-04-25T10:00:00',
		ultimaFecha: '2026-04-25T11:00:00',
		contadorTotal: 10,
		contadorPostResolucion: 0,
		usuariosUnicos: 1,
		rowVersion: 'AAAA',
		...overrides,
	};
}

describe('error-groups-list-view', () => {
	it('chip y línea de contexto en español', () => {
		expect(groupChip(makeGroup())).toEqual({ label: 'Crítico', tone: 'critical' });
		expect(groupMeta(makeGroup())).toBe('10 veces · 1 usuario');
		expect(groupMeta(makeGroup({ contadorPostResolucion: 2 }))).toContain('volvió a ocurrir');
	});

	it('filas del detalle', () => {
		const rows = groupDetailRows(makeGroup());
		expect(rows.map((r) => r.label)).toEqual(['Estado', 'Veces', 'Usuarios', 'Último', 'Origen']);
		expect(rows[3].value).toBe('25/04/2026 11:00');
	});

	it('barras ordenadas y relativas al más repetido', () => {
		const bars = buildGroupBars([makeGroup({ id: 1, contadorTotal: 5 }), makeGroup({ id: 2, contadorTotal: 20 })]);
		expect(bars.map((b) => [b.id, b.percent])).toEqual([
			[2, 100],
			[1, 25],
		]);
		expect(buildGroupBars([])).toEqual([]);
	});
});
