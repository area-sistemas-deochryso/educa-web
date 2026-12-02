import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import type { QuienesDeben } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { PanelCobranzaComponent } from './panel-cobranza.component';
import { PanelCobranzaFacade } from './panel-cobranza.facade';

const LISTA: QuienesDeben = {
	fecha: '2026-11-02',
	anioSinParametros: false,
	totales: { alumnos: 0, cuotas: 0, deuda: 0 },
	salones: [],
	filas: { data: [], total: 0, page: 1, pageSize: 20 },
};

const matchMediaOriginal = window.matchMedia;

function angosto(si: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: si,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
}

describe('PanelCobranzaComponent', () => {
	const panelApi = { panel: vi.fn(), cortes: vi.fn(), guardarCorte: vi.fn() };
	const pagosApi = { deben: vi.fn(), debenExcel: vi.fn() };

	beforeEach(() => {
		panelApi.panel.mockReset().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
		panelApi.cortes.mockReset().mockReturnValue(of([]));
		pagosApi.deben.mockReset().mockReturnValue(of(LISTA));
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				{ provide: PanelCobranzaFacade, useValue: panelApi },
				{ provide: PagosApiService, useValue: pagosApi },
			],
		});
	});

	afterEach(() => {
		window.matchMedia = matchMediaOriginal;
	});

	async function montar(): Promise<{ root: HTMLElement; detect: () => Promise<void> }> {
		const fixture = TestBed.createComponent(PanelCobranzaComponent);
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
		return {
			root: fixture.nativeElement as HTMLElement,
			detect: async () => {
				fixture.detectChanges();
				await fixture.whenStable();
			},
		};
	}

	it('si el panel falla, el mensaje dice la fecha de la foto y qué hacer, y se anuncia', async () => {
		const { root } = await montar();
		const caja = root.querySelector('.error-box');

		expect(caja?.getAttribute('role')).toBe('alert');
		expect(caja?.textContent).toMatch(/No pudimos cargar el panel de cobranza al \p{L}{3}\.? \d{2}\/\d{2}\/\d{4}\./u);
		expect(caja?.textContent).toContain('Revisa tu conexión e inténtalo de nuevo.');
		expect(caja?.textContent).toContain('Reintentar');
	});

	it('el foco va a «Reintentar» cuando aparece el error', async () => {
		const { root, detect } = await montar();
		await detect();
		const boton = root.querySelector('.error-box button') as HTMLButtonElement;

		expect(document.activeElement).toBe(boton);
	});

	it('en escritorio no hay salto «Ir a ¿Quiénes deben?»', async () => {
		angosto(false);
		const { root } = await montar();
		expect(root.querySelector('[data-testid="ir-a-deben"]')).toBeNull();
	});

	it('en móvil el salto lleva la vista y el foco al encabezado de «¿Quiénes deben?»', async () => {
		angosto(true);
		const scroll = vi.fn();
		Element.prototype.scrollIntoView = scroll;
		const { root } = await montar();

		(root.querySelector('[data-testid="ir-a-deben"]') as HTMLButtonElement).click();

		expect(scroll).toHaveBeenCalledTimes(1);
		const titulo = root.querySelector('#deben-title');
		expect(titulo?.getAttribute('tabindex')).toBe('-1');
		expect(document.activeElement).toBe(titulo);
	});
});
