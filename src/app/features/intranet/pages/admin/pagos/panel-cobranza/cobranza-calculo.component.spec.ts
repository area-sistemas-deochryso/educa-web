import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { PanelCobranza } from '@data/models';
import { CobranzaCalculoComponent } from './cobranza-calculo.component';

const PANEL: PanelCobranza = {
	fecha: '2026-03-05',
	anio: 2026,
	matriculados: 20,
	conteos: { alDia: 8, pagoParcial: 2, conDeuda: 4, conDatosSinConfirmar: 1, sinCargos: 6 },
	porcentajeAlDia: 57.1,
	porNivel: [],
	dinero: { exigible: 1000, cobradoDeLoExigible: 800, cobradoTotal: 900, porcentaje: 80, saldoVencido: 200, indiceMorosidad: 20 },
	asistencia: { desde: '2026-03-01', hasta: '2026-03-05', universo: 0, asistieron: 0, porcentaje: null },
	aging: [],
	oportuna: { cuotasExigibles: 0, cuotasOportunas: 0, porcentaje: null },
	anioSinParametros: false,
};

function montar(panel: PanelCobranza | null = null) {
	const fixture = TestBed.createComponent(CobranzaCalculoComponent);
	fixture.componentRef.setInput('panel', panel);
	fixture.detectChanges();
	const el = fixture.nativeElement as HTMLElement;
	return {
		fixture,
		el,
		boton: el.querySelector('[data-testid="calculo-toggle"]') as HTMLButtonElement,
		cuerpo: el.querySelector('#calculo-cuerpo') as HTMLElement,
	};
}

describe('CobranzaCalculoComponent · ayuda a un clic', () => {
	it('arranca cerrada y el botón referencia su cuerpo con aria-controls', () => {
		const { boton, cuerpo } = montar();

		expect(boton.getAttribute('aria-expanded')).toBe('false');
		expect(boton.getAttribute('aria-controls')).toBe('calculo-cuerpo');
		expect(cuerpo.hidden).toBe(true);
	});

	it('abre y cierra desde el botón, actualizando aria-expanded', () => {
		const { fixture, boton, cuerpo } = montar();

		boton.click();
		fixture.detectChanges();
		expect(boton.getAttribute('aria-expanded')).toBe('true');
		expect(cuerpo.hidden).toBe(false);

		boton.click();
		fixture.detectChanges();
		expect(boton.getAttribute('aria-expanded')).toBe('false');
		expect(cuerpo.hidden).toBe(true);
	});

	it('explica las cifras y conserva en la ayuda «Pagaron (al día)» y el índice de morosidad (INV-PG10)', () => {
		const { el } = montar(PANEL);
		const texto = el.textContent?.replace(/\s+/g, ' ') ?? '';

		for (const frase of ['al menos un cargo del año', 'adelanto parcial', 'nunca cuenta como deuda', 'no cuentan como «al día»']) {
			expect(texto).toContain(frase);
		}
		expect(el.querySelector('[data-testid="indice-morosidad"]')?.textContent).toContain('20');
		expect(el.querySelector('[data-testid="pagaron-al-dia"]')?.textContent).toContain('8 de 14');
	});

	it('sin panel no inventa cifras: solo las frases', () => {
		const { el } = montar(null);

		expect(el.querySelector('[data-testid="indice-morosidad"]')).toBeNull();
		expect(el.querySelector('[data-testid="pagaron-al-dia"]')).toBeNull();
	});
});
