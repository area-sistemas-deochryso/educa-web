import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { PagosAgingTramo, PagosDinero } from '@data/models';
import { CobranzaAntiguedadComponent } from './cobranza-antiguedad.component';

const AGING: PagosAgingTramo[] = [
	{ etiqueta: '1 a 30 días', desde: 1, hasta: 30, saldo: 300, cuotas: 3, alumnos: 2 },
	{ etiqueta: '31 a 60 días', desde: 31, hasta: 60, saldo: 150, cuotas: 1, alumnos: 1 },
	{ etiqueta: '61 a 90 días', desde: 61, hasta: 90, saldo: 0, cuotas: 0, alumnos: 0 },
	{ etiqueta: 'Más de 90 días', desde: 91, hasta: null, saldo: 50, cuotas: 1, alumnos: 1 },
];

const DINERO: PagosDinero = {
	exigible: 2000,
	cobradoDeLoExigible: 1500,
	cobradoTotal: 1600,
	porcentaje: 75,
	saldoVencido: 500,
	indiceMorosidad: 25,
};

function montar(aging: PagosAgingTramo[], dinero: PagosDinero): HTMLElement {
	const fixture = TestBed.createComponent(CobranzaAntiguedadComponent);
	fixture.componentRef.setInput('aging', aging);
	fixture.componentRef.setInput('dinero', dinero);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('CobranzaAntiguedadComponent', () => {
	it('los tramos son los del BE y su saldo suma el saldo vencido (INV-PG19)', () => {
		const el = montar(AGING, DINERO);
		const etiquetas = [...el.querySelectorAll('.tramo__head span:first-child')].map((e) => e.textContent?.trim());

		expect(etiquetas).toEqual(AGING.map((t) => t.etiqueta));
		expect(AGING.reduce((s, t) => s + t.saldo, 0)).toBe(DINERO.saldoVencido);
		expect(el.querySelector('[data-testid="saldo-vencido"]')?.textContent).toContain('500');
	});

	it('el ancho de cada barra es relativo al mayor tramo y el tramo vacío no dibuja nada', () => {
		const el = montar(AGING, DINERO);
		const anchos = [...el.querySelectorAll<HTMLElement>('.tramo__relleno')].map((b) => parseFloat(b.style.width));

		expect(anchos[0]).toBe(100);
		expect(anchos[1]).toBe(50);
		expect(anchos[2]).toBe(0);
		expect(anchos[3]).toBeCloseTo(16.67, 1);
	});

	it('cada tramo dice su cifra en texto (cuotas y alumnos), no solo con la barra', () => {
		const el = montar(AGING, DINERO);

		expect(el.querySelector('.tramo__detalle')?.textContent).toContain('3 cuotas · 2 alumnos');
	});

	it('sin saldo vencido no hay barras y se dice', () => {
		const el = montar([], { ...DINERO, saldoVencido: 0 });

		expect(el.querySelector('.tramos')).toBeNull();
		expect(el.textContent).toContain('Sin deuda vencida a esta fecha.');
	});

	it('muestra la cobranza por dinero y «—», nunca «NaN», si el porcentaje es null (INV-PG10)', () => {
		const el = montar([], { ...DINERO, porcentaje: null, saldoVencido: 0 });
		const texto = el.textContent ?? '';

		expect(texto).toContain('—');
		expect(texto).not.toContain('NaN');
	});
});
