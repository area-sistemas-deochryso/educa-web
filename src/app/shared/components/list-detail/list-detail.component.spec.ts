import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ListDetailComponent } from './list-detail.component';

@Component({
	standalone: true,
	imports: [ListDetailComponent],
	template: `
		<app-list-detail [open]="open()" (closed)="open.set(false)">
			<div list>Filas</div>
			<div detail>Contenido</div>
		</app-list-detail>
	`,
})
class HostComponent {
	readonly open = signal(false);
}

describe('ListDetailComponent', () => {
	it('muestra el texto vacío sin selección y el detalle al abrir; el botón cierra', async () => {
		const fixture = TestBed.createComponent(HostComponent);
		await fixture.whenStable();
		const el = fixture.nativeElement as HTMLElement;
		expect(el.querySelector('.list-detail__empty')).not.toBeNull();
		expect(el.querySelector('.list-detail__close')).toBeNull();

		fixture.componentInstance.open.set(true);
		await fixture.whenStable();
		expect(el.querySelector('.list-detail__empty')).toBeNull();
		expect(el.querySelector('[detail]')?.textContent).toContain('Contenido');

		el.querySelector<HTMLButtonElement>('.list-detail__close')?.click();
		expect(fixture.componentInstance.open()).toBe(false);
	});
});
