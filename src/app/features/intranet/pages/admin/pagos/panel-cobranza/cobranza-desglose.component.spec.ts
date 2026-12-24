import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';

import type { PagosAsistencia, PagosPorNivel } from '@data/models';
import { CobranzaDesgloseComponent } from './cobranza-desglose.component';

const NIVELES: PagosPorNivel[] = [
	{ nivel: 'Inicial', matriculados: 22, alDia: 0, porcentaje: null, sinCargos: 22 },
	{ nivel: 'Primaria', matriculados: 97, alDia: 0, porcentaje: null, sinCargos: 97 },
];
const ASISTENCIA: PagosAsistencia = { desde: '2026-12-01', hasta: '2026-12-14', universo: 200, asistieron: 128, porcentaje: 64 };

function montar(sinParametros: boolean, niveles: PagosPorNivel[] = NIVELES): HTMLElement {
	const fixture = TestBed.createComponent(CobranzaDesgloseComponent);
	fixture.componentRef.setInput('porNivel', niveles);
	fixture.componentRef.setInput('asistencia', ASISTENCIA);
	fixture.componentRef.setInput('sinParametros', sinParametros);
	fixture.componentRef.setInput('sinCargos', 119);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('CobranzaDesgloseComponent', () => {
	beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

	it('la asistencia se rotula «No es de cobranza» y se conserva', () => {
		const el = montar(false);

		expect(el.querySelector('[data-testid="asistencia"]')?.textContent).toContain('No es de cobranza');
		expect(el.querySelector('[data-testid="asistencia"]')?.textContent).toContain('128 de 200');
	});

	it('agrupa todo bajo «Otros datos»: una sola tarjeta con los niveles y la asistencia', () => {
		const el = montar(false);

		expect(el.querySelector('#h-otros')?.textContent).toContain('Otros datos');
		expect(el.querySelectorAll('.otros__cuerpo')).toHaveLength(1);
		expect(el.querySelector('.otros__cuerpo')?.textContent).toContain('Al día por nivel');
		expect(el.querySelector('.otros__cuerpo')?.textContent).toContain('Asistieron');
	});

	it('con parámetros dibuja «Al día por nivel» y no la tarjeta de sin cargos', () => {
		const el = montar(false);

		expect(el.querySelector('#h-nivel')).not.toBeNull();
		expect(el.querySelector('[data-testid="sin-cargos-nivel"]')).toBeNull();
	});

	it('sin parámetros no dibuja barras de «al día»: muestra los sin cargos que dio el BE, con enlace', () => {
		const el = montar(true);
		const tarjeta = el.querySelector('[data-testid="sin-cargos-nivel"]');

		expect(el.querySelector('.bar__track')).toBeNull();
		expect(tarjeta?.querySelector('.big')?.textContent).toBe('119');
		expect(tarjeta?.textContent).toContain('Inicial');
		expect(tarjeta?.querySelector('a')?.getAttribute('href')).toBe('/intranet/admin/pagos/consistencia');
		expect(tarjeta?.querySelector('a')?.textContent).toContain('Revisar');
	});
});
