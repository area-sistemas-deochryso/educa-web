// * Tests for CalificacionConfigService — un fallo transitorio no debe quedar cacheado (#169).
// #region Imports
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { CalificacionConfigService } from './calificacion-config.service';
// #endregion

// #region Tests
describe('CalificacionConfigService.getConfig', () => {
	let service: CalificacionConfigService;
	let http: HttpTestingController;
	const config = { nivel: 'Primaria', anio: 2026 };

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(CalificacionConfigService);
		http = TestBed.inject(HttpTestingController);
	});

	it('tras un fallo, la siguiente llamada vuelve a pedir la config y obtiene el dato real', () => {
		const results: unknown[] = [];

		service.getConfig('Primaria' as never, 2026).subscribe((c) => results.push(c));
		http.expectOne((r) => r.url.includes('/nivel/')).flush(null, { status: 503, statusText: 'Unavailable' });
		expect(results).toEqual([null]);

		service.getConfig('Primaria' as never, 2026).subscribe((c) => results.push(c));
		http.expectOne((r) => r.url.includes('/nivel/')).flush(config);

		expect(results[1]).toEqual(config);
		expect(service.getConfigSync('Primaria' as never, 2026)).toEqual(config);
	});

	it('un éxito sí se cachea: la segunda llamada no hace otra petición', () => {
		service.getConfig('Primaria' as never, 2026).subscribe();
		http.expectOne((r) => r.url.includes('/nivel/')).flush(config);

		service.getConfig('Primaria' as never, 2026).subscribe();

		http.expectNone((r) => r.url.includes('/nivel/'));
	});
});
// #endregion
