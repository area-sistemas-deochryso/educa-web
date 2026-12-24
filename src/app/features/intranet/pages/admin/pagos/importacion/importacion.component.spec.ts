import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExcelService } from '@core/services/excel';
import type { VistaPreviaImportacion } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { ImportacionComponent } from './importacion.component';
import { ImportacionFacade } from './importacion.facade';

const HOJA = [{ Concepto: 'PENSION', Tipo: 'SALDO', Estado: 'DEBE', Cuota: 9, Apellidos: 'Torres', Nombres: 'Luis' }];

const sinResolver: VistaPreviaImportacion = {
	anio: 2026,
	aplicables: 0,
	porEstado: [],
	filas: [{ numero: 2, estado: 'SIN_RESOLVER', mensaje: 'No hay un alumno activo.', estudianteId: null, alumno: null, cargoId: null, candidatos: [] }],
};

const matchMediaOriginal = window.matchMedia;

function angosto(esAngosto: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: esAngosto,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
}

async function crear(vistaPreviaImportacion: () => unknown) {
	const excel = { parseXlsx: vi.fn(async () => [{ sheetName: 'Datos', data: HOJA }]), exportToXlsx: vi.fn() };
	TestBed.configureTestingModule({
		imports: [ImportacionComponent],
		providers: [
			provideRouter([]),
			{ provide: PagosApiService, useValue: { vistaPreviaImportacion } },
			{ provide: ExcelService, useValue: excel },
		],
	});
	const fixture = TestBed.createComponent(ImportacionComponent);
	fixture.detectChanges();
	const facade = fixture.debugElement.injector.get(ImportacionFacade);
	await facade.leerArchivo({ name: 'saldos.xlsx', arrayBuffer: async () => new ArrayBuffer(1) } as unknown as File);
	fixture.detectChanges();
	const root = fixture.nativeElement as HTMLElement;
	const boton = (texto: string) =>
		Array.from(root.querySelectorAll('button')).find((b) => b.textContent?.trim() === texto) as HTMLButtonElement;
	return { fixture, root, boton };
}

describe('ImportacionComponent', () => {
	afterEach(() => {
		window.matchMedia = matchMediaOriginal;
	});

	it('en el móvil cada fila es una tarjeta con su estado, su detalle y sus acciones (C2-P01)', async () => {
		angosto(true);
		const { root, boton } = await crear(() => of(sinResolver));

		const tarjeta = root.querySelector('app-record-card') as HTMLElement;
		expect(root.querySelector('table')).toBeNull();
		expect(tarjeta.textContent).toContain('Sin resolver');
		expect(tarjeta.textContent).toContain('No hay un alumno activo.');
		expect(tarjeta.textContent).toContain('No hay a quién elegir');
		expect(boton('Descartar fila')).toBeTruthy();
	});

	it('en escritorio sigue la tabla', async () => {
		angosto(false);
		const { root } = await crear(() => of(sinResolver));

		expect(root.querySelector('table')).not.toBeNull();
		expect(root.querySelector('app-record-card')).toBeNull();
	});

	it('muestra el nombre del archivo elegido (C2-P03)', async () => {
		const { root, boton } = await crear(() => of(sinResolver));

		expect(root.querySelector('.archivo__nombre')?.textContent).toContain('saldos.xlsx');
		expect(boton('Cambiar archivo')).toBeTruthy();
	});

	it('descartar se puede deshacer y el «0» se explica (C2-P04)', async () => {
		const { fixture, root, boton } = await crear(() => of(sinResolver));

		boton('Descartar fila').click();
		fixture.detectChanges();
		expect(root.textContent).toContain('descartaste todas las filas');

		boton('Deshacer').click();
		fixture.detectChanges();
		expect(root.textContent).toContain('sin a quién elegir');
		expect(boton('Descartar fila')).toBeTruthy();
	});

	it('si falla la vista previa ofrece «Reintentar» y vuelve a pedirla (C2-P02)', async () => {
		const vistaPrevia = vi
			.fn()
			.mockReturnValueOnce(throwError(() => ({ status: 500 })))
			.mockReturnValue(of(sinResolver));
		const { fixture, root, boton } = await crear(vistaPrevia);
		expect(root.querySelector('app-error-state')?.textContent).toContain('Pulsa Reintentar');

		boton('Reintentar').click();
		fixture.detectChanges();

		expect(vistaPrevia).toHaveBeenCalledTimes(2);
		expect(root.querySelector('app-error-state')).toBeNull();
	});
});

describe('ImportacionComponent: aviso del orden', () => {
	it('muestra los tres pasos con enlaces reales a Configurar año y Cargos por confirmar', async () => {
		TestBed.configureTestingModule({
			imports: [ImportacionComponent],
			providers: [
				provideRouter([]),
				{ provide: PagosApiService, useValue: {} },
				{ provide: ExcelService, useValue: {} },
			],
		});
		const fixture = TestBed.createComponent(ImportacionComponent);
		fixture.detectChanges();
		const orden = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="orden-importacion"]') as HTMLElement;

		expect(Array.from(orden.querySelectorAll('li')).map((li) => li.textContent?.trim())).toEqual([
			'Configurar año',
			'Importar desde Excel',
			'Cargos por confirmar',
		]);
		expect(orden.querySelector('a[href="/intranet/admin/pagos/configurar-anio"]')).not.toBeNull();
		expect(orden.querySelector('a[href="/intranet/admin/pagos/sin-dato"]')).not.toBeNull();
	});
});
