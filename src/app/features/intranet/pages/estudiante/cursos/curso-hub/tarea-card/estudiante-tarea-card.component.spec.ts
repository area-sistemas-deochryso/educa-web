import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import type { CalificacionConMiNotaDto, CursoContenidoTareaDto } from '@features/intranet/pages/estudiante/models';
import { EstudianteTareaCardComponent } from './estudiante-tarea-card.component';

const PAST = '2020-01-01T23:59:00';
const FUTURE = '2999-01-01T23:59:00';

function tarea(patch: Partial<CursoContenidoTareaDto> = {}): CursoContenidoTareaDto {
	return {
		id: 1,
		titulo: 'Ejercicios',
		descripcion: null,
		fechaLimite: FUTURE,
		esGrupal: false,
		fechaReg: '2026-01-01T00:00:00',
		archivos: [],
		...patch,
	};
}

function render(inputs: Record<string, unknown>): HTMLElement {
	TestBed.configureTestingModule({ providers: [provideRouter([])] });
	const fixture = TestBed.createComponent(EstudianteTareaCardComponent);
	for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('EstudianteTareaCardComponent', () => {
	describe('«Escribirle a mi profesor»', () => {
		it('shows the link (to mensajeria) when the task is overdue and not graded', () => {
			const link = render({ tarea: tarea({ fechaLimite: PAST }), entregas: [] }).querySelector<HTMLAnchorElement>('.tarea-card__escribir');

			expect(link?.textContent?.trim()).toBe('Escribirle a mi profesor');
			expect(link?.getAttribute('href')).toBe('/intranet/estudiante/mensajeria');
		});

		it('is hidden while the task is still on time', () => {
			expect(render({ tarea: tarea(), entregas: [] }).querySelector('.tarea-card__escribir')).toBeNull();
		});

		it('is hidden when the overdue task is already graded', () => {
			const evaluacion = { nota: 15, vencida: true, observacion: null, peso: 0.2 } as unknown as CalificacionConMiNotaDto;

			expect(render({ tarea: tarea({ fechaLimite: PAST }), entregas: [], evaluacion }).querySelector('.tarea-card__escribir')).toBeNull();
		});
	});

	describe('group rule', () => {
		it('says one member is enough to submit a group task', () => {
			expect(render({ tarea: tarea({ esGrupal: true }), entregas: [] }).querySelector('.tarea-card__grupo')?.textContent).toContain(
				'basta con que entregue una persona',
			);
		});

		it('does not show the group rule for an individual task', () => {
			expect(render({ tarea: tarea(), entregas: [] }).querySelector('.tarea-card__grupo')).toBeNull();
		});
	});
});
