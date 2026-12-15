import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduActionBar } from './edu-action-bar';

@Component({
	standalone: true,
	imports: [EduActionBar],
	template: `
		<edu-action-bar [count]="count()" [summary]="count() + ' seleccionados'" (cleared)="cleared = cleared + 1">
			<button actions type="button" id="justify">Justificar</button>
		</edu-action-bar>
	`,
})
class HostComponent {
	readonly count = signal(0);
	cleared = 0;
}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	const el: HTMLElement = fixture.nativeElement;
	const bar = () => el.querySelector('.edu-action-bar');
	const live = () => el.querySelector('[aria-live="polite"]')?.textContent?.trim();
	return { fixture, host: fixture.componentInstance, el, bar, live };
}

describe('edu-action-bar', () => {
	it('con 0 seleccionados no se renderiza ni anuncia nada', async () => {
		const { bar, live } = await setup();
		expect(bar()).toBeNull();
		expect(live()).toBe('');
	});

	it('con ≥ 1 muestra el contador, proyecta las acciones y lo anuncia en aria-live', async () => {
		const { fixture, host, el, bar, live } = await setup();
		host.count.set(3);
		await fixture.whenStable();
		expect(bar()?.textContent).toContain('3 seleccionados');
		expect(el.querySelector('#justify')).not.toBeNull();
		expect(live()).toBe('3 seleccionados');
	});

	it('«Quitar selección» y Esc emiten cleared', async () => {
		const { fixture, host, el } = await setup();
		host.count.set(2);
		await fixture.whenStable();
		el.querySelector<HTMLButtonElement>('.edu-action-bar__clear')!.click();
		expect(host.cleared).toBe(1);
		el.querySelector<HTMLElement>('#justify')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		expect(host.cleared).toBe(2);
	});

	it('es una región con nombre accesible', async () => {
		const { fixture, host, bar } = await setup();
		host.count.set(1);
		await fixture.whenStable();
		expect(bar()?.getAttribute('role')).toBe('region');
		expect(bar()?.getAttribute('aria-label')).toBeTruthy();
	});
});
