// * F16b: Nueva/Editar evaluación inline. Peso en porcentaje entero (la API recibe la fracción 0–1); cupo del servidor sin recalcular.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorHandlerService } from '@core/services';
import type { CalificacionDto, CrearCalificacionDto, CursoContenidoSemanaDto, EvaluacionPrefill } from '@features/intranet/pages/profesor/models';
import { EvaluacionFormPanelComponent } from './evaluacion-form-panel.component';
// #endregion

const FECHA = '2026-03-10T00:00:00';

const SEMANAS = [
	{ id: 3, numeroSemana: 1, titulo: 'Inicio', fechaInicio: '2026-03-09T00:00:00', fechaFin: '2026-03-15T00:00:00' },
	{ id: 4, numeroSemana: 2, titulo: null, fechaInicio: '2026-03-16T00:00:00', fechaFin: '2026-03-22T00:00:00' },
] as unknown as CursoContenidoSemanaDto[];

function evaluacion(peso: number): CalificacionDto {
	return {
		id: 1,
		cursoContenidoId: 5,
		tareaId: null,
		semanaId: 3,
		numeroSemana: 1,
		titulo: 'Examen',
		peso,
		fechaEvaluacion: FECHA,
		tipo: 'Examen',
		esGrupal: false,
		estado: true,
	};
}

describe('EvaluacionFormPanelComponent', () => {
	let showWarning: ReturnType<typeof vi.fn>;

	function create(
		opts: { editing?: CalificacionDto | null; prefill?: EvaluacionPrefill | null; cupoRestante?: number | null } = {},
	) {
		const fixture = TestBed.createComponent(EvaluacionFormPanelComponent);
		fixture.componentRef.setInput('contenidoId', 5);
		fixture.componentRef.setInput('semanas', SEMANAS);
		fixture.componentRef.setInput('editing', opts.editing ?? null);
		fixture.componentRef.setInput('prefill', opts.prefill ?? null);
		fixture.componentRef.setInput('cupoRestante', opts.cupoRestante ?? null);
		fixture.detectChanges();
		const emitted: CrearCalificacionDto[] = [];
		const cancelled: number[] = [];
		fixture.componentInstance.save.subscribe((dto) => emitted.push(dto));
		fixture.componentInstance.cancelar.subscribe(() => cancelled.push(1));
		return { fixture, component: fixture.componentInstance, emitted, cancelled };
	}

	beforeEach(() => {
		showWarning = vi.fn();
		TestBed.configureTestingModule({
			imports: [EvaluacionFormPanelComponent],
			providers: [{ provide: ErrorHandlerService, useValue: { showWarning } }],
		});
	});

	describe('peso', () => {
		it('starts a new evaluation at 20 %, not at 0.2', () => {
			expect(create().component.formData().peso).toBe(20);
		});

		it('loads an existing weight in percent and sends the contract fraction back', () => {
			const { component, emitted } = create({ editing: evaluacion(0.35) });

			expect(component.formData().peso).toBe(35);
			component.onSave();

			expect(emitted[0].peso).toBe(0.35);
		});

		it('warns when the typed weight is clamped on blur', () => {
			const { component } = create();

			component.onPesoInput({ value: 150 } as never);
			component.onPesoBlur();

			expect(showWarning).toHaveBeenCalledWith('Peso ajustado', expect.stringContaining('máximo'));
		});
	});

	describe('cupo disponible', () => {
		it('shows the server quota as available percent for a new evaluation', () => {
			const { fixture } = create({ cupoRestante: 0.1 });

			expect(fixture.nativeElement.textContent).toContain('Disponible: 10%');
		});

		it('gives the edited evaluation its own weight back', () => {
			const { component } = create({ editing: evaluacion(0.2), cupoRestante: 0.1 });

			expect(component.disponible()).toBe(30);
		});

		it('flags a weight above the available quota but leaves the decision to the server', () => {
			const { component, fixture } = create({ cupoRestante: 0.1 });
			component.updateField('peso', 25);
			fixture.detectChanges();

			expect(component.excedeCupo()).toBe(true);
			expect(fixture.nativeElement.textContent).toContain('el peso supera lo disponible');
		});

		it('falls back to the plain range hint when the quota has not arrived', () => {
			const { component, fixture } = create({ cupoRestante: null });

			expect(component.disponible()).toBeNull();
			expect(fixture.nativeElement.textContent).toContain('Entre 1% y 100%');
		});
	});

	describe('validación y guardado', () => {
		it('does not emit while title, week or date are missing', () => {
			const { component, emitted } = create();

			component.onSave();

			expect(emitted).toHaveLength(0);
			expect(component.isFormValid()).toBe(false);
		});

		it('emits once even if saved twice before the parent reports saving', () => {
			const { component, emitted } = create({ editing: evaluacion(0.2) });

			component.onSave();
			component.onSave();

			expect(emitted).toHaveLength(1);
		});

		it('clears the date when the new week excludes it', () => {
			const { component } = create({ editing: evaluacion(0.2) });

			component.onSemanaChange(4);

			expect(component.formData().fechaEvaluacion).toBeNull();
		});
	});

	describe('prefill desde una tarea', () => {
		const prefill: EvaluacionPrefill = {
			titulo: 'Práctica 2',
			semanaId: 3,
			fechaEvaluacion: FECHA,
			tareaId: 9,
			esGrupal: true,
		};

		it('leaves the weight empty and keeps the task link', () => {
			const { component, fixture } = create({ prefill });

			expect(component.formData().peso).toBeNull();
			expect(component.formData().tareaId).toBe(9);
			expect(fixture.nativeElement.textContent).toContain('Queda enlazada a la tarea');
		});

		it('drops a task date that falls outside its week', () => {
			const { component } = create({ prefill: { ...prefill, fechaEvaluacion: '2026-04-01T00:00:00' } });

			expect(component.formData().fechaEvaluacion).toBeNull();
		});
	});

	describe('acciones', () => {
		it('cancels from the Cancelar button, but Escape inside a picker does not discard the form', () => {
			const { fixture, cancelled } = create();

			fixture.nativeElement.querySelector('form').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
			expect(cancelled).toHaveLength(0);

			fixture.nativeElement.querySelector('[data-info-anchor="profesor-evaluacion-cancelar"]').click();
			expect(cancelled).toHaveLength(1);
		});

		it('labels the primary action by mode', () => {
			expect(create().fixture.nativeElement.textContent).toContain('Crear evaluación');
			expect(create({ editing: evaluacion(0.2) }).fixture.nativeElement.textContent).toContain('Guardar cambios');
		});
	});
});
