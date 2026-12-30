import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FichasApiService } from './fichas-api.service';

describe('FichasApiService — consulta de DNI', () => {
	let service: FichasApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(FichasApiService);
		http = TestBed.inject(HttpTestingController);
	});

	afterEach(() => http.verify());

	it('consulta por POST con solo tipo y número, sin nada de cuota y sin el número en la URL', () => {
		service.consultarDni(' 40111222 ').subscribe();

		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/consulta-dni'));
		expect(req.request.method).toBe('POST');
		expect(req.request.url).not.toContain('40111222');
		expect(req.request.body).toEqual({ documentoTipo: 'DNI', documentoNumero: '40111222' });
		expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
		req.flush({ estado: 'SIN_DATO', sugerido: false });
	});

	it('pide la cuota restante por GET, sin toast global', () => {
		service.cuotaDni().subscribe();

		const req = http.expectOne((r) => r.url.endsWith('/api/pagos/consulta-dni/cuota'));
		expect(req.request.method).toBe('GET');
		expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
		req.flush({ habilitado: false, proveedores: [] });
	});
});
