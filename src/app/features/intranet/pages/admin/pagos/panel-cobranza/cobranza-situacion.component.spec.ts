import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';

import type { PagosConteos } from '@data/models';
import { CobranzaSituacionComponent } from './cobranza-situacion.component';

function montar(conteos: PagosConteos) {
	const fixture = TestBed.createComponent(CobranzaSituacionComponent);
	fixture.componentRef.setInput('conteos', conteos);
	fixture.detectChanges();
	return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('CobranzaSituacionComponent', () => {
	beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

	it('la barra suma solo a los alumnos con cargos; «por confirmar» y «sin cargos» no entran (INV-PG14)', () => {
		const { el } = montar({ alDia: 10, pagoParcial: 3, conDeuda: 2, conDatosSinConfirmar: 7, sinCargos: 9 });

		expect(el.querySelector('[data-testid="total"] strong')?.textContent).toBe('15');
		expect(el.querySelectorAll('.barra__seg')).toHaveLength(3);
		const grows = [...el.querySelectorAll<HTMLElement>('.barra__seg')].map((s) => Number(s.style.flexGrow));
		expect(grows).toEqual([10, 3, 2]);
		expect(el.querySelector('.barra')?.getAttribute('aria-label')).toBe(
			'15 alumnos con cargos: 10 al día, 3 pago parcial, 2 con deuda.',
		);
		expect(el.querySelector('[data-testid="sin-cargos"] strong')?.textContent).toBe('9');
		expect(el.querySelector('[data-testid="sin-confirmar"] strong')?.textContent).toBe('7');
	});

	it('la leyenda dice el nombre de cada segmento en texto, no solo en color', () => {
		const { el } = montar({ alDia: 1, pagoParcial: 1, conDeuda: 1, conDatosSinConfirmar: 0, sinCargos: 0 });
		const leyenda = el.querySelector('.leyenda')?.textContent?.replace(/\s+/g, ' ') ?? '';

		expect(leyenda).toContain('Al día');
		expect(leyenda).toContain('Pago parcial');
		expect(leyenda).toContain('Con deuda');
	});

	it('no dibuja segmentos de 0 y, sin alumnos con cargos, no dibuja la barra', () => {
		const { el } = montar({ alDia: 0, pagoParcial: 0, conDeuda: 0, conDatosSinConfirmar: 0, sinCargos: 4 });

		expect(el.querySelector('.barra')).toBeNull();
		expect(el.querySelector('[data-testid="total"] strong')?.textContent).toBe('0');
	});

	it('las notas enlazan a su lista solo cuando hay alguno, y explican por qué no son «al día»', () => {
		const { fixture, el } = montar({ alDia: 1, pagoParcial: 0, conDeuda: 0, conDatosSinConfirmar: 2, sinCargos: 4 });

		const sinCargos = el.querySelector('[data-testid="sin-cargos"]');
		expect(sinCargos?.textContent).toContain('no cuentan como «al día»');
		expect(sinCargos?.querySelector('a')?.getAttribute('href')).toBe('/intranet/admin/pagos/consistencia');
		expect(el.querySelector('[data-testid="sin-confirmar"] a')?.getAttribute('href')).toBe('/intranet/admin/pagos/sin-dato');

		fixture.componentRef.setInput('conteos', { alDia: 1, pagoParcial: 0, conDeuda: 0, conDatosSinConfirmar: 0, sinCargos: 0 });
		fixture.detectChanges();
		expect(el.querySelector('[data-testid="sin-cargos"] a')).toBeNull();
		expect(el.querySelector('[data-testid="sin-confirmar"] a')).toBeNull();
	});
});
