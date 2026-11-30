import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { ErrorStateComponent } from './error-state.component';

/**
 * Prueba de cableado en el DOM: `edu-button` no tiene salida `onClick` (solo un `<button>` nativo), así que un
 * `(onClick)` dejaba «Reintentar» mudo en todas las pantallas sin que ningún test del facade lo notara.
 */
describe('ErrorStateComponent', () => {
	it('al pulsar «Reintentar» emite retry', () => {
		const fixture = TestBed.createComponent(ErrorStateComponent);
		const reintentar = vi.fn();
		fixture.componentInstance.retry.subscribe(reintentar);
		fixture.detectChanges();

		(fixture.nativeElement.querySelector('edu-button button') as HTMLButtonElement).click();

		expect(reintentar).toHaveBeenCalledTimes(1);
	});
});
