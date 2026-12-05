import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TeacherGradesComponent } from './profesor-calificaciones.component';
import { ProfesorFacade } from '../services/profesor.facade';
import { CalificacionesFacade } from '../cursos/services/calificaciones.facade';
import { EduConfirmationService } from '@edu-ui';
import { throwError, Subject } from 'rxjs';
import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

describe('TeacherGradesComponent', () => {
	let component: TeacherGradesComponent;
	let profesorFacade: typeof mockProfesorFacade;
	let calFacade: typeof mockCalificacionesFacade;
	let confirmationService: typeof mockConfirmationService;

	const mockProfesorFacade = {
		vm: vi.fn(),
		loadData: vi.fn(),
		getContenido: vi.fn(),
	};

	const mockCalificacionesFacade = {
		vm: vi.fn(),
		resetCalificaciones: vi.fn(),
		setContenidoWithSalon: vi.fn(),
		loadCalificaciones: vi.fn(),
		crearCalificacion: vi.fn(),
		calificarLote: vi.fn(),
		calificarGruposLote: vi.fn(),
		eliminarCalificacion: vi.fn(),
		cargarImpactoCambioTipo: vi.fn(),
		cambiarTipo: vi.fn(),
		closeCalificacionDialog: vi.fn(),
		closeCalificarDialog: vi.fn(),
		closePeriodosDialog: vi.fn(),
	};

	const mockConfirmationService = {
		confirm: vi.fn(),
	};

	beforeEach(() => {
		vi.clearAllMocks();

		vi.mocked(mockProfesorFacade.vm).mockReturnValue({ horarios: [] });
		vi.mocked(mockCalificacionesFacade.vm).mockReturnValue({
			salonEstudiantes: [],
			selectedCalificacion: null,
		});

		// Configurar TestBed solo para proveer el contexto de inyección,
		// sin crear el componente (evita problemas con templateUrl)
		TestBed.configureTestingModule({
			providers: [
				{ provide: ProfesorFacade, useValue: mockProfesorFacade },
				{ provide: CalificacionesFacade, useValue: mockCalificacionesFacade },
				{ provide: EduConfirmationService, useValue: mockConfirmationService },
				{ provide: DestroyRef, useValue: { onDestroy: vi.fn() } },
			],
		});

		// Crear el componente dentro del contexto de inyección de Angular
		// para que inject() funcione, sin procesar el template HTML
		component = TestBed.runInInjectionContext(() => {
			return new TeacherGradesComponent();
		});

		profesorFacade = mockProfesorFacade;
		calFacade = mockCalificacionesFacade;
		confirmationService = mockConfirmationService;
	});

	it('debe crear el componente', () => {
		expect(component).toBeTruthy();
	});

	it('debe inicializar con estado vacío', () => {
		expect(component.selectedHorarioId()).toBeNull();
		expect(component['_contenido']()).toBeNull();
		expect(component['_contenidoLoading']()).toBe(false);
	});

	it('debe cargar datos al iniciar si no hay horarios', () => {
		component.ngOnInit();
		expect(profesorFacade.loadData).toHaveBeenCalled();
	});

	it('no debe cargar datos si ya hay horarios', () => {
		vi.mocked(profesorFacade.vm).mockReturnValue({
			horarios: [
				{
					id: 1,
					cursoId: 1,
					cursoNombre: 'Matemáticas',
					salonId: 1,
					salonDescripcion: 'Salón A',
				},
			],
		});
		component.ngOnInit();
		expect(profesorFacade.loadData).not.toHaveBeenCalled();
	});

	it('debe resetear calificaciones al destruir', () => {
		component.ngOnDestroy();
		expect(calFacade.resetCalificaciones).toHaveBeenCalled();
	});

	it('debe calcular cursoOptions deduplicando por cursoId+salonId', () => {
		vi.mocked(profesorFacade.vm).mockReturnValue({
			horarios: [
				{
					id: 1,
					cursoId: 1,
					cursoNombre: 'Matemáticas',
					salonId: 1,
					salonDescripcion: 'A',
				},
				{
					id: 2,
					cursoId: 1,
					cursoNombre: 'Matemáticas',
					salonId: 1,
					salonDescripcion: 'A',
				},
				{ id: 3, cursoId: 2, cursoNombre: 'Ciencias', salonId: 2, salonDescripcion: 'B' },
			],
		});
		const opciones = component.cursoOptions();
		expect(opciones).toHaveLength(2);
		expect(opciones[0].label).toBe('Ciencias - B');
		expect(opciones[1].label).toBe('Matemáticas - A');
	});

	it('debe calcular estudiantesForCalificar desde calVm', () => {
		vi.mocked(calFacade.vm).mockReturnValue({
			salonEstudiantes: [
				{ estudianteId: 1, nombreCompleto: 'Juan Pérez' },
				{ estudianteId: 2, nombreCompleto: 'Ana García' },
			],
		});
		const estudiantes = component.estudiantesForCalificar();
		expect(estudiantes).toHaveLength(2);
		expect(estudiantes[0]).toEqual({ id: 1, nombre: 'Juan Pérez' });
	});

	it('debe manejar cambio de curso válido', async () => {
		const contenido = { id: 10, titulo: 'Evaluación 1' } as never;
		const horario = { id: 1, salonId: 5 } as never;
		const contenidoSubject = new Subject<never>();
		vi.mocked(profesorFacade.vm).mockReturnValue({ horarios: [horario] });
		vi.mocked(profesorFacade.getContenido).mockReturnValue(contenidoSubject.asObservable());

		component.onCursoChange(1);

		expect(component.selectedHorarioId()).toBe(1);
		expect(calFacade.resetCalificaciones).toHaveBeenCalled();
		expect(profesorFacade.getContenido).toHaveBeenCalledWith(1);

		contenidoSubject.next(contenido);
		contenidoSubject.complete();
		expect(component['_contenidoLoading']()).toBe(false);
		expect(component['_contenido']()).toEqual(contenido);
	});

	it('no debe hacer nada si horarioId es null', () => {
		component.onCursoChange(null);
		expect(component.selectedHorarioId()).toBeNull();
		expect(calFacade.resetCalificaciones).not.toHaveBeenCalled();
	});

	it('debe crear calificación', () => {
		const dto = {
			cursoContenidoId: 1,
			semanaId: 1,
			titulo: 'Examen',
			peso: 0.4,
			tipo: 'Examen',
			fechaEvaluacion: '2026-03-15',
			esGrupal: false,
		} as never;
		component.onCrearCalificacion(dto);
		expect(calFacade.crearCalificacion).toHaveBeenCalledWith(dto);
	});

	it('debe calificar lote cuando hay calificación y contenido', () => {
		const dto = { notas: [{ estudianteId: 1, nota: 15 }] } as never;
		vi.mocked(calFacade.vm).mockReturnValue({ selectedCalificacion: { id: 5 } });
		component['_contenido'].set({ id: 10 } as never);
		component.onCalificarLote(dto);
		expect(calFacade.calificarLote).toHaveBeenCalledWith(5, dto, 10);
	});

	it('no debe calificar lote si no hay calificación seleccionada', () => {
		const dto = { notas: [] } as never;
		vi.mocked(calFacade.vm).mockReturnValue({ selectedCalificacion: null });
		component.onCalificarLote(dto);
		expect(calFacade.calificarLote).not.toHaveBeenCalled();
	});

	it('debe eliminar calificación con confirmación', () => {
		const cal = { id: 3, titulo: 'Examen Parcial' } as never;
		vi.mocked(confirmationService.confirm).mockImplementation(
			(opts: { accept: () => void }) => {
				opts.accept();
			},
		);
		component.onEliminar(cal);
		expect(confirmationService.confirm).toHaveBeenCalledWith(
			expect.objectContaining({
				message: '¿Eliminar la evaluación "Examen Parcial"?',
				header: 'Confirmar Eliminación',
			}),
		);
		expect(calFacade.eliminarCalificacion).toHaveBeenCalledWith(3);
	});

	it('debe cambiar tipo con impacto', () => {
		const cal = { id: 3, esGrupal: false, titulo: 'Examen' } as never;
		const impacto = { esGrupalDestino: true, notasConservadas: 5 } as never;
		vi.mocked(calFacade.cargarImpactoCambioTipo).mockImplementation(
			(id: number, esGrupal: boolean, cb: (impacto: never) => void) => {
				cb(impacto);
			},
		);
		vi.mocked(confirmationService.confirm).mockImplementation(
			(opts: { accept: () => void }) => {
				opts.accept();
			},
		);
		component.onCambiarTipo(cal);
		expect(calFacade.cambiarTipo).toHaveBeenCalledWith(3, { esGrupal: true });
	});

	it('debe abrir y cerrar diálogos', () => {
		component.onEvalDialogVisibleChange(true);
		expect(calFacade.closeCalificacionDialog).not.toHaveBeenCalled();
		component.onEvalDialogVisibleChange(false);
		expect(calFacade.closeCalificacionDialog).toHaveBeenCalled();

		component.onCalificarDialogVisibleChange(true);
		expect(calFacade.closeCalificarDialog).not.toHaveBeenCalled();
		component.onCalificarDialogVisibleChange(false);
		expect(calFacade.closeCalificarDialog).toHaveBeenCalled();

		component.onPeriodosDialogVisibleChange(true);
		expect(calFacade.closePeriodosDialog).not.toHaveBeenCalled();
		component.onPeriodosDialogVisibleChange(false);
		expect(calFacade.closePeriodosDialog).toHaveBeenCalled();

		component.onConfirmDialogHide();
		expect(true).toBe(true);
	});

	it('debe manejar error al cargar contenido', async () => {
		const horario = { id: 1, salonId: 5 } as never;
		vi.mocked(profesorFacade.vm).mockReturnValue({ horarios: [horario] });
		vi.mocked(profesorFacade.getContenido).mockReturnValue(
			throwError(() => new Error('Error de red')),
		);

		component.onCursoChange(1);

		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(calFacade.loadCalificaciones).not.toHaveBeenCalled();
	});

	it('conserva el mismo curso cuando se dicta en salones distintos', () => {
		const base = { cursoId: 1, cursoNombre: 'Matemáticas' };
		mockProfesorFacade.vm.mockReturnValue({
			horarios: [
				{ ...base, id: 1, salonId: 1, salonDescripcion: 'A' },
				{ ...base, id: 2, salonId: 2, salonDescripcion: 'B' },
			],
		});
		expect(component.cursoOptions().map((o) => o.value)).toEqual([1, 2]);
	});
});
