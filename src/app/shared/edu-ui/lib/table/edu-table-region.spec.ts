import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduTable } from './edu-table';

@Component({
	standalone: true,
	imports: [EduTable],
	template: `
		<edu-table [value]="rows" [scrollable]="scrollable()" [ariaLabel]="label()">
			<ng-template #header>
				<tr>
					<th class="edu-col-sticky-start">Estudiante</th>
					<th>L 2</th>
				</tr>
			</ng-template>
			<ng-template #body let-row>
				<tr>
					<th class="edu-col-sticky-start">{{ row }}</th>
					<td>F</td>
				</tr>
			</ng-template>
		</edu-table>
	`,
})
class HostComponent {
	readonly rows = ['Estudiante 01', 'Estudiante 02'];
	readonly scrollable = signal(true);
	readonly label = signal<string | undefined>('Matriz de asistencia');
}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	const wrapper = () => (fixture.nativeElement as HTMLElement).querySelector('.edu-table-wrapper') as HTMLElement;
	return { fixture, host: fixture.componentInstance, wrapper };
}

describe('edu-table — región con scroll enfocable y columna fija', () => {
	it('scrollable + ariaLabel: la región se puede enfocar con teclado y tiene nombre', async () => {
		const { wrapper } = await setup();
		expect(wrapper().getAttribute('role')).toBe('region');
		expect(wrapper().getAttribute('tabindex')).toBe('0');
		expect(wrapper().getAttribute('aria-label')).toBe('Matriz de asistencia');
	});

	it('sin ariaLabel una tabla scrollable existente queda como estaba', async () => {
		const { fixture, host, wrapper } = await setup();
		host.label.set(undefined);
		await fixture.whenStable();
		expect(wrapper().getAttribute('role')).toBeNull();
		expect(wrapper().getAttribute('tabindex')).toBeNull();
	});

	it('sin scrollable no hay región aunque haya nombre', async () => {
		const { fixture, host, wrapper } = await setup();
		host.scrollable.set(false);
		await fixture.whenStable();
		expect(wrapper().getAttribute('role')).toBeNull();
	});

	it('las clases de columna fija llegan al th del encabezado y del cuerpo', async () => {
		const { fixture } = await setup();
		const el: HTMLElement = fixture.nativeElement;
		expect(el.querySelectorAll('thead th.edu-col-sticky-start').length).toBe(1);
		expect(el.querySelectorAll('tbody th.edu-col-sticky-start').length).toBe(2);
	});
});
