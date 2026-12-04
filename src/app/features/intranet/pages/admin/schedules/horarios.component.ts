/* eslint-disable max-lines -- Razón: componente de página cohesivo (CRUD + filtros + dialogs + drawer + import). Sobre el límite por el filtro de completitud (sin profesor/sin estudiantes) y la casilla «todos los horarios del salón» (brief 1009). */
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { type DependencyCheck, DependencyGuidanceComponent } from '@shared/components';

import { FormsModule } from '@angular/forms';

import { ScheduleDetailDrawerComponent } from './components/horario-detail-drawer/horario-detail-drawer.component';
import {
	SchedulesCoursePickerComponent,
	type CoursePickerGrado,
} from './components/horarios-curso-picker/horarios-curso-picker.component';
import { SchedulesFormDialogComponent } from './components/horarios-form-dialog/horarios-form-dialog.component';
import { SchedulesImportDialogComponent } from './components/horarios-import-dialog/horarios-import-dialog.component';
import { PageHeaderComponent, PeriodToggleComponent, KpiStatsComponent, type KpiStatItem } from '@intranet-shared/components';
import { type ImportarHorariosRequest } from './helpers/horario-import.config';
import {
	type EmptySlotClickEvent,
	type EstudianteHorarioDto,
	type HorarioCompletitudFiltro,
	type HorarioFormData,
	HorarioResponseDto,
	type HorarioVistaType,
} from './models/horario.interface';
import { SchedulesCrudFacade, SchedulesDataFacade, SchedulesUiFacade } from './services';
import { SchedulesStatsSkeletonComponent } from './components/horarios-stats-skeleton/horarios-stats-skeleton.component';
import { ScheduleGridLayoutComponent } from './components/schedule-grid-layout/schedule-grid-layout.component';
import { ScheduleGlobalViewComponent } from './components/schedule-global-view/schedule-global-view.component';

import { detectarNivel, logger } from '@core/helpers';
import {
	UI_CONFIRM_HEADERS,
	UI_CONFIRM_LABELS,
	UI_HORARIOS_CONFIRM_MESSAGES,
	buildArchivarHorarioMessage,
} from '@app/shared/constants';
import { EduButton, EduCheckbox, EduConfirmDialog, EduConfirmationService, EduDialog, EduInputText, EduSelect, EduTag, EduTooltip } from '@edu-ui';

@Component({
	selector: 'app-schedules',
	standalone: true,
	imports: [FormsModule, EduButton, EduCheckbox, EduConfirmDialog, EduDialog, EduInputText, EduSelect, EduTag, EduTooltip, ScheduleDetailDrawerComponent, SchedulesCoursePickerComponent, SchedulesFormDialogComponent, SchedulesImportDialogComponent, SchedulesStatsSkeletonComponent, ScheduleGridLayoutComponent, ScheduleGlobalViewComponent, PageHeaderComponent, PeriodToggleComponent, KpiStatsComponent, DependencyGuidanceComponent],
	templateUrl: './horarios.component.html',
	styleUrl: './horarios.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	providers: [EduConfirmationService],
})
export class SchedulesComponent implements OnInit {
	private dataFacade = inject(SchedulesDataFacade);
	private crudFacade = inject(SchedulesCrudFacade);
	private uiFacade = inject(SchedulesUiFacade);
	private confirmationService = inject(EduConfirmationService);
	private route = inject(ActivatedRoute);

	readonly vm = this.dataFacade.vm;

	readonly selectedEstudianteIds = signal<number[]>([]);
	readonly studentSearch = signal('');
	/** Brief 1009: además de este horario, asignar a todos los horarios activos del salón. */
	readonly asignarEnTodoElSalon = signal(false);

	/** Salón del horario abierto en el diálogo y cuántos horarios activos tiene. */
	readonly salonDeSeleccion = computed(() => {
		const { horarios, studentSelectionHorarioId: id } = this.vm();
		const salonId = horarios.find((h) => h.id === id)?.salonId;
		if (!salonId) return null;
		return { salonId, horariosActivos: horarios.filter((h) => h.salonId === salonId && h.estado).length };
	});

	/** Disponibles filtrados por nombre o DNI (sin distinguir tildes ni mayúsculas). */
	readonly filteredEstudiantes = computed(() => {
		const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
		const term = norm(this.studentSearch().trim());
		const all = this.vm().estudiantesDisponibles;
		return term ? all.filter((e: EstudianteHorarioDto) => norm(`${e.nombreCompleto} ${e.dni}`).includes(term)) : all;
	});

