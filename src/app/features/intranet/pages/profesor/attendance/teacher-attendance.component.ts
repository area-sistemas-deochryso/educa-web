import {
	Component,
	ChangeDetectionStrategy,
	computed,
	effect,
	inject,
	signal,
	OnInit,
	OnDestroy,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

import { PageHeaderComponent } from '@intranet-shared/components';
import { ProfesorFacade } from '../services/profesor.facade';
import { AttendanceCourseFacade } from '../cursos/services/attendance-course.facade';
import { AttendanceRegistrationPanelComponent } from '../cursos/components/attendance-registration-panel/attendance-registration-panel.component';
import { AttendanceSummaryPanelComponent } from '../cursos/components/attendance-summary-panel/attendance-summary-panel.component';
import { EstadoAsistenciaCurso, HorarioProfesorDto } from '../models';
import { EduSpinner, EduTab, EduTabPanel, EduTabs } from '@edu-ui';

/** Two-letter badge from the course name (first letters of the first two words). */
function initialsOf(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean);
	const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2);
	return letters.toUpperCase();
}

@Component({
	selector: 'app-teacher-attendance',
	standalone: true,
	imports: [FormsModule, NgTemplateOutlet, EduSpinner, AttendanceRegistrationPanelComponent, AttendanceSummaryPanelComponent, PageHeaderComponent, EduTab, EduTabPanel, EduTabs],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styleUrl: './teacher-attendance.component.scss',
	template: `
			<div class="asistencia-container">
				<app-page-header
					icon="pi pi-check-square"
					title="Asistencia por curso"
					subtitle="Registra la asistencia diaria de tus cursos y revisa el resumen histórico."
				/>

				@if (pageLoading()) {
					<div class="flex justify-content-center p-5">
						<edu-spinner strokeWidth="4" />
					</div>
				} @else if (cursoOptions().length === 0) {
					<div class="empty-page-state">
						<i class="pi pi-check-square"></i>
						<p>No tienes cursos asignados</p>
					</div>
				} @else {
					<ng-template #courseBtn let-c let-sub="sub">
						<button type="button" class="course" [class.course--active]="c.value === selectedHorarioId()" [attr.aria-pressed]="c.value === selectedHorarioId()" (click)="onCursoChange(c.value)">
							<span class="course__badge" aria-hidden="true">{{ c.initials }}</span>
							<span class="course__text"><span>{{ c.nombre }}</span><small>{{ sub }}</small></span>
						</button>
					</ng-template>
					<section class="shell">
						<aside class="shell__aside" aria-label="Cursos" data-info-anchor="curso-picker-grid">
							<label class="eyebrow" for="buscar-curso">Curso</label>
							<div class="search">
								<i class="pi pi-search" aria-hidden="true"></i>
								<input
									id="buscar-curso"
									type="text"
									placeholder="Buscar curso..."
									autocomplete="off"
									[ngModel]="search()"
									(ngModelChange)="search.set($event)"
								/>
							</div>
							@if (todayCourses().length > 0) {
								<p class="eyebrow eyebrow--brand" id="lbl-hoy">Con clase hoy</p>
								<ul class="course-list" aria-labelledby="lbl-hoy">
									@for (c of todayCourses(); track c.value) {
										<li><ng-container *ngTemplateOutlet="courseBtn; context: { $implicit: c, sub: c.hora }" /></li>
									}
								</ul>
							}
							@if (otherCourses().length > 0) {
								<p class="eyebrow" id="lbl-otros">{{ todayCourses().length > 0 ? 'Otros cursos' : 'Mis cursos' }}</p>
								<ul class="course-list" aria-labelledby="lbl-otros">
									@for (c of otherCourses(); track c.value) {
										<li><ng-container *ngTemplateOutlet="courseBtn; context: { $implicit: c, sub: c.salon }" /></li>
									}
								</ul>
							}
							@if (todayCourses().length === 0 && otherCourses().length === 0) {
								<p class="muted">Sin cursos</p>
							}
						</aside>

						<div class="shell__main">
							@if (selectedCurso(); as curso) {
								<header class="course-head">
									<span class="course-head__badge" aria-hidden="true">{{ curso.initials }}</span>
									<div>
										<h2>{{ curso.nombre }}</h2>
										<p>{{ curso.meta }}</p>
									</div>
								</header>
								<edu-tabs value="0">
									<edu-tab value="0" data-info-anchor="profesor-asistencia-tab">Registrar</edu-tab>
									<edu-tab value="1" data-info-anchor="profesor-asistencia-tab">Resumen</edu-tab>
									<edu-tabpanel value="0">
										<app-attendance-registration-panel
											[estudiantes]="asistenciaVm().registroEstudiantes"
											[loading]="asistenciaVm().registroLoading"
											[saving]="asistenciaVm().registroSaving"
											[stats]="asistenciaVm().registroStats"
											[tieneRegistros]="asistenciaVm().registroTieneRegistros"
											[guardadoA]="asistenciaVm().registroSavedAt"
											[diaSemanaEsperado]="selectedHorarioDiaSemana()"
											[diaSemanaEsperadoDescripcion]="selectedHorarioDiaDescripcion()"
											[initialFecha]="initialFecha()"
											[recuperacion]="recuperacion()"
											(fechaChange)="onFechaChange($event)"
											(estadoChange)="onEstadoChange($event)"
											(justificacionChange)="onJustificacionChange($event)"
											(save)="onSaveAsistencia()"
											(recuperacionConfirm)="onRecuperacionConfirm($event)"
										/>
									</edu-tabpanel>
									<edu-tabpanel value="1">
										<app-attendance-summary-panel
											[resumen]="asistenciaVm().resumen"
											[loading]="asistenciaVm().resumenLoading"
											[error]="asistenciaVm().resumenError"
											(buscar)="onBuscarResumen($event)"
										/>
									</edu-tabpanel>
								</edu-tabs>
							} @else {
								<div class="empty-page-state">
									<i class="pi pi-arrow-left"></i>
									<p>Selecciona un curso para gestionar la asistencia</p>
								</div>
							}
						</div>
					</section>
				}
			</div>
	`,
})
export class TeacherAttendanceComponent implements OnInit, OnDestroy {
	// #region Dependencias
	private readonly facade = inject(ProfesorFacade);
	private readonly asistenciaFacade = inject(AttendanceCourseFacade);
	private readonly route = inject(ActivatedRoute);
	// #endregion

