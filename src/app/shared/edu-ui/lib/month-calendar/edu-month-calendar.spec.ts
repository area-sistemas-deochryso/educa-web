import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EDU_ATTENDANCE_STATUS } from '../status-chip/edu-status-tone';
import { EduMonthCalendar, type EduCalendarDay } from './edu-month-calendar';

// Marzo 2026: el 1 cae domingo. Con datos solo el 2 (lun), 3 (mar), 4 (mié) y 10 (mar).
const day = (d: number, status = EDU_ATTENDANCE_STATUS.present): EduCalendarDay => ({
	date: new Date(2026, 2, d),
	label: `${d} de marzo: ${status.label}`,
	status,
});

@Component({
	standalone: true,
	imports: [EduMonthCalendar],
	template: `
		<edu-month-calendar [(month)]="month" [(selected)]="selected" [days]="days()" [weekdays]="weekdays()">
			<ng-template #detail let-entry>
				<p class="detail-text">Detalle: {{ entry.label }}</p>
			</ng-template>
		</edu-month-calendar>
	`,
})
class HostComponent {
	readonly month = signal(new Date(2026, 2, 1));
	readonly selected = signal<Date | null>(null);
	readonly weekdays = signal<'mon-fri' | 'mon-sun'>('mon-sun');
	readonly days = signal<EduCalendarDay[]>([
		day(2),
		day(3, EDU_ATTENDANCE_STATUS.absent),
		day(4, EDU_ATTENDANCE_STATUS.late),
		day(10),
	]);
}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	const el: HTMLElement = fixture.nativeElement;
	const buttons = () => Array.from(el.querySelectorAll<HTMLButtonElement>('button.edu-month-calendar__day'));
	const key = (target: HTMLElement, k: string) => {
		target.focus();
		target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
	};
	return { fixture, host: fixture.componentInstance, el, buttons, key };
}

describe('edu-month-calendar', () => {
	it('solo los días con datos son botones; cada uno con una etiqueta accesible', async () => {
		const { buttons } = await setup();
		expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual([
			'2 de marzo: Asistió',
			'3 de marzo: Falta',
			'4 de marzo: Tardanza',
			'10 de marzo: Asistió',
		]);
	});

	it('las celdas sin datos son aria-hidden y no reciben foco', async () => {
		const { el } = await setup();
		const blanks = el.querySelectorAll('.edu-month-calendar__cell--blank');
		expect(blanks.length).toBeGreaterThan(20);
		for (const cell of Array.from(blanks)) {
			expect(cell.getAttribute('aria-hidden')).toBe('true');
			expect(cell.querySelector('button')).toBeNull();
		}
	});

	it('una sola parada de Tab para todo el calendario', async () => {
		const { buttons } = await setup();
		expect(buttons().filter((b) => b.tabIndex === 0).length).toBe(1);
	});

	it('las flechas recorren los días con datos, saltando los vacíos', async () => {
		const { buttons, key } = await setup();
		const [d2, d3, d4, d10] = buttons();
		key(d2, 'ArrowRight');
		expect(document.activeElement).toBe(d3);
		key(d3, 'ArrowRight');
		expect(document.activeElement).toBe(d4);
		key(d3, 'ArrowDown'); // mismo día de la semana, semana siguiente: el 10
		expect(document.activeElement).toBe(d10);
	});

	it('seleccionar un día lo marca y proyecta el detalle en la región aria-live', async () => {
		const { el, host, buttons, fixture } = await setup();
		expect(el.querySelector('.detail-text')).toBeNull();
		buttons()[1].click();
		await fixture.whenStable();
		expect(host.selected()?.getDate()).toBe(3);
		expect(buttons()[1].getAttribute('aria-pressed')).toBe('true');
		const live = el.querySelector('[aria-live="polite"]');
		expect(live?.textContent).toContain('Detalle: 3 de marzo: Falta');
	});

	it('PageDown y PageUp cambian de mes', async () => {
		const { host, buttons, key, fixture } = await setup();
		key(buttons()[0], 'PageDown');
		await fixture.whenStable();
		expect(host.month().getMonth()).toBe(3);
		key(document.activeElement as HTMLElement, 'PageUp');
		await fixture.whenStable();
		expect(host.month().getMonth()).toBe(2);
	});

	it('si el mes nuevo no tiene datos, el foco no se pierde (queda en el calendario)', async () => {
		const { el, buttons, key, fixture } = await setup();
		key(buttons()[0], 'PageDown');
		await fixture.whenStable();
		await fixture.whenStable();
		expect(el.contains(document.activeElement)).toBe(true);
	});

	it('con lunes a viernes no hay columnas de fin de semana', async () => {
		const { el, host, fixture } = await setup();
		host.weekdays.set('mon-fri');
		await fixture.whenStable();
		expect(el.querySelectorAll('[role="columnheader"]').length).toBe(5);
		for (const row of Array.from(el.querySelectorAll('[role="row"]'))) {
			expect(row.children.length).toBe(5);
		}
	});
});
