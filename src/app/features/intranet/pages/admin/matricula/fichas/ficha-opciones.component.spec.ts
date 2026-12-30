import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { FichaOpcionesComponent } from './ficha-opciones.component';

const OPCIONES = [
	{ valor: 'A', etiqueta: 'Uno' },
	{ valor: 'B', etiqueta: 'Dos' },
];

function montar(activos: string | string[] | null, deshabilitado = false) {
	const fixture = TestBed.createComponent(FichaOpcionesComponent);
	fixture.componentRef.setInput('opciones', OPCIONES);
	fixture.componentRef.setInput('activos', activos);
	fixture.componentRef.setInput('etiquetaId', 'etiqueta-x');
	fixture.componentRef.setInput('testid', 'x');
	fixture.componentRef.setInput('deshabilitado', deshabilitado);
	fixture.detectChanges();
	return fixture;
}

describe('FichaOpcionesComponent', () => {
	it('es un grupo con nombre cuyos botones indican si están activos con aria-pressed', () => {
		const el = montar('B').nativeElement as HTMLElement;

		expect(el.querySelector('[role="group"]')?.getAttribute('aria-labelledby')).toBe('etiqueta-x');
		expect(el.querySelector('[data-testid="x-a"]')?.getAttribute('aria-pressed')).toBe('false');
		expect(el.querySelector('[data-testid="x-b"]')?.getAttribute('aria-pressed')).toBe('true');
	});

	it('acepta varios activos a la vez', () => {
		const el = montar(['A', 'B']).nativeElement as HTMLElement;

		expect(el.querySelectorAll('[aria-pressed="true"]').length).toBe(2);
	});

	it('tocar un botón emite su valor', () => {
		const fixture = montar(null);
		const emitidos: string[] = [];
		fixture.componentInstance.elegir.subscribe((v) => emitidos.push(v));

		(fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="x-b"]')?.click();

		expect(emitidos).toEqual(['B']);
	});

	it('deshabilitado no deja tocar', () => {
		const el = montar(null, true).nativeElement as HTMLElement;

		expect(el.querySelector<HTMLButtonElement>('[data-testid="x-a"]')?.disabled).toBe(true);
	});
});