	// #region Estado local
	selectedHorarioId = signal<number | null>(null);
	readonly search = signal('');
	// #endregion

	// #region Computed
	readonly pageLoading = computed(() => this.facade.vm().loading);
	readonly asistenciaVm = this.asistenciaFacade.vm;
	/** Recuperación declarada (o traída del servidor) para la lista cargada. */
	readonly recuperacion = computed(() => {
		const data = this.asistenciaVm().registroData;
		return data?.esRecuperacion ? { fecha: data.fecha, motivo: data.motivoRecuperacion ?? null } : null;
	});

	readonly cursoOptions = computed(() => {
		const byKey = new Map<string, HorarioProfesorDto>();

		for (const h of this.facade.vm().horarios) {
			const key = `${h.cursoId}-${h.salonId}`;
			const current = byKey.get(key);
			// Con varias franjas se prefiere la de hoy (dato del servidor) para precargar el día correcto.
			if (!current || (!current.tieneClaseHoy && h.tieneClaseHoy)) byKey.set(key, h);
		}

		return [...byKey.values()]
			.map((h) => ({
				label: `${h.cursoNombre} - ${h.salonDescripcion}`,
				value: h.id,
				cursoId: h.cursoId,
				nombre: h.cursoNombre,
				salon: h.salonDescripcion,
				initials: initialsOf(h.cursoNombre),
				hoy: !!h.tieneClaseHoy,
				hora: `${h.horaInicio?.slice(0, 5) ?? ''} – ${h.horaFin?.slice(0, 5) ?? ''}`,
				meta: [h.gradoSeccionDescripcion ?? h.salonDescripcion, h.anio, `${h.cantidadEstudiantes} estudiantes`]
					.filter((x) => x !== undefined && x !== null && x !== '')
					.join(' · '),
			}))
			.sort((a, b) => a.label.localeCompare(b.label));
	});

