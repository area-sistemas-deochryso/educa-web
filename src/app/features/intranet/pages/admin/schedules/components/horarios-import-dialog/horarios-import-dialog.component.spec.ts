// * Diálogo de importación (brief 1010): la casilla «Asignar a todos los estudiantes del salón» viaja en el request
// * y el resultado lista los cruces que no se asignaron.
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExcelService } from '@core/services';
import type { HorarioImportRow, ImportarHorariosResult } from '../../helpers/horario-import.config';
import { SchedulesImportDialogComponent } from './horarios-import-dialog.component';

const filaValida = {
	fila: 2,
	diaSemana: 1,
	diaLabel: 'Lunes',
	horaInicio: '08:00',
	horaFin: '09:00',
	salonId: 37,
	salonLabel: '3RO SECUNDARIA A',
	cursoId: 20,
	cursoLabel: 'Física',
	valido: true,
} as HorarioImportRow;

describe('SchedulesImportDialogComponent — asignar estudiantes del salón', () => {
	let fixture: ComponentFixture<SchedulesImportDialogComponent>;
	let component: SchedulesImportDialogComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [{ provide: ExcelService, useValue: {} }] });
		TestBed.overrideComponent(SchedulesImportDialogComponent, { set: { template: '' } });
		fixture = TestBed.createComponent(SchedulesImportDialogComponent);
		component = fixture.componentInstance;
		fixture.componentRef.setInput('visible', true);
		fixture.componentRef.setInput('salones', []);
		fixture.componentRef.setInput('cursos', []);
		component.filas.set([filaValida]);
	});

	it('por defecto importa sin asignar estudiantes', () => {
		const emitted = vi.fn();
		component.importar.subscribe(emitted);

		component.onImportar();

		expect(emitted).toHaveBeenCalledWith({
			horarios: [{ fila: 2, diaSemana: 1, horaInicio: '08:00', horaFin: '09:00', salonId: 37, cursoId: 20 }],
			asignarEstudiantesSalon: false,
		});
	});

	it('con la casilla marcada el request pide asignar estudiantes', () => {
		const emitted = vi.fn();
		component.importar.subscribe(emitted);

		component.asignarEstudiantesSalon.set(true);
		component.onImportar();

		expect(emitted.mock.calls[0][0].asignarEstudiantesSalon).toBe(true);
	});

	it('cambiar de archivo desmarca la casilla', () => {
		component.asignarEstudiantesSalon.set(true);

		component.onNuevoArchivo();

		expect(component.asignarEstudiantesSalon()).toBe(false);
	});

	it('lista los cruces con estudiante, curso, día y hora', () => {
		const result: ImportarHorariosResult = {
			creados: 1,
			rechazados: 0,
			errores: [],
			asignacion: {
				asignados: 3,
				conCruce: [
					{
						estudianteId: 500,
						estudianteNombre: 'Ana Pérez',
						horarioId: 1,
						cursoNombre: 'Física',
						diaSemana: 1,
						horaInicio: '08:00',
						horaFin: '09:00',
					},
				],
			},
		};
		fixture.componentRef.setInput('result', result);

		expect(component.crucesAsignacion()).toEqual(['Ana Pérez: Física (Lunes 08:00-09:00)']);
	});

	it('sin asignación pedida no hay cruces que listar', () => {
		fixture.componentRef.setInput('result', { creados: 1, rechazados: 0, errores: [], asignacion: null });

		expect(component.crucesAsignacion()).toEqual([]);
	});
});
