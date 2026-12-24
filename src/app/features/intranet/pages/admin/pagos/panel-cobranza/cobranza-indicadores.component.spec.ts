import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { PagosDinero, PagosOportuna } from '@data/models';
import { CobranzaIndicadoresComponent } from './cobranza-indicadores.component';

const DINERO: PagosDinero = {
	exigible: 2000,
	cobradoDeLoExigible: 1500,
	cobradoTotal: 1600,
	porcentaje: 75,
	saldoVencido: 500,
	indiceMorosidad: 25,
};
const OPORTUNA: PagosOportuna = { cuotasExigibles: 40, cuotasOportunas: 30, porcentaje: 75 };

function montar(over: { dinero?: PagosDinero; oportuna?: PagosOportuna; porcentajeAlDia?: number | null } = {}): HTMLElement {
	const fixture = TestBed.createComponent(CobranzaIndicadoresComponent);
	fixture.componentRef.setInput('dinero', over.dinero ?? DINERO);
	fixture.componentRef.setInput('oportuna', over.oportuna ?? OPORTUNA);
	fixture.componentRef.setInput('porcentajeAlDia', over.porcentajeAlDia === undefined ? 57.1 : over.porcentajeAlDia);
	fixture.componentRef.setInput('alDia', 8);
	fixture.componentRef.setInput('conCargos', 14);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('CobranzaIndicadoresComponent', () => {
	it('muestra los cuatro indicadores con las cifras del BE, sin derivar ninguna (INV-PG10)', () => {
		const el = montar();

		expect(el.querySelectorAll('.indicador')).toHaveLength(4);
		expect(el.querySelector('[data-testid="saldo-vencido"]')?.textContent).toContain('500');
		expect(el.querySelector('[data-testid="cobranza-dinero"]')?.textContent).toContain('75');
		expect(el.querySelector('[data-testid="alumnos-al-dia"]')?.textContent).toContain('57');
		expect(el.querySelector('[data-testid="recaudacion-oportuna"]')?.textContent).toContain('75');
		expect(el.textContent).toContain('8 de 14 con cargos');
		expect(el.textContent).toContain('30 de 40 cuotas');
		expect(el.textContent).toContain('Cobrado de lo vencido');
		expect(el.textContent).toContain('que ya había que cobrar');
		expect(el.textContent).toContain('Cuotas pagadas a tiempo');
		expect(el.textContent).not.toContain('Recaudación oportuna');
	});

	it('un porcentaje null sale como «—», nunca NaN ni 0', () => {
		const el = montar({
			dinero: { ...DINERO, porcentaje: null },
			oportuna: { cuotasExigibles: 0, cuotasOportunas: 0, porcentaje: null },
			porcentajeAlDia: null,
		});
		const texto = el.textContent ?? '';

		expect(el.querySelector('[data-testid="cobranza-dinero"]')?.textContent?.trim()).toBe('—');
		expect(el.querySelector('[data-testid="alumnos-al-dia"]')?.textContent?.trim()).toBe('—');
		expect(el.querySelector('[data-testid="recaudacion-oportuna"]')?.textContent?.trim()).toBe('—');
		expect(texto).not.toContain('NaN');
	});

	it('sin saldo vencido lo dice en lugar de dejar un detalle vacío', () => {
		const el = montar({ dinero: { ...DINERO, saldoVencido: 0 } });

		expect(el.textContent).toContain('Sin deuda vencida a esta fecha.');
	});
});