	private readonly filteredCourses = computed(() => {
		const q = this.search().trim().toLowerCase();
		return this.cursoOptions().filter((c) => !q || c.label.toLowerCase().includes(q));
	});
	readonly todayCourses = computed(() =>
		this.filteredCourses()
			.filter((c) => c.hoy)
			.sort((a, b) => a.hora.localeCompare(b.hora)),
	);
	readonly otherCourses = computed(() => this.filteredCourses().filter((c) => !c.hoy));
	readonly selectedCurso = computed(
		() => this.cursoOptions().find((c) => c.value === this.selectedHorarioId()) ?? null,
	);

	private readonly selectedHorario = computed(() => {
		const id = this.selectedHorarioId();
		if (!id) return null;
		return this.facade.vm().horarios.find((h) => h.id === id) ?? null;
	});

	readonly selectedHorarioDiaSemana = computed(() => this.selectedHorario()?.diaSemana ?? null);
	readonly selectedHorarioDiaDescripcion = computed(
		() => this.selectedHorario()?.diaSemanaDescripcion ?? null,
	);
	// #endregion

	// #region Lifecycle
	private readonly pendingHorarioId = signal<number | null>(null);
	/** Fecha (yyyy-mm-dd) recibida por queryParam, ej. desde el popover de "Mi Horario". */
	readonly initialFecha = signal<string | null>(null);
	private pendingFecha: string | null = null;

	constructor() {
		const qpHorarioId = Number(this.route.snapshot.queryParamMap.get('horarioId'));
		if (qpHorarioId > 0) this.pendingHorarioId.set(qpHorarioId);
		this.pendingFecha = this.route.snapshot.queryParamMap.get('fecha');

		effect(() => {
			const opts = this.cursoOptions();
			const pending = this.pendingHorarioId();
			if (pending && opts.some((o) => o.value === pending)) {
				this.pendingHorarioId.set(null);
				this.selectedHorarioId.set(pending);
				this.onCursoChange(pending);

				if (this.pendingFecha) {
					this.initialFecha.set(this.pendingFecha);
					this.asistenciaFacade.loadRegistro(this.pendingFecha, pending);
					this.pendingFecha = null;
				}
			} else if (opts.length === 1 && this.selectedHorarioId() === null) {
				// Con un solo curso no hay nada que elegir: se deja listo para registrar.
				this.onCursoChange(opts[0].value);
			}
		});
	}

	ngOnInit(): void {
		if (this.facade.vm().horarios.length === 0) {
			this.facade.loadData();
		}
	}

	ngOnDestroy(): void {
		this.asistenciaFacade.resetAsistencia();
	}
	// #endregion

	// #region Handlers
	onCursoChange(horarioId: number | null): void {
		if (horarioId === null) return;
		this.selectedHorarioId.set(horarioId);
		this.asistenciaFacade.resetAsistencia();
	}

	onFechaChange(fecha: string): void {
		const id = this.selectedHorarioId();
		if (id) this.asistenciaFacade.loadRegistro(fecha, id);
	}

	onEstadoChange(event: { estudianteId: number; estado: EstadoAsistenciaCurso }): void {
		this.asistenciaFacade.setEstudianteEstado(event.estudianteId, event.estado);
	}

	onJustificacionChange(event: { estudianteId: number; justificacion: string | null }): void {
		this.asistenciaFacade.setEstudianteJustificacion(
			event.estudianteId,
			event.justificacion,
		);
	}

	onRecuperacionConfirm(event: { fecha: string; motivo: string }): void {
		this.asistenciaFacade.declararRecuperacion(event.fecha, event.motivo);
	}

	onSaveAsistencia(): void {
		this.asistenciaFacade.registrar(this.selectedHorarioId() ?? undefined);
	}

	onBuscarResumen(event: { fechaInicio: string; fechaFin: string }): void {
		const id = this.selectedHorarioId();
		if (id) this.asistenciaFacade.loadResumen(event.fechaInicio, event.fechaFin, id);
	}
	// #endregion
}
