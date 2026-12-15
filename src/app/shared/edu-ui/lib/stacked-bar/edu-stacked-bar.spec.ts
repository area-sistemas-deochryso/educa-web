import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduStackedBar, type EduStackedBarSegment } from './edu-stacked-bar';

@Component({
	standalone: true,
	imports: [EduStackedBar],
	template: `<edu-stacked-bar [segments]="segments()" ariaLabel="Asistencia de marzo" [showLegend]="legend()" />`,
})
class HostComponent {
	readonly segments = signal<EduStackedBarSegment[]>([
		{ label: 'Asistió', value: 18, tone: 'success' },
		{ label: 'Tardanza', value: 2, tone: 'warn' },
		{ label: 'Falta', value: 0, tone: 'danger' },
	]);
	readonly legend = signal(true);
}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	return { fixture, host: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
}

describe('edu-stacked-bar', () => {
	it('describe todos los estados en el nombre accesible, también los de valor 0', async () => {
		const { el } = await setup();
		const img = el.querySelector('[role="img"]') as HTMLElement;
		expect(img.getAttribute('aria-label')).toBe('Asistencia de marzo: Asistió 18, Tardanza 2, Falta 0');
	});

	it('dibuja solo los segmentos con valor y reparte el ancho por su valor', async () => {
		const { el } = await setup();
		const segments = Array.from(el.querySelectorAll<HTMLElement>('.edu-stacked-bar__segment'));
		expect(segments.map((s) => s.dataset['tone'])).toEqual(['success', 'warn']);
		expect(segments.map((s) => s.style.flexGrow)).toEqual(['18', '2']);
	});

	it('la leyenda repite etiqueta y número (no depende del color) y puede ocultarse', async () => {
		const { el, host, fixture } = await setup();
		expect(el.querySelector('.edu-stacked-bar__legend')?.textContent).toContain('Tardanza 2');
		host.legend.set(false);
		await fixture.whenStable();
		expect(el.querySelector('.edu-stacked-bar__legend')).toBeNull();
	});

	it('suma 0: pista neutra vacía, sin segmentos', async () => {
		const { el, host, fixture } = await setup();
		host.segments.set([{ label: 'Asistió', value: 0, tone: 'success' }]);
		await fixture.whenStable();
		expect(el.querySelectorAll('.edu-stacked-bar__segment').length).toBe(0);
		expect(el.querySelector('.edu-stacked-bar__track--empty')).not.toBeNull();
	});
});
