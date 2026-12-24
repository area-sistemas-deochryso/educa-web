import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { ErrorHandlerService } from '@core/services';
import type { VistaPreviaGeneracion } from '@data/models';
import { MatriculaOfertaComponent, type MatriculaOfertaResultado } from './matricula-oferta.component';
import { MatriculaOfertaFacade } from './matricula-oferta.facade';

const vistaPrevia = (aCrear: number): VistaPreviaGeneracion => ({
	anio: 2027,
	aCrear,
	yaExisten: 0,
	nacenSinDato: 0,
	nacenConfirmados: aCrear,
	matriculados: 1,
	porConcepto: [],
	omitidos: [],
});

function montar(opciones: { aCrear?: number; quedaSinCargo?: boolean; resultado?: boolean } = {}) {
	const facade = {
		esNuevo: signal(false),
		calculando: signal(false),
		generando: signal(false),
		error: signal<string | null>(null),
		conceptosGenerados: signal<string[]>(['MATRICULA']),
		vistaPrevia: signal<VistaPreviaGeneracion | null>(vistaPrevia(opciones.aCrear ?? 1)),
		resultado: signal(opciones.resultado ? { anio: 2027, creados: 1, yaExisten: 0 } : null),
		iniciar: vi.fn(),
		cambiarNuevo: vi.fn(),
		calcular: vi.fn(),
		generar: vi.fn(),
		quedaSinCargo: vi.fn(() => Promise.resolve(opciones.quedaSinCargo ?? false)),
	};
	const router = { navigate: vi.fn(() => Promise.resolve(true)) };
	const errorHandler = { showWarning: vi.fn() };
	TestBed.configureTestingModule({
		imports: [MatriculaOfertaComponent],
		providers: [
			{ provide: Router, useValue: router },
			{ provide: ErrorHandlerService, useValue: errorHandler },
		],
	});
	TestBed.overrideComponent(MatriculaOfertaComponent, { set: { providers: [{ provide: MatriculaOfertaFacade, useValue: facade }] } });

	const fixture = TestBed.createComponent(MatriculaOfertaComponent);
	fixture.componentRef.setInput('estudianteId', 15);
	fixture.componentRef.setInput('anio', 2027);
	fixture.componentRef.setInput('nombre', 'Pérez, Ana');
	fixture.componentRef.setInput('confirmacion', 'Estudiante creado');
	const emitidos: MatriculaOfertaResultado[] = [];
	fixture.componentInstance.terminado.subscribe((r) => emitidos.push(r));
	fixture.detectChanges();
	return { fixture, facade, emitidos, router, errorHandler, el: fixture.nativeElement as HTMLElement };
}

