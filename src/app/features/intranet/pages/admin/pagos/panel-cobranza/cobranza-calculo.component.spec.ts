import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { CobranzaCalculoComponent } from './cobranza-calculo.component';

const matchMediaOriginal = window.matchMedia;

function montar(angosto: boolean): HTMLElement {
	window.matchMedia = ((query: string) => ({
		matches: angosto,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
	const fixture = TestBed.createComponent(CobranzaCalculoComponent);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('CobranzaCalculoComponent · plegado en móvil (A3-P05)', () => {
	afterEach(() => {
		window.matchMedia = matchMediaOriginal;
	});

	it('en escritorio sigue siempre desplegado, sin `details`', () => {
		const el = montar(false);
		expect(el.querySelector('details')).toBeNull();
		expect(el.querySelector('h3')?.textContent).toContain('Cómo se calcula');
		expect(el.querySelectorAll('li')).toHaveLength(5);
	});

	it('en móvil es un `details` cerrado: el contenido es el mismo, pero no ocupa ~370 px', () => {
		const el = montar(true);
		const details = el.querySelector('details') as HTMLDetailsElement;

		expect(details).toBeTruthy();
		expect(details.open).toBe(false);
		expect(details.querySelector('summary')?.textContent).toContain('Cómo se calcula');
		expect(details.querySelectorAll('li')).toHaveLength(5);
	});
});
