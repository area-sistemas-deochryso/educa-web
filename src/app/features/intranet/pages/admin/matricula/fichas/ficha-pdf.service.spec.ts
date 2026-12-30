import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FichasApiService } from '../services/fichas-api.service';
import { FichaPdfService, mensajeDeErrorPdf, nombreArchivoPdf } from './ficha-pdf.service';

describe('mensajeDeErrorPdf', () => {
	it('da un mensaje en español según el estado, sin texto del servidor', () => {
		expect(mensajeDeErrorPdf({ status: 0 })).toContain('conexión');
		expect(mensajeDeErrorPdf({ status: 404 })).toContain('ya no existe');
		expect(mensajeDeErrorPdf({ status: 403 })).toContain('permiso');
		expect(mensajeDeErrorPdf({ status: 500 })).toContain('No se pudo generar el PDF');
		expect(mensajeDeErrorPdf(null)).toContain('No se pudo generar el PDF');
	});
});

describe('FichaPdfService', () => {
	let service: FichaPdfService;
	let api: { pdf: ReturnType<typeof vi.fn> };

	beforeEach(() => {
		api = { pdf: vi.fn(() => of(new Blob(['%PDF']))) };
		window.URL.createObjectURL = vi.fn(() => 'blob:x');
		window.URL.revokeObjectURL = vi.fn();
		TestBed.configureTestingModule({ providers: [FichaPdfService, { provide: FichasApiService, useValue: api }] });
		service = TestBed.inject(FichaPdfService);
	});

	it('el nombre de descarga coincide con el del servidor', () => {
		expect(nombreArchivoPdf(12)).toBe('ficha-inscripcion-12.pdf');
	});

	it('pide el PDF y lo abre en una pestaña nueva', async () => {
		const ventana = { closed: false, location: { href: '' }, close: vi.fn() } as unknown as Window;
		const abrir = vi.spyOn(window, 'open').mockReturnValue(ventana);

		expect(await service.ver(7)).toBe(true);
		expect(api.pdf).toHaveBeenCalledWith(7);
		expect(abrir).toHaveBeenCalledWith('', '_blank');
		expect(ventana.location.href).toBe('blob:x');
		expect(service.error()).toBeNull();
		expect(service.cargandoId()).toBeNull();
	});

	it('si falla, cierra la pestaña en blanco, deja el mensaje y libera el estado de carga', async () => {
		const cerrar = vi.fn();
		vi.spyOn(window, 'open').mockReturnValue({ closed: false, location: { href: '' }, close: cerrar } as unknown as Window);
		api.pdf.mockReturnValue(throwError(() => ({ status: 404 })));

		expect(await service.ver(7)).toBe(false);
		expect(cerrar).toHaveBeenCalled();
		expect(service.error()).toContain('ya no existe');
		expect(service.cargandoId()).toBeNull();
	});

	it('si bloquean la pestaña, descarga el archivo', async () => {
		vi.spyOn(window, 'open').mockReturnValue(null);
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

		expect(await service.ver(7)).toBe(true);
		expect(click).toHaveBeenCalled();
	});

	it('no acepta un segundo pedido mientras hay uno en curso', async () => {
		const pendiente = new Promise<Blob>(() => undefined);
		api.pdf.mockReturnValue({ subscribe: () => undefined, pipe: () => pendiente });
		void service.ver(1);

		expect(service.cargandoId()).toBe(1);
		expect(await service.ver(2)).toBe(false);
		expect(api.pdf).toHaveBeenCalledTimes(1);
	});
});