describe('MatriculaOfertaComponent', () => {
	it('al montarse inicia el facade con el alumno y el año recibidos', () => {
		const { facade } = montar();

		expect(facade.iniciar).toHaveBeenCalledWith(15, 2027, false);
	});

	it('muestra el nombre del alumno y el año en el encabezado', () => {
		const { el } = montar();

		expect(el.textContent).toContain('Estudiante creado: Pérez Ana');
		expect(el.textContent).toContain('2027');
	});

	it('«Omitir» emite generado = false y avisa «sin cargo» con acceso a Matrícula y cargos, una sola vez', async () => {
		const { el, emitidos, errorHandler, router, fixture } = montar({ quedaSinCargo: true });

		el.querySelector<HTMLElement>('[data-testid="oferta-omitir"] button')?.click();
		await fixture.whenStable();
		fixture.destroy();
		await Promise.resolve();

		expect(emitidos).toEqual([{ generado: false }]);
		expect(errorHandler.showWarning).toHaveBeenCalledOnce();
		const [, detalle, , accion] = errorHandler.showWarning.mock.calls[0];
		expect(detalle).toContain('Pérez Ana');
		expect(accion.label).toBe('Ir a Matrícula y cargos');
		accion.callback();
		expect(router.navigate).toHaveBeenCalledWith(['/intranet/admin/pagos/consistencia']);
	});

	it('cerrar el diálogo que la aloja sin decidir también avisa si quedó sin cargo', async () => {
		const { fixture, errorHandler } = montar({ quedaSinCargo: true });

		fixture.destroy();
		await Promise.resolve();
		await Promise.resolve();

		expect(errorHandler.showWarning).toHaveBeenCalledOnce();
	});

	it('con el foco al aparecer, no cae en body', async () => {
		const { fixture, el } = montar();
		document.body.appendChild(el);
		await fixture.whenStable();

		expect(el.querySelector('.oferta__encabezado')?.getAttribute('tabindex')).toBe('-1');
		el.remove();
	});

	it('con error en la vista previa ofrece «Reintentar», que recalcula', () => {
		const { fixture, facade, el } = montar();
		facade.vistaPrevia.set(null);
		facade.error.set('No se pudo calcular la vista previa.');
		fixture.detectChanges();

		el.querySelector<HTMLElement>('[data-testid="oferta-reintentar"] button')?.click();

		expect(facade.calcular).toHaveBeenCalledOnce();
	});

	it('«Ver estado de cuenta» primero cierra la oferta y luego navega al alumno', () => {
		const { el, emitidos, router } = montar({ resultado: true });

		el.querySelector<HTMLElement>('[data-testid="oferta-estado-cuenta"] button')?.click();

		expect(emitidos).toEqual([{ generado: true }]);
		expect(router.navigate).toHaveBeenCalledWith(['/intranet/admin/pagos/estado-cuenta', 15]);
	});

	it('con el resultado ya generado reemplaza Generar/Omitir por «Listo», que emite generado = true', () => {
		const { el, emitidos } = montar({ resultado: true });

		expect(el.querySelector('[data-testid="oferta-generar"]')).toBeNull();
		expect(el.querySelector('[data-testid="oferta-omitir"]')).toBeNull();
		expect(el.querySelector('[data-testid="oferta-resultado"]')).not.toBeNull();

		el.querySelector<HTMLElement>('[data-testid="oferta-listo"]')?.click();

		expect(emitidos).toEqual([{ generado: true }]);
	});

	it('con cargos por crear, «Generar» llama al facade', () => {
		const { el, facade } = montar({ aCrear: 2 });

		const boton = el.querySelector<HTMLButtonElement>('[data-testid="oferta-generar"] button');
		expect(boton?.disabled).toBe(false);
		boton?.click();

		expect(facade.generar).toHaveBeenCalledTimes(1);
	});

	it('muestra el importe solo en lo que se crea, con la nota de monto base y sin total', () => {
		const { fixture, facade, el } = montar();
		facade.vistaPrevia.set({
			...vistaPrevia(1),
			porConcepto: [
				{ concepto: 'MATRICULA', aCrear: 0, yaExisten: 1, importeBase: 320 },
				{ concepto: 'INSCRIPCION', aCrear: 1, yaExisten: 0, importeBase: 150 },
			],
		});
		fixture.detectChanges();

		const importes = [...el.querySelectorAll('.oferta__importe')].map((n) => n.textContent?.replace(/\s+/g, ' ').trim());
		expect(importes).toEqual(['', 'S/ 150.00']);
		expect(el.textContent).toContain('Importe base, sin recargos ni descuentos.');
		expect(el.textContent).not.toMatch(/total/i);
	});

	it('con un BE que aún no envía importes la lista se ve como antes', () => {
		const { fixture, facade, el } = montar();
		facade.vistaPrevia.set({ ...vistaPrevia(1), porConcepto: [{ concepto: 'MATRICULA', aCrear: 1, yaExisten: 0 }] });
		fixture.detectChanges();

		expect(el.querySelectorAll('.oferta__conceptos li span')).toHaveLength(2);
		expect(el.querySelector('.oferta__importe')).toBeNull();
		expect(el.textContent).not.toContain('Importe base');
		expect(el.textContent).not.toContain('S/');
	});

	it('sin nada que crear solo ofrece «Cerrar»: repetir no duplica', () => {
		const { el } = montar({ aCrear: 0 });

		expect(el.querySelector('[data-testid="oferta-generar"]')).toBeNull();
		expect(el.querySelector('[data-testid="oferta-omitir"]')).toBeNull();
		expect(el.querySelector('[data-testid="oferta-cerrar"]')).not.toBeNull();
	});
});
