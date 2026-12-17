// * Anuncios del estudiante (P127 F8): solo publicaciones de profesores; verlas las marca como leídas, salvo en «ver como».
// #region Imports
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import type { Observable } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { ViewAsContextService } from '@core/services/view-as';
import type { AnuncioDto } from '@data/models';
import { ForoUnreadService } from '@intranet-shared/services';
import { SalonMensajeriaApiService } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria-api.service';
import { EstudianteForoComponent } from './estudiante-foro.component';
// #endregion

registerLocaleData(localeEs);

// #region Fixtures
const anuncio = (id: number, parcial: Partial<AnuncioDto> = {}): AnuncioDto => ({
	id,
	conversacionId: 7,
	horarioId: 5,
	cursoId: 50,
	cursoNombre: 'Matemática',
	remitenteNombre: 'Profesora de prueba',
	contenido: `Anuncio ${id}`,
	fechaEnvio: '2026-09-29T10:00:00',
	...parcial,
});

function render(respuesta: Observable<AnuncioDto[]>, verComo = false) {
	const marcarLeido = vi.fn(() => of(undefined));
	TestBed.configureTestingModule({
		providers: [
			provideRouter([]),
			{ provide: LOCALE_ID, useValue: 'es' },
			{ provide: SalonMensajeriaApiService, useValue: { getAnuncios: () => respuesta, marcarLeido } },
			{ provide: ViewAsContextService, useValue: { activeContext: signal(verComo ? { entityId: 1 } : null) } },
			{ provide: ForoUnreadService, useValue: { totalConversaciones: signal(0), refresh: vi.fn() } },
		],
	});
	const fixture = TestBed.createComponent(EstudianteForoComponent);
	fixture.detectChanges();
	return { fixture, el: fixture.nativeElement as HTMLElement, marcarLeido };
}
// #endregion

describe('EstudianteForoComponent', () => {
	it('marca como leída cada conversación mostrada, una sola vez', () => {
		const { marcarLeido } = render(of([anuncio(1), anuncio(2), anuncio(3, { conversacionId: 8 })]));

		expect(marcarLeido.mock.calls).toEqual([[7], [8]]);
	});

	it('en «ver como» no marca nada', () => {
		const { marcarLeido } = render(of([anuncio(1)]), true);

		expect(marcarLeido).not.toHaveBeenCalled();
	});

	it('filtra por curso', () => {
		const { fixture, el } = render(of([anuncio(1), anuncio(2, { cursoId: 60, cursoNombre: 'Inglés' })]));

		fixture.componentInstance.cursoFiltro.set(60);
		fixture.detectChanges();

		expect(el.textContent).toContain('Anuncio 2');
		expect(el.textContent).not.toContain('Anuncio 1');
	});

	it('si la consulta falla, muestra error y no un vacío', () => {
		const { el } = render(throwError(() => ({ status: 404 })));

		expect(el.querySelector('[data-kind="error"]')).not.toBeNull();
		expect(el.querySelector('[data-kind="empty"]')).toBeNull();
	});
});
