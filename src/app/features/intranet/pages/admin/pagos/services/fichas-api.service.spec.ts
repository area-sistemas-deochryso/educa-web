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
});
