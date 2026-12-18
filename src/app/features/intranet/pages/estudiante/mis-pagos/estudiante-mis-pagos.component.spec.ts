// * Tests de la pantalla «Mis pagos» (P127 F12): error con reintento (no vacío), resumen, estados con texto y pago en línea intacto.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { type Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { MiCargo, MisPagos } from '@data/models';
import { EstudianteMisPagosComponent } from './estudiante-mis-pagos.component';
import { MisPagosApiService } from './services/mis-pagos-api.service';
// #endregion

// #region Fixtures
const cargo = (parcial: Partial<MiCargo> = {}): MiCargo => ({
	concepto: 'Pension',
	cuota: 'Marzo',
	anio: 2026,
	estado: 'Pendiente',
	mensaje: null,
	detalle: { vencimiento: '2026-03-31', montoAPagar: 300, pagado: 0, recargo: 0, saldo: 300 },
	cargoId: 1,
	ordenPago: 1,
	...parcial,
});

const cuenta = (parcial: Partial<MisPagos> = {}): MisPagos => ({
	fecha: '2026-11-30T00:00:00',
	estudiante: 'Ana Pérez',
	salon: '5to A',
	tieneCargosEnRevision: false,
	deudaVencida: 0,
	pendienteTotal: 300,
	cargos: [cargo()],
	pagos: [],
	pagoEnLinea: { disponible: true, topesYapePlin: [] },
	...parcial,
});

function render(estadoCuenta: () => Observable<MisPagos>) {
	TestBed.configureTestingModule({ providers: [{ provide: MisPagosApiService, useValue: { estadoCuenta } }] });
	const fixture = TestBed.createComponent(EstudianteMisPagosComponent);
	fixture.detectChanges();
	return { fixture, el: fixture.nativeElement as HTMLElement };
}

const texto = (el: HTMLElement): string => el.textContent?.replace(/\s+/g, ' ') ?? '';
// #endregion

