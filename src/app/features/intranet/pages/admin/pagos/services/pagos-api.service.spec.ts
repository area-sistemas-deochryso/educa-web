import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { environment } from '@config/environment';
import type {
	ConfiguracionAnio,
	GenerarCargosPayload,
	GuardarCronogramaAnioPayload,
	GuardarMontosAnioPayload,
	GuardarParametroAnioPayload,
	RegistrarPagoPayload,
} from '@data/models';

import { PagosApiService } from './pagos-api.service';

const API = `${environment.apiUrl}/api/pagos`;
const SIN_TOAST = 'X-Skip-Error-Toast';

const CONFIGURACION: ConfiguracionAnio = {
	anio: 2027,
	conceptos: [
		{
			conceptoId: 1,
			codigo: 'MATRICULA',
			nombre: 'Matricula',
			soloAlumnosNuevos: false,
			montos: [{ conceptoId: 1, monto: 320, rowVersion: 'AAAA' }],
		},
	],
	cronograma: [
		{
			numero: 1,
			etiqueta: 'Marzo',
			fechaVencimiento: '2027-03-31T00:00:00',
			rowVersion: 'AAAB',
		},
	],
};

describe('PagosApiService · configuración del año (P123 F2)', () => {
	let service: PagosApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()],
		});
		service = TestBed.inject(PagosApiService);
		http = TestBed.inject(HttpTestingController);
	});

	afterEach(() => http.verify());

	it('sinDato no produce aviso emergente propio: la pantalla muestra su error con «Reintentar» (A5a-P06)', () => {
		service.sinDato({ buscar: ' ana ', salonId: 3, page: 2, pageSize: 20 }).subscribe();

		const req = http.expectOne((r) => r.url === `${API}/sin-dato`);
		expect(req.request.method).toBe('GET');
		expect(req.request.params.get('buscar')).toBe('ana');
		expect(req.request.params.get('salonId')).toBe('3');
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush({});
	});

	it('configuracionAnio lee el año sin toast de error y emite la configuración', () => {
		let recibida: ConfiguracionAnio | undefined;
		service.configuracionAnio(2027).subscribe((cfg) => (recibida = cfg));

		const req = http.expectOne(`${API}/configuracion/2027`);
		expect(req.request.method).toBe('GET');
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush(CONFIGURACION);

		expect(recibida).toEqual(CONFIGURACION);
	});

	it('guardarMontosAnio hace PUT con las filas enviadas y sin toast de error (INV-PG06, INV-S05)', () => {
		const payload: GuardarMontosAnioPayload = {
			anio: 2027,
			montos: [
				{ conceptoId: 1, nivel: null, monto: 320, rowVersion: 'AAAA' },
				{ conceptoId: 3, nivel: 'Primaria', monto: 0.3, rowVersion: null },
			],
		};
		let recibida: ConfiguracionAnio | undefined;
		service.guardarMontosAnio(payload).subscribe((cfg) => (recibida = cfg));

		const req = http.expectOne(`${API}/configuracion/montos`);
		expect(req.request.method).toBe('PUT');
		expect(req.request.body).toEqual(payload);
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush(CONFIGURACION);

		expect(recibida).toEqual(CONFIGURACION);
	});

	it('guardarCronogramaAnio hace PUT con las cuotas y sin toast de error (INV-PG05)', () => {
		const payload: GuardarCronogramaAnioPayload = {
			anio: 2027,
			cuotas: [
				{ numero: 1, etiqueta: 'Marzo', fechaVencimiento: '2027-03-31', rowVersion: null },
			],
		};
		let recibida: ConfiguracionAnio | undefined;
		service.guardarCronogramaAnio(payload).subscribe((cfg) => (recibida = cfg));

		const req = http.expectOne(`${API}/configuracion/cronograma`);
		expect(req.request.method).toBe('PUT');
		expect(req.request.body).toEqual(payload);
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush(CONFIGURACION);

		expect(recibida).toEqual(CONFIGURACION);
	});

	it('los parámetros del año se leen y guardan sin toast de error: la sección muestra el error en línea', () => {
		service.parametrosAnio(2027).subscribe();
		const get = http.expectOne(`${API}/parametros/2027`);
		expect(get.request.method).toBe('GET');
		expect(get.request.headers.get(SIN_TOAST)).toBe('true');

		const payload: GuardarParametroAnioPayload = {
			anio: 2027,
			pagoMinimoPartes: 20,
			montoRecargo: 5,
			fechaInicial: null,
			rowVersion: null,
		};
		service.guardarParametrosAnio(payload).subscribe();
		const put = http.expectOne(`${API}/parametros`);
		expect(put.request.method).toBe('PUT');
		expect(put.request.body).toEqual(payload);
		expect(put.request.headers.get(SIN_TOAST)).toBe('true');
	});

	it('la vista previa y la generación de cargos siguen con el toast global', () => {
		const payload: GenerarCargosPayload = {
			anio: 2027,
			conceptos: ['MATRICULA'],
			salonId: null,
			inscripcionEstudianteIds: null,
		};
		service.vistaPreviaGeneracion(payload).subscribe();
		const vistaPrevia = http.expectOne(`${API}/cargos/generar/vista-previa`);
		expect(vistaPrevia.request.headers.has(SIN_TOAST)).toBe(false);

		service.generarCargos(payload, 10).subscribe();
		const generar = http.expectOne(`${API}/cargos/generar`);
		expect(generar.request.headers.has(SIN_TOAST)).toBe(false);
	});
});

