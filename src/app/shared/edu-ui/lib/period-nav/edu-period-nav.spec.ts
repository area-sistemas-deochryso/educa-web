import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduPeriodNav } from './edu-period-nav';

@Component({
	standalone: true,
	imports: [EduPeriodNav],
	template: `
		<edu-period-nav
			label="marzo de 2026"
			prevLabel="Mes anterior"
			nextLabel="Mes siguiente"
			[nextDisabled]="nextDisabled()"
			(prev)="prevs = prevs + 1"
			(next)="nexts = nexts + 1"
		/>
	`,
})
class HostComponent {
	readonly nextDisabled = signal(false);
	prevs = 0;
	nexts = 0;
}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	const el: HTMLElement = fixture.nativeElement;
	const byLabel = (label: string) => el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
	return { fixture, host: fixture.componentInstance, el, byLabel };
}

describe('edu-period-nav', () => {
	it('muestra el periodo y nombra cada botón', async () => {
		const { el, byLabel } = await setup();
		expect(el.querySelector('.edu-period-nav__label')?.textContent).toBe('marzo de 2026');
		expect(byLabel('Mes anterior')).not.toBeNull();
		expect(byLabel('Mes siguiente')).not.toBeNull();
	});

	it('emite prev y next', async () => {
		const { host, byLabel } = await setup();
		byLabel('Mes anterior').click();
		byLabel('Mes siguiente').click();
		byLabel('Mes siguiente').click();
		expect(host.prevs).toBe(1);
		expect(host.nexts).toBe(2);
	});

	it('un botón deshabilitado no emite', async () => {
		const { fixture, host, byLabel } = await setup();
		host.nextDisabled.set(true);
		await fixture.whenStable();
		byLabel('Mes siguiente').click();
		expect(byLabel('Mes siguiente').disabled).toBe(true);
		expect(host.nexts).toBe(0);
	});
});