	readonly allFilteredSelected = computed(() => {
		const shown = this.filteredEstudiantes();
		const selected = this.selectedEstudianteIds();
		return shown.length > 0 && shown.every((e: EstudianteHorarioDto) => selected.includes(e.id));
	});

	// #region Auto-filtro por salonId (brief 436)
	private pendingSalonId: number | null = null;

	constructor() {
		const salonIdParam = this.route.snapshot.queryParamMap.get('salonId');
		this.pendingSalonId = salonIdParam ? Number(salonIdParam) : null;

		effect(() => {
			const pendingId = this.pendingSalonId;
			if (pendingId === null) return;
			if (this.vm().loading) return;
			if (!this.vm().salonEntities.some((e) => e.id === pendingId)) return;

			this.dataFacade.setVistaActual('salon');
			this.dataFacade.selectEntity(pendingId);
			this.pendingSalonId = null;
		});

		// * Al cargar la lista de disponibles, arrancar sin selección: el admin elige a quién asignar.
		effect(() => {
			void this.vm().estudiantesDisponibles;
			this.selectedEstudianteIds.set([]);
			this.studentSearch.set('');
			this.asignarEnTodoElSalon.set(false);
		});
	}
	// #endregion

	readonly dependencyChecks = computed<DependencyCheck[]>(() => [
		{
			label: 'Salones',
			satisfied: this.vm().salonesOptions.length > 0,
			count: this.vm().salonesOptions.length || undefined,
			targetUrl: '/intranet/admin/salones',
			targetLabel: 'Ir a Salones',
		},
		{
			label: 'Cursos',
			satisfied: this.vm().cursosOptions.length > 0,
			count: this.vm().cursosOptions.length || undefined,
			targetUrl: '/intranet/admin/cursos',
			targetLabel: 'Ir a Cursos',
		},
		{
			label: 'Profesores',
			satisfied: this.vm().profesoresOptions.length > 0,
			count: this.vm().profesoresOptions.length || undefined,
			targetUrl: '/intranet/admin/usuarios',
			targetLabel: 'Ir a Usuarios',
		}]);

	/** Grado del salón elegido en el formulario: el selector de cursos muestra solo los vinculados a él. */
	readonly cursoPickerGrado = computed<CoursePickerGrado | null>(() => {
		const { formData, salonesOptions } = this.vm();
		const salon = salonesOptions.find((s) => s.value === formData.salonId);
		return salon ? { id: salon.gradoId, label: salon.grado, nivel: detectarNivel(salon.grado) } : null;
	});

	readonly statsItems = computed<KpiStatItem[]>(() => {
		const stats = this.vm().estadisticas;
		if (!stats) return [];

		return [
			{ icon: 'pi pi-calendar', label: 'Total Horarios', value: stats.totalHorarios },
			{ icon: 'pi pi-check-circle', label: 'Activos', value: stats.horariosActivos },
			{
				icon: 'pi pi-user-minus',
				label: 'Sin profesor',
				value: stats.horariosSinProfesor,
				variant: stats.horariosSinProfesor > 0 ? 'warning' : undefined,
			},
			{
				icon: 'pi pi-users',
				label: 'Sin estudiantes',
				value: stats.horariosSinEstudiantes,
				variant: stats.horariosSinEstudiantes > 0 ? 'warning' : undefined,
			},
			{
				icon: 'pi pi-exclamation-circle',
				label: 'Conflictos',
				value: stats.horariosConConflicto,
				variant: stats.horariosConConflicto > 0 ? 'error' : undefined,
			}];
	});

	readonly estadoOptions = [
		{ label: 'Activos', value: true },
		{ label: 'Inactivos', value: false }];

	readonly completitudOptions: { label: string; value: HorarioCompletitudFiltro }[] = [
		{ label: 'Sin profesor', value: 'sinProfesor' },
		{ label: 'Sin estudiantes', value: 'sinEstudiantes' }];

	// #region Lifecycle
	ngOnInit(): void {
		this.loadData();
	}

	// #endregion
	// #region Métodos de carga
	loadData(): void {
		this.dataFacade.loadAll();
	}

	refresh(): void {
		logger.log('Refrescando horarios...');
		this.loadData();
	}

	onPeriodoChange(esVerano: boolean): void {
		this.dataFacade.setEsVerano(esVerano);
	}

	// #endregion
	// #region Event handlers - CRUD
	onNew(): void {
		this.uiFacade.openNewDialog(this.vm().contextSalonId);
	}

	onEdit(id: number): void {
		this.uiFacade.openEditDialog(id);
	}

