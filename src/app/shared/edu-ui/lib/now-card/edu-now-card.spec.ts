import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduNowCard, type EduNowCardState } from './edu-now-card';

@Component({
	standalone: true,
	imports: [EduNowCard],
	template: `
		<edu-now-card [state]="state()" title="Matemática 3.º A" timeRange="08:00 – 08:45" subtitle="Aula 12">
			<span meta id="meta">Tema: fracciones</span>
			<button actions type="button" id="primary">Tomar asistencia</button>
		</edu-now-card>
	`,
})
class HostComponent {
	readonly state = signal<EduNowCardState>('live');
}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	const el: HTMLElement = fixture.nativeElement;
	return { fixture, host: fixture.componentInstance, el, root: () => el.querySelector('.edu-now-card') as HTMLElement };
}

describe('edu-now-card', () => {
	it('muestra título, horario, subtítulo y proyecta meta y acción principal', async () => {
		const { el } = await setup();
		expect(el.querySelector('.edu-now-card__title')?.textContent).toBe('Matemática 3.º A');
		expect(el.textContent).toContain('08:00 – 08:45');
		expect(el.textContent).toContain('Aula 12');
		expect(el.querySelector('#meta')).not.toBeNull();
		expect(el.querySelector('#primary')).not.toBeNull();
	});

	it('el estado se dice con texto, no solo con el borde', async () => {
		const { el, host, fixture } = await setup();
		const chipText = () => el.querySelector('edu-status-chip')?.textContent?.trim();
		expect(chipText()).toBe('En curso');
		expect(el.querySelector('.edu-now-card--live')).not.toBeNull();

		host.state.set('next');
		await fixture.whenStable();
		expect(chipText()).toBe('Próxima');
		expect(el.querySelector('.edu-now-card--live')).toBeNull();

		host.state.set('done');
		await fixture.whenStable();
		expect(chipText()).toBe('Terminada');
	});
});
