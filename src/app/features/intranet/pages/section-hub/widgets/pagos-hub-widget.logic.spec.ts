import { describe, expect, it } from 'vitest';

import type { PanelCobranza } from '@data/models';
import { MATRICULA_LISTA } from '@shared/utils';
import { alumnosDeuda1a30, mapAgingChart, mapAtencion, mapKpis, mapSituacionChart } from './pagos-hub-widget.logic';

function panel(over: Partial<PanelCobranza> = {}): PanelCobranza {
	return {
		fecha: '2026-12-22',
		anio: 2026,
		matriculados: 100,
		conteos: { alDia: 80, pagoParcial: 5, conDeuda: 10, conDatosSinConfirmar: 3, sinCargos: 5 },
		porcentajeAlDia: 84.2,
		porNivel: [],
		dinero: { exigible: 1000, cobradoDeLoExigible: 800, cobradoTotal: 900, porcentaje: 80, saldoVencido: 200, indiceMorosidad: 20 },
		asistencia: { desde: '', hasta: '', universo: 0, asistieron: 0, porcentaje: null },
		aging: [
			{ etiqueta: '1-30 días', desde: 1, hasta: 30, saldo: 100, cuotas: 4, alumnos: 4 },
			{ etiqueta: 'Más de 90 días', desde: 91, hasta: null, saldo: 100, cuotas: 2, alumnos: 2 },
		],
		oportuna: { cuotasExigibles: 0, cuotasOportunas: 0, porcentaje: null },
		anioSinParametros: false,
		...over,
	};
}

describe('pagos-hub-widget.logic', () => {
	it('maps the three KPIs with semantic tones', () => {
		const kpis = mapKpis(panel());
		expect(kpis.map((k) => k.id)).toEqual(['saldo-vencido', 'al-dia', 'sin-dato']);
		expect(kpis[0].tone).toBe('danger');
		expect(kpis[1].valor).toBe('84 %');
		expect(kpis[1].tone).toBe('warn');
		expect(kpis[2].titulo).toBe('Cargos por confirmar');
		expect(kpis[2].tone).toBe('warn');
	});

	it('shows green and a dash when nothing is owed or computable', () => {
		const base = panel();
		const kpis = mapKpis(
			panel({
				porcentajeAlDia: null,
				dinero: { ...base.dinero, saldoVencido: 0 },
				conteos: { ...base.conteos, conDatosSinConfirmar: 0 },
			}),
		);
		expect(kpis[0].tone).toBe('success');
		expect(kpis[1].valor).toBe('—');
		expect(kpis[1].tone).toBe('neutral');
		expect(kpis[2].tone).toBe('success');
	});

	it('returns no KPIs when the year has no parameters', () => {
		expect(mapKpis(panel({ anioSinParametros: true }))).toEqual([]);
	});

	it('finds the 1-30 days bucket', () => {
		expect(alumnosDeuda1a30(panel())).toBe(4);
		expect(alumnosDeuda1a30(panel({ aging: [] }))).toBeNull();
	});

	it('builds attention rows and omits empty ones', () => {
		const base = panel();
		const filas = mapAtencion(base, 2);
		expect(filas.map((f) => f.id)).toEqual(['deuda-1-30', 'sin-dato', 'fichas-sin-promover']);
		expect(filas[2].ruta).toBe(MATRICULA_LISTA);
		expect(mapAtencion(panel({ aging: [], conteos: { ...base.conteos, conDatosSinConfirmar: 0 } }), 0)).toEqual([]);
		expect(mapAtencion(null, 1).map((f) => f.id)).toEqual(['fichas-sin-promover']);
	});

	it('builds the situation chart omitting empty segments', () => {
		const data = mapSituacionChart(panel({ conteos: { alDia: 80, pagoParcial: 0, conDeuda: 10, conDatosSinConfirmar: 3, sinCargos: 0 } }));
		expect(data.map((d) => d.label)).toEqual(['Al día', 'Con deuda']);
		expect(mapSituacionChart(null)).toEqual([]);
		expect(mapSituacionChart(panel({ anioSinParametros: true }))).toEqual([]);
	});

	it('builds the aging chart with labels and escalating tone', () => {
		const data = mapAgingChart(panel());
		expect(data.map((d) => d.label)).toEqual(['1-30 días', '+90 días']);
		expect(data.map((d) => d.tone)).toEqual(['warn', 'danger']);
		expect(mapAgingChart(panel({ aging: [] }))).toEqual([]);
	});
});