	onViewDetail(id: number): void {
		this.dataFacade.loadDetalle(id);
	}

	/**
	 * Archivar / Restaurar (B2, brief 1006). Antes había además un "Eliminar" que en el BE hacía lo mismo
	 * (`HorEstado = false`, INV-D03) pero salteando la máquina de estados: quedó una sola acción reversible.
	 */
	onToggleEstado(id: number, estadoActual: boolean): void {
		const horario = this.vm().horarios.find((h) => h.id === id);
		const descripcion = horario
			? `el horario de ${horario.cursoNombre} (${horario.diaSemanaDescripcion} ${horario.horaInicio}-${horario.horaFin})`
			: 'este horario';
		const archivar = estadoActual;

		this.confirmationService.confirm({
			message: buildArchivarHorarioMessage(archivar, descripcion),
			header: archivar ? UI_CONFIRM_HEADERS.archiveHorario : UI_CONFIRM_HEADERS.restoreHorario,
			icon: archivar ? 'pi pi-inbox' : 'pi pi-replay',
			acceptLabel: archivar ? 'Archivar' : 'Restaurar',
			rejectLabel: UI_CONFIRM_LABELS.cancel,
			accept: () => {
				if (this.vm().loading) return;
				this.crudFacade.toggleEstado(id, estadoActual);
			},
		});
	}

	// #endregion
	// #region Event handlers - Filtros y vista
	onFiltroEstadoChange(estadoActivo: boolean | null): void {
		this.dataFacade.setFiltroEstadoActivo(estadoActivo);
	}

	onFiltroCompletitudChange(completitud: HorarioCompletitudFiltro | null): void {
		this.dataFacade.setFiltroCompletitud(completitud);
	}

	onClearFiltros(): void {
		this.dataFacade.clearFiltros();
	}

	onCambiarVista(vista: HorarioVistaType): void {
		this.dataFacade.setVistaActual(vista);
	}

	onSelectEntity(entityId: number): void {
		this.dataFacade.selectEntity(entityId);
	}

	// #endregion
	// #region Event handlers - Grid
	onEmptySlotClick(event: EmptySlotClickEvent): void {
		this.uiFacade.openNewDialogWithContext(event);
	}

	// #endregion
	// #region Event handlers - Wizard Dialog
	onSaveHorario(): void {
		const formData = this.vm().formData;
		const editingId = this.vm().editingId;
		const currentUser = this.vm().currentUser;

		if (!currentUser) {
			logger.error('Usuario no autenticado');
			return;
		}

		const { diaSemana, salonId, cursoId } = formData;
		if (diaSemana === null || salonId === null || cursoId === null) {
			logger.error('Formulario de horario incompleto');
			return;
		}

		if (editingId === null) {
			this.crudFacade.createForDays(
				{
					horaInicio: formData.horaInicio,
					horaFin: formData.horaFin,
					salonId,
					cursoId,
					usuarioReg: currentUser.dni || currentUser.nombreCompleto,
				},
				[diaSemana, ...formData.diasExtra],
				{ asignarTodosEstudiantes: formData.asignarTodosEstudiantes },
			);
		} else {
			this.crudFacade.update(editingId, {
				id: editingId,
				diaSemana,
				horaInicio: formData.horaInicio,
				horaFin: formData.horaFin,
				salonId,
				cursoId,
				usuarioMod: currentUser.dni || currentUser.nombreCompleto,
			});
		}
	}

	onFormFieldChange(patch: Partial<HorarioFormData>): void {
		this.uiFacade.updateForm(patch);
	}

	onCancelDialog(): void {
		this.uiFacade.closeDialog();
	}

	// #endregion
	// #region Event handlers - Detail Drawer
	onCloseDetailDrawer(): void {
		this.uiFacade.closeDetailDrawer();
	}

	// #endregion
	// #region Event handlers - Asignaciones
	onAsignarProfesor(horarioId: number, profesorId: number, habilitarCurso: boolean): void {
		const currentUser = this.vm().currentUser;
		if (!currentUser) return;

		this.crudFacade.asignarProfesor({
			horarioId,
			profesorId,
			usuarioMod: currentUser.dni || currentUser.nombreCompleto,
			...(habilitarCurso ? { habilitarCurso: true } : {}),
		});
	}

	onOpenStudentSelection(horarioId: number): void {
		this.dataFacade.loadEstudiantesDisponibles(horarioId);
	}

	onCloseStudentSelection(): void {
		this.dataFacade.closeStudentSelection();
		this.selectedEstudianteIds.set([]);
	}

