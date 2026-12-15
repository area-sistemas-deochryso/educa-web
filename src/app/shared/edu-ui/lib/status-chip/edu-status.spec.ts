import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduStatusCell } from './edu-status-cell';
import { EduStatusChip } from './edu-status-chip';
import { EDU_ATTENDANCE_STATUS, EDU_TASK_STATUS, type EduStatusDescriptor } from './edu-status-tone';

@Component({
	standalone: true,
	imports: [EduStatusChip, EduStatusCell],
	template: `
		<edu-status-chip [label]="status().label" [tone]="status().tone" [dashed]="dashed()" />
		<edu-status-cell
			[status]="status()"
			label="Estudiante 07, mar 17: Falta"
			[selected]="selected()"
			(pressed)="presses = presses + 1"
		/>
	`,
})
class HostComponent {
	readonly status = signal<EduStatusDescriptor>(EDU_ATTENDANCE_STATUS.absent);
	readonly dashed = signal(false);
	readonly selected = signal(false);
	presses = 0;
}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	const el: HTMLElement = fixture.nativeElement;
	return { fixture, host: fixture.componentInstance, el };
}

describe('mapas de estado', () => {
	it('cada estado de asistencia tiene texto; solo «Sin registro» no tiene letra', () => {
		const entries = Object.values(EDU_ATTENDANCE_STATUS);
		expect(entries.map((e) => e.label)).toEqual(['Asistió', 'Tardanza', 'Falta', 'Justificada', 'Sin registro']);
		expect(entries.filter((e) => !e.letter).map((e) => e.label)).toEqual(['Sin registro']);
	});

	it('cada estado de tarea tiene texto no vacío', () => {
		expect(Object.values(EDU_TASK_STATUS).map((e) => e.label)).toEqual([
			'Pendiente',
			'Borrador',
			'Entregada',
			'Calificada',
			'Vencida',
		]);
	});
});

describe('edu-status-chip', () => {
	it('muestra el texto del estado (legible sin color)', async () => {
		const { el } = await setup();
		expect(el.querySelector('edu-status-chip')?.textContent?.trim()).toBe('Falta');
	});

	it('aplica el tono recibido y el borde punteado solo si se pide', async () => {
		const { el, host, fixture } = await setup();
		const chip = () => el.querySelector('.edu-status-chip') as HTMLElement;
		expect(chip().dataset['tone']).toBe('danger');
		expect(chip().classList.contains('edu-status-chip--dashed')).toBe(false);

		host.status.set(EDU_ATTENDANCE_STATUS.unregistered);
		host.dashed.set(true);
		await fixture.whenStable();
		expect(chip().dataset['tone']).toBe('neutral');
		expect(chip().classList.contains('edu-status-chip--dashed')).toBe(true);
	});
});

describe('edu-status-cell', () => {
	it('es un botón con el nombre accesible recibido, no solo la letra', async () => {
		const { el } = await setup();
		const button = el.querySelector('edu-status-cell button') as HTMLButtonElement;
		expect(button.getAttribute('aria-label')).toBe('Estudiante 07, mar 17: Falta');
		expect(button.textContent?.trim()).toBe('F');
	});

	it('emite pressed al hacer click y refleja aria-pressed', async () => {
		const { el, host, fixture } = await setup();
		const button = el.querySelector('edu-status-cell button') as HTMLButtonElement;
		expect(button.getAttribute('aria-pressed')).toBe('false');
		button.click();
		expect(host.presses).toBe(1);

		host.selected.set(true);
		await fixture.whenStable();
		expect(button.getAttribute('aria-pressed')).toBe('true');
	});

	it('«Sin registro» no muestra letra pero conserva su nombre accesible', async () => {
		const { el, host, fixture } = await setup();
		host.status.set(EDU_ATTENDANCE_STATUS.unregistered);
		await fixture.whenStable();
		const button = el.querySelector('edu-status-cell button') as HTMLButtonElement;
		expect(button.textContent?.trim()).toBe('');
		expect(button.classList.contains('edu-status-cell--empty')).toBe(true);
		expect(button.getAttribute('aria-label')).toBeTruthy();
	});
});
