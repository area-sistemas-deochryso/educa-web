// * Tests for VideoconferenciaSalaComponent — ciclo de vida: nada debe armarse tras salir de la sala (#217).
// #region Imports
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Subject } from 'rxjs';

import { ErrorHandlerService } from '@core/services';
import { VideoconferenciasFacade } from '../../services/videoconferencias.facade';
import { VideoconferenciaSalaComponent } from './videoconferencia-sala.component';
// #endregion

// #region Tests
describe('VideoconferenciaSalaComponent', () => {
	const token$ = new Subject<{ appId: string; jwt: string }>();
	const getJaaSToken = vi.fn(() => token$.asObservable());
	const showWarning = vi.fn();

	beforeEach(() => {
		vi.useFakeTimers();
		getJaaSToken.mockClear();
		showWarning.mockClear();
		TestBed.configureTestingModule({
			providers: [
				provideZonelessChangeDetection(),
				{
					provide: VideoconferenciasFacade,
					useValue: {
						getJaaSToken,
						isModerator: signal(false),
						isProfesor: signal(false),
						displayName: signal('Ana'),
						leaveSala: vi.fn(),
					},
				},
				{ provide: ErrorHandlerService, useValue: { showWarning, showError: vi.fn() } },
			],
		});
	});

	afterEach(() => vi.useRealTimers());

	/** JWT cuyo `exp` queda a 1 hora: el aviso de expiración se programaría a los ~55 min. */
	function jwtExpiringInOneHour(): string {
		const exp = Math.floor(Date.now() / 1000) + 3600;
		const payload = btoa(JSON.stringify({ exp }));
		return `h.${payload}.s`;
	}

	it('una respuesta de token que llega tras destruir el componente no arma el aviso de expiración ni inyecta el script', () => {
		const fixture = TestBed.createComponent(VideoconferenciaSalaComponent);
		fixture.componentRef.setInput('roomName', 'sala');
		fixture.componentRef.setInput('cursoNombre', 'Mate');
		fixture.componentRef.setInput('horarioId', 1);
		fixture.detectChanges();
		const appendChild = vi.spyOn(document.head, 'appendChild');

		fixture.destroy();
		token$.next({ appId: 'app', jwt: jwtExpiringInOneHour() });
		vi.advanceTimersByTime(2 * 60 * 60 * 1000);

		expect(showWarning).not.toHaveBeenCalled();
		expect(appendChild).not.toHaveBeenCalled();
	});
});
// #endregion
