import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduTab } from './edu-tab';
import { EduTabs } from './edu-tabs';

@Component({
	standalone: true,
	imports: [EduTabs, EduTab],
	template: `
		<edu-tabs value="a">
			<edu-tab value="a" [count]="count()">Faltas</edu-tab>
			<edu-tab value="b">Todos</edu-tab>
		</edu-tabs>
	`,
})
class HostComponent {
	readonly count = signal<number | null | undefined>(3);
}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	const el: HTMLElement = fixture.nativeElement;
	const tab = (index: number) => el.querySelectorAll<HTMLButtonElement>('button[role="tab"]')[index];
	return { fixture, host: fixture.componentInstance, tab };
}

describe('edu-tab [count]', () => {
	it('muestra la insignia y el texto del tab incluye el número para lector de pantalla', async () => {
		const { tab } = await setup();
		expect(tab(0).querySelector('.edu-tab__count')?.textContent).toBe('3');
		expect(tab(0).querySelector('.edu-tab__count')?.getAttribute('aria-hidden')).toBe('true');
		// Nombre accesible = texto del botón sin lo aria-hidden: «Faltas, 3».
		const accessible = Array.from(tab(0).childNodes)
			.filter((n) => n.nodeType !== Node.COMMENT_NODE)
			.filter((n) => !(n instanceof Element && n.getAttribute('aria-hidden') === 'true'))
			.map((n) => n.textContent)
			.join('')
			.replace(/\s+/g, ' ')
			.trim();
		expect(accessible).toBe('Faltas, 3');
	});

	it('0 se muestra; null y undefined no', async () => {
		const { fixture, host, tab } = await setup();
		host.count.set(0);
		await fixture.whenStable();
		expect(tab(0).querySelector('.edu-tab__count')?.textContent).toBe('0');
		host.count.set(null);
		await fixture.whenStable();
		expect(tab(0).querySelector('.edu-tab__count')).toBeNull();
		host.count.set(undefined);
		await fixture.whenStable();
		expect(tab(0).querySelector('.edu-tab__count')).toBeNull();
	});

	it('un tab sin count queda como antes', async () => {
		const { tab } = await setup();
		expect(tab(1).querySelector('.edu-tab__count')).toBeNull();
		expect(tab(1).textContent?.trim()).toBe('Todos');
	});
});
