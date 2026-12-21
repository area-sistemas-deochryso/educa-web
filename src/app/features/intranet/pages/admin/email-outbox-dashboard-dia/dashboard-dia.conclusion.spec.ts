import { describe, expect, it } from 'vitest';

import { buildDashboardDiaConclusion } from './dashboard-dia.conclusion';

const clean = {
	enviados: 2,
	fallidos: 0,
	pendientes: 0,
	reintentando: 0,
	formatoInvalido: 0,
	sinCorreo: 0,
	blacklisteados: 0,
	throttleHost: 0,
	otrosFallos: 0,
	deferFailContadorCpanel: 0,
};
const loaded = { loading: false, failed: false, fecha: null };

describe('buildDashboardDiaConclusion', () => {
	it.each([{ loading: true }, { failed: true }, { resumen: null }])('sin dato del día no afirma nada: %o', (over) => {
		expect(buildDashboardDiaConclusion({ resumen: clean, ...loaded, ...over }).tone).toBe('unknown');
	});

	it('en orden solo sin fallos, pendientes ni rechazos acumulados', () => {
		expect(buildDashboardDiaConclusion({ resumen: clean, ...loaded }).tone).toBe('ok');
		expect(buildDashboardDiaConclusion({ resumen: { ...clean, pendientes: 1 }, ...loaded }).tone).toBe('neutral');
		expect(buildDashboardDiaConclusion({ resumen: { ...clean, deferFailContadorCpanel: 25 }, ...loaded }).tone).toBe('warn');
	});

	it('con fallos dice cuántos y de qué día', () => {
		const result = buildDashboardDiaConclusion({ resumen: { ...clean, fallidos: 1 }, ...loaded, fecha: '2026-12-20' });
		expect(result.eyebrow).toBe('Dashboard del día · 20/12/2026');
		expect(result.conclusion).toBe('1 correo no se entregó ese día');
		expect(result.hasFailed).toBe(true);
	});

	it('sin envíos no es «en orden»', () => {
		expect(buildDashboardDiaConclusion({ resumen: { ...clean, enviados: 0 }, ...loaded }).tone).toBe('neutral');
	});
});