describe('EstudianteMisPagosComponent', () => {
	it('un fallo de carga muestra error con reintento, no el estado vacío', () => {
		const { el } = render(() => throwError(() => ({ status: 400 })));

		expect(el.querySelector('[role="alert"]')).not.toBeNull();
		expect(texto(el)).toContain('No pudimos cargar tus pagos');
		expect(texto(el)).toContain('Reintentar');
		expect(texto(el)).not.toContain('Aún no hay información de pagos');
	});

	it('«Reintentar» vuelve a pedir la cuenta y muestra el resumen', () => {
		const estadoCuenta = vi
			.fn()
			.mockReturnValueOnce(throwError(() => ({ status: 400 })))
			.mockReturnValue(of(cuenta()));
		const { fixture, el } = render(estadoCuenta);

		const reintentar = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Reintentar'));
		reintentar?.click();
		fixture.detectChanges();

		expect(texto(el)).toContain('Mis cuotas');
		expect(el.querySelector('[role="alert"]')).toBeNull();
	});

	it('un error que no se arregla reintentando no ofrece «Reintentar»', () => {
		const { el } = render(() => throwError(() => ({ status: 403 })));

		expect(el.querySelector('[role="alert"]')).not.toBeNull();
		expect(texto(el)).not.toContain('Reintentar');
	});

	it('sin cuotas ni pagos muestra el estado vacío', () => {
		const { el } = render(() => of(cuenta({ cargos: [], pagos: [] })));

		expect(el.querySelector('[role="status"]')).not.toBeNull();
		expect(texto(el)).toContain('Aún no hay información de pagos');
	});

	it('deuda vencida en cero: «Estás al día con tus cuotas»', () => {
		const { el } = render(() => of(cuenta({ deudaVencida: 0 })));

		expect(texto(el)).toContain('Estás al día con tus cuotas');
	});

	it('con deuda vencida no dice que está al día', () => {
		const { el } = render(() => of(cuenta({ deudaVencida: 150 })));

		expect(texto(el)).not.toContain('Estás al día');
		expect(texto(el)).toContain('150.00');
	});

	it('próximo vencimiento: muestra lo que entrega el servidor, sin calcular', () => {
		const { el } = render(() =>
			of(cuenta({ proximoVencimiento: { fecha: '2026-12-05', concepto: 'Pension', cuota: 'Diciembre', diasRestantes: 5 } })),
		);

		expect(texto(el)).toContain('Próximo vencimiento');
		expect(texto(el)).toContain('05/12/2026');
		expect(texto(el)).toContain('Pensión · Diciembre · En 5 días');
	});

	it('sin próximo vencimiento (propiedad ausente o null): «Sin vencimientos próximos»', () => {
		expect(texto(render(() => of(cuenta())).el)).toContain('Sin vencimientos próximos');
		TestBed.resetTestingModule();
		expect(texto(render(() => of(cuenta({ proximoVencimiento: null }))).el)).toContain('Sin vencimientos próximos');
	});

	it('cada estado de cuota se dice con texto', () => {
		const estados = [
			cargo({ estado: 'Pagado', cargoId: 1, ordenPago: 1 }),
			cargo({ estado: 'Vencida', cargoId: 2, ordenPago: 2 }),
			cargo({ estado: 'EnPlazo', cargoId: 3, ordenPago: 3 }),
			cargo({ estado: 'Pendiente', cargoId: 4, ordenPago: 4 }),
			cargo({ estado: 'EnRevision', detalle: null, cargoId: null }),
		];
		const { el } = render(() => of(cuenta({ cargos: estados })));
		const chips = Array.from(el.querySelectorAll('edu-status-chip')).map((c) => texto(c as HTMLElement).trim());

		expect(chips).toEqual(['Pagado', 'Vencida', 'En plazo', 'Pendiente', 'En revisión']);
	});

	describe('pago en línea (1023) intacto', () => {
		it('una cuota pagable tiene casilla; una en revisión no', () => {
			const { el } = render(() =>
				of(cuenta({ cargos: [cargo({ cargoId: 1 }), cargo({ estado: 'EnRevision', detalle: null, cargoId: null })] })),
			);

			expect(el.querySelectorAll('input[type="checkbox"]').length).toBe(1);
			expect(texto(el)).toContain('En revisión por el colegio');
		});

		it('no se marca una cuota con una anterior sin marcar', () => {
			const { el } = render(() =>
				of(cuenta({ cargos: [cargo({ cargoId: 1, ordenPago: 1 }), cargo({ cargoId: 2, ordenPago: 2, cuota: 'Abril' })] })),
			);
			const casillas = el.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');

			expect(casillas[0].disabled).toBe(false);
			expect(casillas[1].disabled).toBe(true);
			expect(texto(el)).toContain('Paga primero la cuota anterior.');
		});

		it('marcar una cuota muestra la barra con el total; desmarcar las siguientes la oculta', () => {
			const { fixture, el } = render(() =>
				of(cuenta({ cargos: [cargo({ cargoId: 1, ordenPago: 1 }), cargo({ cargoId: 2, ordenPago: 2, cuota: 'Abril' })] })),
			);
			const casillas = el.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');

			casillas[0].click();
			fixture.detectChanges();
			expect(el.querySelector('.mp-barra')).not.toBeNull();
			expect(texto(el.querySelector('.mp-barra') as HTMLElement)).toContain('1 cuota');

			casillas[0].click();
			fixture.detectChanges();
			expect(el.querySelector('.mp-barra')).toBeNull();
		});

		it('si el pago en línea no está disponible, no hay casillas', () => {
			const { el } = render(() => of(cuenta({ pagoEnLinea: { disponible: false, topesYapePlin: [] } })));

			expect(el.querySelectorAll('input[type="checkbox"]').length).toBe(0);
		});
	});
});
