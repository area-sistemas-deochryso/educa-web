import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EduButton, EduConfirmDialog, EduConfirmationService, EduSpinner, EduTooltip } from '@edu-ui';
import { CursoHubContextService, EmptyStateComponent } from '@intranet-shared/components';
import { buildSalonesPageTarget } from '@intranet-shared/helpers';
import type {
	CalificacionConNotasDto,
	CalificacionDto,
	CalificarGruposLoteDto,
	CalificarLoteDto,
	CrearCalificacionDto,
	CrearPeriodoDto,
} from '@features/intranet/pages/profesor/models';
import { CalificacionesFacade } from '../services/calificaciones.facade';
import { CursoContenidoUiFacade } from '../services/curso-contenido-ui.facade';
import { CalificacionesPanelComponent } from '../components/calificaciones-panel/calificaciones-panel.component';
import { EvaluacionFormPanelComponent } from '../components/evaluacion-form-panel/evaluacion-form-panel.component';
import { CalificarDialogComponent } from '../components/calificar-dialog/calificar-dialog.component';
import { PeriodosConfigDialogComponent } from '../components/periodos-config-dialog/periodos-config-dialog.component';
import { StudentTaskSubmissionsDialogComponent } from '../components/student-task-submissions-dialog/student-task-submissions-dialog.component';
import { CursoHubCalificacionesLoader } from './curso-hub-calificaciones.loader';
import { CursoHubEntregasService } from './curso-hub-entregas.service';
import { buildImpactoCambioTipoMensaje } from './impacto-cambio-tipo';

/**
 * Pestaña Calificaciones del hub de curso del profesor (`…/calificaciones`).
 *
 * Implementación propia del hub (paridad con la pestaña del modal, que no se
 * toca hasta F6). El contenido lo carga el shell; esta pestaña solo pide las
 * calificaciones del contenido ya cargado y nunca resetea los stores.
 */
