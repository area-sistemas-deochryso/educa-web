import { describe, expect, it } from 'vitest';

import { BlacklistConclusionInput, buildBlacklistConclusion } from './blacklist-conclusion';

const build = (overrides: Partial<BlacklistConclusionInput> = {}) =>
	buildBlacklistConclusion({
		loading: false,
		failed: false,
		estadisticas: { total: 4, activas: 4, inactivas: 0 },
		filterEstado: 'activa',
		narrowed: false,
		filteredTotal: 4,
		...overrides,
	});

describe('buildBlacklistConclusion', () => {
	it('sin dato nunca dice que está en orden', () => {
		expect(build({ failed: true })).toMatchObject({ tone: 'unknown', action: 'retry' });
		expect(build({ estadisticas: null }).tone).toBe('unknown');
		expect(build({ loading: true }).tone).toBe('unknown');
	});

	it('sin búsqueda ni motivo cuenta las direcciones activas globales', () => {
		expect(build()).toMatchObject({ tone: 'warn', conclusion: '4 direcciones no reciben avisos', action: null });
	});

	it('con búsqueda usa el total del listado filtrado', () => {
		expect(build({ narrowed: true, filteredTotal: 1 }).conclusion).toBe('1 correo bloqueado con estos filtros');
	});

	it('cero activos sin más filtros está en orden; con filtros no', () => {
		const empty = { total: 0, activas: 0, inactivas: 0 };

		expect(build({ estadisticas: empty }).tone).toBe('ok');
		expect(build({ estadisticas: empty, narrowed: true }).tone).toBe('neutral');
	});

	it('sin filtro de estado ofrece ver solo los activos', () => {
		const result = build({ filterEstado: null, estadisticas: { total: 9, activas: 5, inactivas: 4 } });

		expect(result.conclusion).toBe('5 direcciones no reciben avisos');
		expect(result.explanation).toBe('9 registros en total · 4 despejados.');
		expect(result.action).toBe('only-active');
	});
});