	onToggleAllStudents(checked: boolean): void {
		const shownIds = this.filteredEstudiantes().map((e: EstudianteHorarioDto) => e.id);
		this.selectedEstudianteIds.update((ids) =>
			checked ? [...new Set([...ids, ...shownIds])] : ids.filter((id) => !shownIds.includes(id)),
		);
	}

	onToggleStudent(estudianteId: number, checked: boolean): void {
		if (checked) {
			this.selectedEstudianteIds.update((ids) => [...ids, estudianteId]);
		} else {
			this.selectedEstudianteIds.update((ids) => ids.filter((id) => id !== estudianteId));
		}
	}

	onConfirmStudentSelection(): void {
		const currentUser = this.vm().currentUser;
		const horarioId = this.vm().studentSelectionHorarioId;
		const selected = this.selectedEstudianteIds();
		if (!currentUser || !horarioId || selected.length === 0) return;

		const total = this.vm().estudiantesDisponibles.length;
		const usuarioReg = currentUser.dni || currentUser.nombreCompleto;
		const salon = this.salonDeSeleccion();

		if (this.asignarEnTodoElSalon() && salon) {
			this.crudFacade.asignarEstudiantesATodosLosHorarios(salon.salonId, { estudianteIds: selected, usuarioReg }, horarioId);
		} else if (selected.length === total) {
			this.crudFacade.asignarTodosEstudiantes(horarioId, usuarioReg);
		} else {
			this.crudFacade.asignarEstudiantes({
				horarioId,
				estudianteIds: selected,
				usuarioReg,
			});
		}

		this.onCloseStudentSelection();
	}

	onDesasignarProfesor(horarioId: number): void {
		const currentUser = this.vm().currentUser;
		if (!currentUser) return;

		this.confirmationService.confirm({
			message: UI_HORARIOS_CONFIRM_MESSAGES.unassignProfesor,
			header: UI_CONFIRM_HEADERS.assign,
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: UI_CONFIRM_LABELS.yes,
			rejectLabel: UI_CONFIRM_LABELS.cancel,
			acceptButtonStyleClass: 'p-button-danger',
			accept: () => {
				if (this.vm().loading) return;
				this.crudFacade.desasignarProfesor(
					horarioId,
					currentUser.dni || currentUser.nombreCompleto,
				);
			},
		});
	}

	onDesasignarEstudiante(horarioId: number, estudianteId: number): void {
		this.confirmationService.confirm({
			message: UI_HORARIOS_CONFIRM_MESSAGES.unassignEstudiante,
			header: UI_CONFIRM_HEADERS.assign,
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: UI_CONFIRM_LABELS.yes,
			rejectLabel: UI_CONFIRM_LABELS.cancel,
			acceptButtonStyleClass: 'p-button-danger',
			accept: () => {
				if (this.vm().loading) return;
				this.crudFacade.desasignarEstudiante(horarioId, estudianteId);
			},
		});
	}

	// #endregion
	// #region Event handlers - Import
	onOpenImportDialog(): void {
		this.uiFacade.openImportDialog();
	}

	onImportDialogVisibleChange(visible: boolean): void {
		if (!visible) {
			this.uiFacade.closeImportDialog();
		}
	}

	onImportarHorarios(request: ImportarHorariosRequest): void {
		this.crudFacade.importarHorarios(request);
	}

	// #endregion
	// #region Event handlers - Modal de Cursos
	onOpenCursoDialog(): void {
		this.uiFacade.openCursoDialog();
	}

	onCloseCursoDialog(): void {
		this.uiFacade.closeCursoDialog();
	}

	onSelectCurso(cursoId: number): void {
		this.uiFacade.selectCurso(cursoId);
	}

	// #endregion
	// #region Helpers para template
	trackByHorarioId(_index: number, horario: HorarioResponseDto): number {
		return horario.id;
	}

	// #endregion
	// #region Computed: curso seleccionado
	readonly cursoSeleccionadoLabel = computed(() => {
		const cursoId = this.vm().formData.cursoId;
		if (!cursoId) return 'Seleccionar curso por nivel';
		const curso = this.vm().cursosOptions.find((c) => c.value === cursoId);
		return curso?.label || 'Seleccionar curso';
	});

	readonly cursoSeleccionadoNiveles = computed(() => {
		const cursoId = this.vm().formData.cursoId;
		if (!cursoId) return '';
		const curso = this.vm().cursosOptions.find((c) => c.value === cursoId);
		return curso?.niveles.join(', ') || '';
	});
	// #endregion
}
