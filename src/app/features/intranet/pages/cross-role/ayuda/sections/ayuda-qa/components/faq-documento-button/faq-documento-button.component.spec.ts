import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '@config/environment';
import * as helpers from '@core/helpers';
import { FaqDocumentoButtonComponent } from './faq-documento-button.component';

const API = `${environment.apiUrl}/api/faq/documento`;

describe('FaqDocumentoButtonComponent', () => {
	let httpMock: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			imports: [FaqDocumentoButtonComponent],
			providers: [provideHttpClient(), provideHttpClientTesting()],
		});
		httpMock = TestBed.inject(HttpTestingController);
	});

	afterEach(() => vi.restoreAllMocks());

	it('sin guía pide el documento completo y lo baja con el nombre general', () => {
		const baja = vi.spyOn(helpers, 'downloadBlob').mockImplementation(() => undefined);
		const component = TestBed.createComponent(FaqDocumentoButtonComponent).componentInstance;

		component.descargar();
		expect(component.descargando()).toBe(true);
		const req = httpMock.expectOne((r) => r.url === API);
		expect(req.request.params.has('faqId')).toBe(false);
		req.flush(new Blob(['x']));

		expect(baja).toHaveBeenCalledWith(expect.any(Blob), 'guias-ayuda-educa.docx');
		expect(component.descargando()).toBe(false);
	});

	it('con faqId pide solo esa guía', () => {
		vi.spyOn(helpers, 'downloadBlob').mockImplementation(() => undefined);
		const fixture = TestBed.createComponent(FaqDocumentoButtonComponent);
		fixture.componentRef.setInput('faqId', 7);

		fixture.componentInstance.descargar();

		const req = httpMock.expectOne((r) => r.url === API);
		expect(req.request.params.get('faqId')).toBe('7');
		req.flush(new Blob(['x']));
	});

	it('si falla, vuelve a habilitar el botón sin bajar nada', () => {
		const baja = vi.spyOn(helpers, 'downloadBlob').mockImplementation(() => undefined);
		const component = TestBed.createComponent(FaqDocumentoButtonComponent).componentInstance;

		component.descargar();
		httpMock.expectOne((r) => r.url === API).error(new ProgressEvent('error'));

		expect(baja).not.toHaveBeenCalled();
		expect(component.descargando()).toBe(false);
	});
});