@Component({
	selector: 'app-profesor-curso-hub-calificaciones',
	standalone: true,
	imports: [
		RouterLink,
		EduButton,
		EduConfirmDialog,
		EduSpinner,
		EduTooltip,
		EmptyStateComponent,
		CalificacionesPanelComponent,
		EvaluacionFormPanelComponent,
		CalificarDialogComponent,
		PeriodosConfigDialogComponent,
		StudentTaskSubmissionsDialogComponent,
	],
	providers: [EduConfirmationService],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		.hub-calificaciones {
			padding: 1rem;
		}
		.hub-calificaciones__toolbar {
			display: flex;
			justify-content: flex-end;
			margin-bottom: 0.5rem;
		}
	`,
	template: `
		<div class="hub-calificaciones">
			@if (vm().loading) {
				<div class="flex justify-content-center p-5">
					<edu-spinner strokeWidth="4" />
				</div>
			} @else if (vm().contenido) {
				<div class="hub-calificaciones__toolbar">
					<edu-button
						icon="pi pi-refresh"
						[text]="true"
						[rounded]="true"
						size="small"
						data-info-anchor="profesor-curso-hub-refresh-calificaciones"
						(click)="onRefreshCalificaciones()"
						[disabled]="calVm().loading"
						eduTooltip="Refrescar"
						eduTooltipPosition="top"
						[pt]="{ root: { 'aria-label': 'Refrescar calificaciones' } }"
					/>
				</div>
				<app-calificaciones-panel
					[calificacionesPorSemana]="calVm().calificacionesPorSemana"
					[periodos]="calVm().periodos"
					[loading]="calVm().loading"
					[saving]="calVm().saving"
					[totalEvaluaciones]="calVm().totalEvaluaciones"
					[calificacionConfig]="calVm().calificacionConfig"
					[totalEstudiantes]="calVm().salonEstudiantes.length"
					[cupoPeso]="calVm().cupoPeso"
					[focusEvaluacionId]="focusEvaluacionId()"
					(focusConsumed)="onFocusConsumed()"
					(crearEvaluacion)="onCrearEvaluacion()"
					(editarEvaluacion)="onEditarEvaluacion($event)"
					(calificarEstudiantes)="onCalificarEstudiantes($event)"
					(eliminarEvaluacion)="onEliminarEvaluacion($event)"
					(cambiarTipo)="onCambiarTipo($event)"
					(configurarPeriodos)="onConfigurarPeriodos()"
				>
					@if (calVm().calificacionDialogVisible) {
						<app-evaluacion-form-panel
							[saving]="calVm().saving"
							[editing]="calVm().editingCalificacion"
							[prefill]="calVm().calificacionPrefill"
							[semanas]="vm().semanas"
							[contenidoId]="vm().contenido?.id ?? null"
							[cupoRestante]="calVm().cupoPeso?.cupoRestante ?? null"
							(cancelar)="onCalificacionDialogVisibleChange(false)"
							(save)="onSaveEvaluacion($event)"
						/>
					}
				</app-calificaciones-panel>
			} @else if (vm().error) {
				<app-empty-state
					icon="pi pi-exclamation-triangle"
					title="Calificaciones"
					message="No se pudo cargar el contenido de este curso. Intenta de nuevo más tarde."
				/>
			} @else {
				<div class="text-center p-4" data-info-anchor="profesor-curso-hub-calificaciones-sin-contenido">
					<p class="m-0 mb-2">Este curso todavía no tiene contenido, por lo que no hay evaluaciones.</p>
					<a routerLink="../contenido" queryParamsHandling="merge" [replaceUrl]="true">Ir a Contenido</a>
				</div>
			}
		</div>

		<!-- #region Diálogos (siempre en el DOM, nunca dentro de @if) -->
		<app-calificar-dialog
			[visible]="calVm().calificarDialogVisible"
			[saving]="calVm().saving"
			[calificacion]="calVm().selectedCalificacion"
			[estudiantes]="estudiantesList()"
			[grupos]="calVm().gruposForCalificar"
			[calificacionConfig]="calVm().calificacionConfig"
			[gruposCargados]="calVm().gruposForCalificarCargados"
			[puedeVerEntregas]="true"
			(visibleChange)="onCalificarDialogVisibleChange($event)"
			(save)="onSaveCalificaciones($event)"
			(saveGrupos)="onSaveCalificacionesGrupos($event)"
			(verEntregas)="onVerEntregas()"
			(irACrearGrupos)="onIrACrearGrupos()"
		/>

		<app-student-task-submissions-dialog
			[visible]="vm().taskSubmissionsDialogVisible"
			[data]="vm().taskSubmissionsData"
			[tarea]="vm().taskSubmissionsTarea"
			[evaluacion]="evaluacionDeEntregas()"
			[loading]="vm().taskSubmissionsLoading"
			(visibleChange)="onEntregasVisibleChange($event)"
			(calificarEvaluacion)="onCalificarDesdeEntregas($event)"
		/>

		<app-periodos-config-dialog
			[visible]="calVm().periodosDialogVisible"
			[saving]="calVm().saving"
			[periodos]="calVm().periodos"
			[contenidoId]="vm().contenido?.id ?? null"
			[totalSemanas]="vm().contenido?.numeroSemanas ?? 16"
			(visibleChange)="onPeriodosDialogVisibleChange($event)"
			(crearPeriodo)="onCrearPeriodo($event)"
			(eliminarPeriodo)="onEliminarPeriodo($event)"
		/>

		<edu-confirm-dialog />
		<!-- #endregion -->
	`,
})
export class ProfesorCursoHubCalificacionesComponent {
	// #region Dependencias
	private readonly uiFacade = inject(CursoContenidoUiFacade);
	private readonly calFacade = inject(CalificacionesFacade);
	private readonly calLoader = inject(CursoHubCalificacionesLoader);
	private readonly confirmationService = inject(EduConfirmationService);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly hubContext = inject(CursoHubContextService);
	private readonly entregas = inject(CursoHubEntregasService);
// #endregion

	// #region Estado
	protected readonly vm = this.uiFacade.vm;
	protected readonly calVm = this.calFacade.vm;

	/** `?evaluacionId=` (link del Inicio): evaluación a ubicar; `null` si falta o no es un id válido. */
	private readonly evaluacionIdQuery = toSignal(
		this.route.queryParamMap.pipe(
			map((params) => {
				const id = Number(params.get('evaluacionId'));
				return Number.isInteger(id) && id > 0 ? id : null;
			}),
		),
		{ initialValue: null },
	);
	protected readonly focusEvaluacionId = this.evaluacionIdQuery;

	/** `?abrir=calificar` (desde las entregas): además de ubicar la evaluación, abre su diálogo de calificar. */
	private readonly abrirCalificarQuery = toSignal(
		this.route.queryParamMap.pipe(map((params) => params.get('abrir') === 'calificar')),
		{ initialValue: false },
	);

	/** Evaluación enlazada a la tarea cuyas entregas se ven (`CalificacionDto.tareaId`, INV-C16). */
	protected readonly evaluacionDeEntregas = this.entregas.evaluacionDeEntregas;

	private readonly contenidoId = computed(() => this.vm().contenido?.id ?? null);

	/** Estudiantes del diálogo de calificar: los del salón o, si faltan, los de las notas existentes. */
	protected readonly estudiantesList = computed(() => {
		const salonEstudiantes = this.calVm().salonEstudiantes;
		if (salonEstudiantes.length > 0) {
			return salonEstudiantes.map((e) => ({ id: e.estudianteId, nombre: e.nombreCompleto }));
		}
		const cal = this.calVm().selectedCalificacion;
		if (!cal) return [];
		return cal.notas.map((n) => ({ id: n.estudianteId, nombre: n.estudianteNombre }));
	});
	// #endregion

	constructor() {
		// El shell cargó el contenido; acá solo se piden sus calificaciones (una vez por contenido).
		effect(() => {
			const id = this.contenidoId();
			if (id === null) return;
			untracked(() => this.calLoader.ensure(id));
		});
	}

	// #region Foco
	/** El panel ya ubicó (o no encontró) la evaluación: se quita el parámetro para que refrescar no re-enfoque. */
	protected onFocusConsumed(): void {
		const id = this.focusEvaluacionId();
		if (this.abrirCalificarQuery() && id !== null) {
			const cal = this.entregas.evaluacionPorId(id);
			if (cal) this.calFacade.openCalificarDialog(cal);
		}
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams: { evaluacionId: null, abrir: null },
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}
	// #endregion

	// #region Refresco
	protected onRefreshCalificaciones(): void {
		const id = this.contenidoId();
		if (id !== null) this.calLoader.refresh(id);
	}
	// #endregion

	// #region Evaluaciones
	protected onCrearEvaluacion(): void {
		this.calFacade.openCalificacionDialog();
	}

	protected onEditarEvaluacion(cal: CalificacionDto): void {
		this.calFacade.openCalificacionDialog(cal);
	}

	protected onCalificarEstudiantes(cal: CalificacionConNotasDto): void {
		this.calFacade.openCalificarDialog(cal);
	}

	protected onEliminarEvaluacion(cal: CalificacionConNotasDto): void {
		this.confirmationService.confirm({
			message: `¿Eliminar la evaluación "${cal.titulo}"? Se eliminarán todas las notas asociadas.`,
			header: 'Confirmar Eliminación',
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: 'Eliminar',
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-danger',
			accept: () => this.calFacade.eliminarCalificacion(cal.id),
		});
	}

	protected onCambiarTipo(cal: CalificacionConNotasDto): void {
		const esGrupalDestino = !cal.esGrupal;
		// El impacto lo calcula el BE (INV-C17); sin esa respuesta no se confirma nada a ciegas.
		this.calFacade.cargarImpactoCambioTipo(cal.id, esGrupalDestino, (impacto) => {
			this.confirmationService.confirm({
				message: buildImpactoCambioTipoMensaje(cal.titulo, impacto),
				header: 'Cambiar tipo de evaluación',
				icon: 'pi pi-info-circle',
				acceptLabel: 'Cambiar',
				rejectLabel: 'Cancelar',
				accept: () => this.calFacade.cambiarTipo(cal.id, { esGrupal: esGrupalDestino }),
			});
		});
	}

	protected onCalificacionDialogVisibleChange(visible: boolean): void {
		if (!visible) this.calFacade.closeCalificacionDialog();
	}

	protected onSaveEvaluacion(dto: CrearCalificacionDto): void {
		this.calFacade.guardarEvaluacion(dto);
	}
	// #endregion

	// #region Calificar
	protected onCalificarDialogVisibleChange(visible: boolean): void {
		if (!visible) this.calFacade.closeCalificarDialog();
	}

	protected onSaveCalificaciones(dto: CalificarLoteDto): void {
		const cal = this.calVm().selectedCalificacion;
		const contenidoId = this.contenidoId();
		if (cal && contenidoId !== null) this.calFacade.calificarLote(cal.id, dto, contenidoId);
	}

	protected onSaveCalificacionesGrupos(dto: CalificarGruposLoteDto): void {
		const cal = this.calVm().selectedCalificacion;
		const contenidoId = this.contenidoId();
		if (cal && contenidoId !== null) this.calFacade.calificarGruposLote(cal.id, dto, contenidoId);
	}

	/** Abre las entregas de la tarea enlazada encima de calificar: el diálogo de notas sigue abierto con sus ediciones. */
	protected onVerEntregas(): void {
		this.entregas.verEntregasDeLaSeleccionada();
	}

	/** Evaluación grupal sin grupos: Mis Salones abre el salón de la franja en Grupos. */
	protected onIrACrearGrupos(): void {
		const horarioId = this.hubContext.slot()?.id;
		if (horarioId == null) return;
		const target = buildSalonesPageTarget('profesor', horarioId);
		this.calFacade.closeCalificarDialog();
		void this.router.navigate(target.commands, { queryParams: target.queryParams });
	}

	protected onEntregasVisibleChange(visible: boolean): void {
		if (!visible) this.uiFacade.closeTaskSubmissionsDialog();
	}

	/** Desde las entregas: cierra el diálogo y deja abierto (o abre) el de calificar de esa evaluación. */
	protected onCalificarDesdeEntregas(evaluacionId: number): void {
		this.entregas.calificarDesdeEntregas(evaluacionId);
	}
	// #endregion

	// #region Periodos
	protected onConfigurarPeriodos(): void {
		this.calFacade.openPeriodosDialog();
	}

	protected onPeriodosDialogVisibleChange(visible: boolean): void {
		if (!visible) this.calFacade.closePeriodosDialog();
	}

	protected onCrearPeriodo(dto: CrearPeriodoDto): void {
		this.calFacade.crearPeriodo(dto);
	}

	protected onEliminarPeriodo(periodoId: number): void {
		this.calFacade.eliminarPeriodo(periodoId);
	}
	// #endregion
}
