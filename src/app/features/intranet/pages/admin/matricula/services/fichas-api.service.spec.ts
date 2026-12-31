import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { GuardarFichaPayload } from '@data/models';
import { FichasApiService } from './fichas-api.service';

const PAYLOAD = { anio: 2027, nombres: 'Lucía', apellidoPaterno: 'Rojas', rowVersion: 'AAA=' } as GuardarFichaPayload;

describe('FichasApiService', () => {
	let service: FichasApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(FichasApiService);
		http = TestBed.inject(HttpTestingController);
	});

	afterEach(() => http.verify());

	it('lista con año, situación, búsqueda recortada y página; sin toast global', () => {
		service.listar({ anio: 2027, situacion: 'EN_PROCESO', buscar: '  Rojas ', page: 2, pageSize: 25 }).subscribe();
		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas'));
		expect(req.request.method).toBe('GET');
		expect(req.request.params.get('anio')).toBe('2027');
		expect(req.request.params.get('situacion')).toBe('EN_PROCESO');
		expect(req.request.params.get('buscar')).toBe('Rojas');
		expect(req.request.params.get('page')).toBe('2');
		expect(req.request.params.get('pageSize')).toBe('25');
		expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
		req.flush({});
	});

	it('no manda parámetros vacíos al listar', () => {
		service.listar({ anio: null, situacion: null, buscar: '   ' }).subscribe();
		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas'));
		expect(req.request.params.keys()).toEqual([]);
		req.flush({});
	});

	it('pide el periodo vigente sin parámetros ni toast de error', () => {
		service.periodoVigente().subscribe();
		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/periodo-vigente'));
		expect(req.request.method).toBe('GET');
		expect(req.request.params.keys()).toEqual([]);
		expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
		req.flush({ periodo: 'VERANO', hoy: '2027-01-10', inicioVerano: '2027-01-05', finVerano: '2027-02-06' });
	});

	it('pide el detalle por id', () => {
		service.detalle(9).subscribe();
		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9'));
		expect(req.request.method).toBe('GET');
		req.flush({});
	});

	it('busca la persona por tipo y número exactos', () => {
		service.personaPorDocumento('CE', ' 001234567 ').subscribe();
		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/personas'));
		expect(req.request.params.get('tipo')).toBe('CE');
		expect(req.request.params.get('numero')).toBe('001234567');
		req.flush(null);
	});

	it('crea con POST y actualiza con PUT llevando el rowVersion', () => {
		service.crear(PAYLOAD).subscribe();
		const post = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas'));
		expect(post.request.method).toBe('POST');
		post.flush({});

		service.actualizar(9, PAYLOAD).subscribe();
		const put = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9'));
		expect(put.request.method).toBe('PUT');
		expect((put.request.body as GuardarFichaPayload).rowVersion).toBe('AAA=');
		put.flush({});
	});

	it('descarta y reabre sin cuerpo', () => {
		service.descartar(9).subscribe();
		const d = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/descartar'));
		expect(d.request.method).toBe('POST');
		expect(d.request.body).toBeNull();
		d.flush({});

		service.reabrir(9).subscribe();
		const r = http.expectOne((req) => req.url.endsWith('/api/pagos/fichas/9/reabrir'));
		expect(r.request.method).toBe('POST');
		r.flush({});
	});
	it('lista con el periodo cuando se filtra', () => {
		service.listar({ anio: 2027, periodo: 'VERANO' }).subscribe();
		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas'));
		expect(req.request.params.get('periodo')).toBe('VERANO');
		req.flush({});
	});

	it('lista los alumnos con año, periodo y filtros; sin parámetros vacíos', () => {
		service
			.alumnos({ anio: 2027, periodo: 'REGULAR', estado: 'PENDIENTE', sedeId: 2, gradoId: 5, buscar: '  Rojas ', page: 2, pageSize: 50 })
			.subscribe();
		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/estudiantes'));
		expect(req.request.method).toBe('GET');
		expect(req.request.params.get('anio')).toBe('2027');
		expect(req.request.params.get('periodo')).toBe('REGULAR');
		expect(req.request.params.get('estado')).toBe('PENDIENTE');
		expect(req.request.params.get('sedeId')).toBe('2');
		expect(req.request.params.get('gradoId')).toBe('5');
		expect(req.request.params.get('buscar')).toBe('Rojas');
		expect(req.request.params.get('page')).toBe('2');
		expect(req.request.params.get('pageSize')).toBe('50');
		expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
		req.flush({});

		service.alumnos({ anio: 2027, periodo: 'VERANO', estado: null, sedeId: null, buscar: '  ' }).subscribe();
		const vacia = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/estudiantes'));
		expect(vacia.request.params.keys().sort()).toEqual(['anio', 'periodo']);
		vacia.flush({});
	});

	it('abre la ficha del alumno con año y periodo en el cuerpo', () => {
		service.abrirDeAlumno(31, 2027, 'VERANO').subscribe();
		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/estudiantes/31'));
		expect(req.request.method).toBe('POST');
		expect(req.request.body).toEqual({ anio: 2027, periodo: 'VERANO' });
		expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
		req.flush({});
	});

	describe('firma en pantalla', () => {
		it('lee el estado de la firma sin toast global', () => {
			service.firma(9).subscribe();
			const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/firma'));
			expect(req.request.method).toBe('GET');
			expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
			req.flush({});
		});

		it('firma con multipart: imagen PNG, firmante y la versión leída', () => {
			const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
			service.firmar(9, png, 'MADRE', 'v1').subscribe();
			const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/firma'));
			expect(req.request.method).toBe('POST');
			const body = req.request.body as FormData;
			expect(body).toBeInstanceOf(FormData);
			expect((body.get('imagen') as File).type).toBe('image/png');
			expect(body.get('firmante')).toBe('MADRE');
			expect(body.get('version')).toBe('v1');
			expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
			req.flush({});
		});

		it('pide lo congelado y la imagen como blob', () => {
			service.firmaCongelada(9, 4).subscribe();
			http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/firma/4')).flush({});

			service.firmaImagen(9, 4).subscribe();
			const img = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/firma/4/imagen'));
			expect(img.request.responseType).toBe('blob');
			img.flush(new Blob(['x']));
		});

		it('pide el PDF de la ficha como blob, sin toast de error', () => {
			service.pdf(9).subscribe();
			const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/pdf'));
			expect(req.request.method).toBe('GET');
			expect(req.request.responseType).toBe('blob');
			expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
			req.flush(new Blob(['%PDF']));
		});
	});

	describe('adjunto de la necesidad educativa especial', () => {
		it('sube el archivo como multipart con el campo «archivo», sin toast de error', () => {
			const archivo = new File(['%PDF'], 'informe.pdf', { type: 'application/pdf' });
			service.subirAdjuntoNee(9, archivo).subscribe();
			const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/necesidad-especial/adjunto'));
			expect(req.request.method).toBe('POST');
			expect(req.request.body).toBeInstanceOf(FormData);
			expect((req.request.body as FormData).get('archivo')).toBeInstanceOf(File);
			expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
			req.flush({});
		});

		it('descarga el adjunto como blob', () => {
			service.descargarAdjuntoNee(9).subscribe();
			const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/necesidad-especial/adjunto'));
			expect(req.request.method).toBe('GET');
			expect(req.request.responseType).toBe('blob');
			req.flush(new Blob(['x']));
		});

		it('quita el adjunto con DELETE', () => {
			service.quitarAdjuntoNee(9).subscribe();
			const req = http.expectOne((r) => r.url.endsWith('/api/pagos/fichas/9/necesidad-especial/adjunto'));
			expect(req.request.method).toBe('DELETE');
			req.flush({});
		});
	});
});
