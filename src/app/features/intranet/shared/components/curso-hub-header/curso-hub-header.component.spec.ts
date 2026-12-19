// #region Imports
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { HorarioProfesorDto } from '@features/intranet/pages/profesor/models';

import { CursoHubHeaderComponent } from './curso-hub-header.component';
// #endregion

// #region Fixtures
const slot = (id: number, dia: string, diaSemana = id) =>
	({ id, diaSemana, diaSemanaDescripcion: dia, horaInicio: '08:00', horaFin: '09:30' }) as HorarioProfesorDto;

@Component({
	standalone: true,
	imports: [CursoHubHeaderComponent],
	template: `
		<app-curso-hub-header cursoNombre="Matemática" salonDescripcion="3A" [slots]="slots" [selectedSlotId]="1">
			<button type="button" class="projected-chip">Archivos</button>
		</app-curso-hub-header>
	`,
})
class HostComponent {
	slots: HorarioProfesorDto[] = [slot(1, 'Lunes')];
}
// #endregion

describe('CursoHubHeaderComponent', () => {
	function create(slots: HorarioProfesorDto[]) {
		const fixture = TestBed.createComponent(HostComponent);
		fixture.componentInstance.slots = slots;
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	it('shows the course as the title and the salón as its subtitle on the same header', () => {
		const el = create([slot(1, 'Lunes')]);

		expect(el.querySelector('h2')?.textContent?.trim()).toBe('Matemática');
		expect(el.querySelector('.hub-header__subtitle')?.textContent?.trim()).toBe('Salón 3A');
	});

	it('projects the chips next to the title', () => {
		const el = create([slot(1, 'Lunes')]);

		expect(el.querySelector('.hub-header__chips .projected-chip')).not.toBeNull();
	});

	it('hides the slot selector when the pair has a single slot', () => {
		const el = create([slot(1, 'Lunes')]);

		expect(el.querySelector('[data-info-anchor="curso-hub-franja-selector"]')).toBeNull();
	});

	it('shows the slot selector when the pair has more than one slot', () => {
		const el = create([slot(1, 'Lunes'), slot(2, 'Miércoles')]);

		expect(el.querySelector('[data-info-anchor="curso-hub-franja-selector"]')).not.toBeNull();
	});

	describe('rich variant', () => {
		function createRich(inputs: Record<string, unknown>) {
			const fixture = TestBed.createComponent(CursoHubHeaderComponent);
			const ref = fixture.componentRef;
			ref.setInput('cursoNombre', 'Matemática Aplicada');
			ref.setInput('salonDescripcion', '3A');
			ref.setInput('slots', [slot(1, 'Lunes', 1), slot(2, 'Viernes', 5), slot(3, 'Miércoles', 3)]);
			ref.setInput('rich', true);
			for (const [k, v] of Object.entries(inputs)) ref.setInput(k, v);
			fixture.detectChanges();
			return fixture.nativeElement as HTMLElement;
		}

		it('shows initials, professor and class days', () => {
			const el = createRich({ profesorNombre: 'Carmen Rojas' });

			expect(el.querySelector('.hub-header__tile')?.textContent?.trim()).toBe('MA');
			expect(el.querySelector('.hub-header__meta')?.textContent?.trim()).toBe('Prof. Carmen Rojas · Lunes, miércoles y viernes');
		});

		it('shows the class progress and the week only when the server sends them', () => {
			const withData = createRich({ progresoClase: 40, semanaActual: 12, numeroSemanas: 41 });
			expect(withData.querySelector('.hub-header__live')?.textContent).toContain('40 %');
			expect(withData.querySelector('.hub-header__week')?.textContent?.trim()).toBe('Semana 12 de 41');

			const without = createRich({});
			expect(without.querySelector('.hub-header__live')).toBeNull();
			expect(without.querySelector('.hub-header__week')).toBeNull();
		});

		it('keeps the compact header (no tile) when rich is not set', () => {
			const el = create([slot(1, 'Lunes')]);

			expect(el.querySelector('.hub-header__tile')).toBeNull();
			expect(el.querySelector('.hub-header__meta')).toBeNull();
		});
	});
});
