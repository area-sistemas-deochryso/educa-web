import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';

import type { QuienesDeben } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { toIsoLocal } from '../panel-cobranza/panel-cobranza.logic';
import { QuienesDebenPantallaComponent } from './quienes-deben-pantalla.component';

const VACIA: QuienesDeben = {
	fecha: '2026-11-02',
	anioSinParametros: false,
	totales: { alumnos: 0, cuotas: 0, deuda: 0 },
	salones: [],
	filas: { data: [], total: 0, page: 1, pageSize: 20 },
};

const HOY = toIsoLocal(new Date());
const ANIO = HOY.slice(0, 4);

describe('QuienesDebenPantallaComponent', () => {
	const api = { deben: vi.fn(), cortes: vi.fn() };

	beforeEach(() => {
		api.deben.mockReset().mockReturnValue(of(VACIA));
		api.cortes.mockReset().mockReturnValue(of([{ anio: Number(ANIO), mes: 1, fecha: `${ANIO}-01-31` }]));
		TestBed.configureTestingModule({
			providers: [
				provideRouter([{ path: 'deben', component: QuienesDebenPantallaComponent }]),
				{ provide: PagosApiService, useValue: api },
			],
		});
	});

	async function abrir(url: string) {
		const harness = await RouterTestingHarness.create(url);
		await harness.fixture.whenStable();
		harness.detectChanges();
		return harness.fixture.nativeElement as HTMLElement;
	}

	it('sin parámetro consulta la lista a hoy, sin título interno, con los chips de fecha', async () => {
		const el = await abrir('/deben');

		expect(api.deben.mock.calls[0][0]).toMatchObject({ fecha: null });
		expect(el.querySelector('h2')).toBeNull();
		expect(el.querySelector('[data-testid="chip-hoy"]')?.getAttribute('aria-pressed')).toBe('true');
		expect(el.querySelectorAll('[data-testid="chip-corte"]')).toHaveLength(1);
	});

	it('acepta `?fecha=YYYY-MM-DD` y consulta la lista a esa fecha', async () => {
		const el = await abrir(`/deben?fecha=${ANIO}-01-31`);

		expect(api.deben.mock.calls[0][0]).toMatchObject({ fecha: `${ANIO}-01-31` });
		expect(el.querySelector('[data-testid="chip-hoy"]')?.getAttribute('aria-pressed')).toBe('false');
		expect(el.querySelector('[data-testid="chip-corte"]')?.getAttribute('aria-pressed')).toBe('true');
	});

	it.each(['basura', '2999-01-01', '2026-1-5'])('una fecha inválida o futura («%s») vale «hoy»', async (fecha) => {
		await abrir(`/deben?fecha=${fecha}`);

		expect(api.deben.mock.calls[0][0]).toMatchObject({ fecha: null });
	});

	it('elegir un chip de corte vuelve a consultar a esa fecha', async () => {
		const el = await abrir('/deben');
		api.deben.mockClear();

		(el.querySelector('[data-testid="chip-corte"]') as HTMLButtonElement).click();
		await vi.waitFor(() => expect(api.deben).toHaveBeenCalledTimes(1));

		expect(api.deben.mock.calls[0][0]).toMatchObject({ fecha: `${ANIO}-01-31` });
	});
});
