import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { EduPaginator } from './edu-paginator';

@Component({
	standalone: true,
	imports: [EduPaginator],
	template: `<edu-paginator [rows]="10" [first]="10" [totalRecords]="35" [rowsPerPageOptions]="[10, 20]" />`,
})
class HostComponent {}

describe('EduPaginator — nombres accesibles (F12 F4 A3-P10)', () => {
	function render(): HTMLElement {
		const fixture = TestBed.createComponent(HostComponent);
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	it('los cuatro botones de navegación tienen nombre', () => {
		const labels = Array.from(render().querySelectorAll('.edu-paginator__nav')).map((b) => b.getAttribute('aria-label'));
		expect(labels).toEqual(['Primera página', 'Página anterior', 'Página siguiente', 'Última página']);
	});

	it('cada número de página tiene nombre y la página actual se marca con aria-current', () => {
		const pages = Array.from(render().querySelectorAll('.edu-paginator__page'));
		expect(pages.map((p) => p.getAttribute('aria-label'))).toEqual(['Página 1', 'Página 2', 'Página 3', 'Página 4']);
		expect(pages.map((p) => p.getAttribute('aria-current'))).toEqual([null, 'page', null, null]);
	});

	it('el selector de filas por página tiene nombre', () => {
		expect(render().querySelector('select.edu-paginator__rows')?.getAttribute('aria-label')).toBe('Filas por página');
	});
});
