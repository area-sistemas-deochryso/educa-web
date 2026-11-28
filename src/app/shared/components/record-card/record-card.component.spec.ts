import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { RecordCardComponent, RecordCardListComponent } from './record-card.component';

@Component({
	standalone: true,
	imports: [RecordCardComponent, RecordCardListComponent],
	template: `
		<app-record-card-list>
			<app-record-card
				title="Pensión · Septiembre"
				[fields]="[{ label: 'Vence', value: '30/09/2026' }, { label: 'Saldo', value: 'S/ 225.00', emphasis: true }]"
				[muted]="muted"
			>
				<span badge>Vencida</span>
				@if (conDetalle) {
					<span detail>Anulado por admin</span>
				}
				@if (conAcciones) {
					<button actions type="button">Ajustar</button>
				}
			</app-record-card>
		</app-record-card-list>
	`,
})
class HostComponent {
	muted = false;
	conDetalle = false;
	conAcciones = false;
}

function montar(cambios: Partial<HostComponent> = {}): HTMLElement {
	const fixture = TestBed.createComponent(HostComponent);
	Object.assign(fixture.componentInstance, cambios);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('RecordCardComponent', () => {
	it('muestra el título, la insignia y los datos con su etiqueta', () => {
		const root = montar();
		const tarjeta = root.querySelector('app-record-card') as HTMLElement;

		expect(tarjeta.querySelector('.rc__title')?.textContent).toBe('Pensión · Septiembre');
		expect(tarjeta.querySelector('.rc__badge')?.textContent).toContain('Vencida');
		const pares = Array.from(tarjeta.querySelectorAll('.rc__field')).map((f) => f.textContent?.replace(/\s+/g, ' ').trim());
		expect(pares).toEqual(['Vence30/09/2026', 'SaldoS/ 225.00']);
	});

	it('resalta solo el dato marcado con `emphasis`', () => {
		const campos = Array.from(montar().querySelectorAll('.rc__field'));

		expect(campos[0].classList.contains('rc__field--emphasis')).toBe(false);
		expect(campos[1].classList.contains('rc__field--emphasis')).toBe(true);
	});

	it('es un elemento de lista dentro de una lista', () => {
		const root = montar();

		expect(root.querySelector('app-record-card-list')?.getAttribute('role')).toBe('list');
		expect(root.querySelector('app-record-card')?.getAttribute('role')).toBe('listitem');
	});

	it('`muted` apaga la tarjeta (anulada)', () => {
		expect(montar({ muted: true }).querySelector('app-record-card')?.classList.contains('record-card--muted')).toBe(true);
		expect(montar().querySelector('app-record-card')?.classList.contains('record-card--muted')).toBe(false);
	});

	it('proyecta el detalle y las acciones en su lugar', () => {
		const root = montar({ conDetalle: true, conAcciones: true });

		expect(root.querySelector('.rc__detail')?.textContent).toContain('Anulado por admin');
		expect(root.querySelector('.rc__actions button')?.textContent).toBe('Ajustar');
	});

	it('sin detalle ni acciones no proyecta nada en esas zonas', () => {
		const root = montar();

		expect(root.querySelector('.rc__detail')?.children).toHaveLength(0);
		expect(root.querySelector('.rc__actions')?.children).toHaveLength(0);
	});
});