describe('PagosApiService · meses pagados (F12 F8, A4-P06)', () => {
	let service: PagosApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(PagosApiService);
		http = TestBed.inject(HttpTestingController);
	});

	afterEach(() => http.verify());

	it('la matriz se pide sin toast global: la pantalla muestra su propio error y no se duplica el aviso', () => {
		service.mesesPagados({ salonId: 7, fecha: null, buscar: '' }).subscribe();

		const req = http.expectOne((r) => r.url === `${API}/meses-pagados`);
		expect(req.request.params.get('salonId')).toBe('7');
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush({});
	});
});

describe('PagosApiService · registrar pago (P119 F8)', () => {
	let service: PagosApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()],
		});
		service = TestBed.inject(PagosApiService);
		http = TestBed.inject(HttpTestingController);
	});

	afterEach(() => http.verify());

	it('registrarPago envía la clave de idempotencia y evita el toast global (el error sale una sola vez, en línea)', () => {
		const payload: RegistrarPagoPayload = {
			monto: 100,
			fechaPago: '2026-11-25',
			horaPago: null,
			medio: 'EFECTIVO',
			bancoOrigen: null,
			numeroOperacion: null,
			comprobante: 'S/N',
			observaciones: null,
			aplicaciones: [{ cargoId: 1, montoBase: 100, montoRecargo: 0 }],
		};
		service.registrarPago(payload, 'clave-1').subscribe();

		const req = http.expectOne(API);
		expect(req.request.method).toBe('POST');
		expect(req.request.headers.get('X-Idempotency-Key')).toBe('clave-1');
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush({ id: 16 });
	});
});

describe('PagosApiService · constancia de pago (P124 F4)', () => {
	let service: PagosApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(PagosApiService);
		http = TestBed.inject(HttpTestingController);
	});

	afterEach(() => http.verify());

	it('pide el PDF como blob, sin toast global, y toma el nombre de Content-Disposition', () => {
		let archivo: { blob: Blob; fileName: string } | undefined;
		service.constancia(42).subscribe((a) => (archivo = a));

		const req = http.expectOne(`${API}/42/constancia`);
		expect(req.request.method).toBe('GET');
		expect(req.request.responseType).toBe('blob');
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush(new Blob(['%PDF']), { headers: { 'Content-Disposition': 'attachment; filename="Constancia_Pago_42.pdf"' } });

		expect(archivo?.fileName).toBe('Constancia_Pago_42.pdf');
	});

	it('sin Content-Disposition usa un nombre por defecto con el número del pago', () => {
		let fileName = '';
		service.constancia(7).subscribe((a) => (fileName = a.fileName));
		http.expectOne(`${API}/7/constancia`).flush(new Blob(['%PDF']));
		expect(fileName).toBe('Constancia_Pago_7.pdf');
	});
});

describe('PagosApiService · panel de cobranza (F12 F9, A3-P07)', () => {
	let service: PagosApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(PagosApiService);
		http = TestBed.inject(HttpTestingController);
	});

	afterEach(() => http.verify());

	it('el panel se pide sin toast global: la pantalla muestra su propio error y no se duplica el aviso', () => {
		service.panel('2026-10-30').subscribe();

		const req = http.expectOne((r) => r.url === `${API}/panel`);
		expect(req.request.params.get('fecha')).toBe('2026-10-30');
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush({});
	});

	it('la lista de deudores se pide sin toast global, por la misma razón', () => {
		service.deben({ fecha: null, buscar: '', salonId: null, orden: null, descendente: false }).subscribe();

		const req = http.expectOne((r) => r.url === `${API}/deben`);
		expect(req.request.headers.get(SIN_TOAST)).toBe('true');
		req.flush({});
	});

	it('el Excel conserva el aviso global: su error no tiene pantalla propia que lo diga dos veces', () => {
		service.debenExcel({ fecha: null, buscar: '', salonId: null, orden: null, descendente: false }).subscribe();

		const req = http.expectOne((r) => r.url === `${API}/deben/excel`);
		expect(req.request.headers.has(SIN_TOAST)).toBe(false);
		req.flush(new Blob());
	});
});

describe('PagosApiService · descarga de Consistencia (A5b-P07)', () => {
	let service: PagosApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [PagosApiService, provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(PagosApiService);
		http = TestBed.inject(HttpTestingController);
	});
	afterEach(() => http.verify());

	it('pide el Excel sin paginar y usa el nombre que entrega el servidor', () => {
		let nombre = '';
		service
			.matriculadosSinCargoExcel({ buscar: ' ana ', salonId: 3, page: 2, pageSize: 20 })
			.subscribe((archivo) => (nombre = archivo.fileName));

		const req = http.expectOne((r) => r.url === `${API}/consistencia/matriculados-sin-cargo/excel`);
		expect(req.request.params.keys().sort()).toEqual(['buscar', 'salonId']);
		expect(req.request.params.get('buscar')).toBe('ana');
		req.flush(new Blob(), { headers: { 'Content-Disposition': 'attachment; filename="Lista_2027.xlsx"' } });
		expect(nombre).toBe('Lista_2027.xlsx');
	});

	it('«cargos sin matrícula» no manda salón y tiene nombre de respaldo', () => {
		let nombre = '';
		service.cargosSinMatriculaExcel({ salonId: 3 }).subscribe((archivo) => (nombre = archivo.fileName));

		const req = http.expectOne((r) => r.url === `${API}/consistencia/cargos-sin-matricula/excel`);
		expect(req.request.params.keys()).toEqual([]);
		req.flush(new Blob());
		expect(nombre).toBe('Consistencia_Cargos_Sin_Matricula.xlsx');
	});
});
