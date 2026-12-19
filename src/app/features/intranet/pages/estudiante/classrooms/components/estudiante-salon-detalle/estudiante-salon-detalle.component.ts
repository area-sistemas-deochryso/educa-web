import { Component, ChangeDetectionStrategy, input, output, computed, signal } from '@angular/core';
import { detectarNivel } from '@core/helpers';
import { CursoChipComponent } from '@intranet-shared/components';
import { PluralizePipe } from '@intranet-shared/pipes';
import {
	EstudianteSalon,
	EstudianteSalonCurso,
	AsistenciaResumenEstado,
	GruposResumenDto,
	MiAsistenciaCursoResumenDto,
	SolicitudJustificacionAsistenciaDto,
	JustificarInasistenciaContext,
} from '@features/intranet/pages/estudiante/models';
import { EstudianteNotasComponent } from '@features/intranet/pages/estudiante/notas/estudiante-notas.component';
import { EduButton, EduTab, EduTabPanel, EduTabs, EduTooltip } from '@edu-ui';
import { EstudianteGruposTabComponent } from '../estudiante-grupos-tab/estudiante-grupos-tab.component';
import { SalonAsistenciaResumenComponent } from '../salon-asistencia-resumen/salon-asistencia-resumen.component';
import { StudentAttendanceTabComponent } from '../student-attendance-tab/student-attendance-tab.component';

type TabValor = '0' | '1' | '2';

/** Detalle de «Mi salón»: cabecera con los cursos y las pestañas Grupos, Notas y Asistencia. «Ubicación» se omite a propósito (plan 127). */
@Component({
	selector: 'app-estudiante-salon-detalle',
	standalone: true,
	imports: [
		EduTabs,
		EduTab,
		EduTabPanel,
		EduButton,
		EduTooltip,
		CursoChipComponent,
		PluralizePipe,
		EstudianteGruposTabComponent,
		StudentAttendanceTabComponent,
		SalonAsistenciaResumenComponent,
		EstudianteNotasComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		.salon-cabecera { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.25rem; padding: 1.25rem 1.5rem; background: var(--eduui-content-background); border: 1px solid var(--eduui-content-border-color); border-radius: 1.25rem; }
		.salon-id { display: flex; align-items: center; gap: 1rem; min-width: 0; }
		.salon-icono { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 3.75rem; height: 3.75rem; border-radius: 1rem; font-size: 1.6rem; background: var(--eduui-status-success-bg); color: var(--eduui-status-success-fg); }
		.salon-cabecera h2 { margin: 0; font-size: 1.6rem; font-weight: 700; letter-spacing: -0.01em; color: var(--eduui-text-color); }
		.salon-meta { margin: 0.35rem 0 0; font-size: 0.95rem; color: var(--eduui-text-muted-color); }
		.salon-cursos { display: flex; flex-wrap: wrap; gap: 0.5rem; }
		.salon-cursos app-curso-chip { font-weight: 700; }
		.tab-icon { margin-right: 0.4rem; font-size: 0.85rem; }
		.tab-acciones { display: flex; justify-content: flex-end; margin-bottom: 0.5rem; }
		@media (max-width: 480px) { .salon-cabecera { padding: 1rem; } .salon-cabecera h2 { font-size: 1.3rem; } }
	`,
	template: `
		@if (salon(); as s) {
			<header class="salon-cabecera">
				<div class="salon-id">
					<span class="salon-icono" aria-hidden="true"><i class="pi pi-building"></i></span>
					<div>
						<h2>{{ s.salonDescripcion }}</h2>
						<p class="salon-meta">{{ s.cantidadEstudiantes | pluralize: 'estudiante' }} · {{ s.cursos.length | pluralize: 'curso' }}</p>
					</div>
				</div>
				<div class="salon-cursos">
					@for (curso of s.cursos; track curso.cursoId) {
						<app-curso-chip
							class="cursor-pointer"
							data-info-anchor="estudiante-salones-card-curso-tag"
							[cursoId]="curso.cursoId"
							[nombre]="curso.cursoNombre"
							eduTooltip="Ver contenido del curso"
							eduTooltipPosition="top"
							(click)="verCurso.emit(curso)"
						/>
					}
					@if (s.cursos.length === 0) {
						<span class="text-color-secondary text-sm">Sin cursos asignados</span>
					}
				</div>
			</header>

			<edu-tabs value="0" (valueChange)="onTabChange($any($event))">
				<edu-tab value="0" data-info-anchor="estudiante-salon-dialog-tab"><i class="pi pi-users tab-icon"></i>Grupos</edu-tab>
				<edu-tab value="1" data-info-anchor="estudiante-salon-dialog-tab"><i class="pi pi-chart-bar tab-icon"></i>Notas</edu-tab>
				<edu-tab value="2" data-info-anchor="estudiante-salon-dialog-tab"><i class="pi pi-calendar-times tab-icon"></i>Asistencia</edu-tab>

				<edu-tabpanel value="0">
					<div class="tab-acciones">
						<edu-button icon="pi pi-refresh" [rounded]="true" [text]="true" size="small" data-info-anchor="estudiante-salon-dialog-refresh-grupos" (click)="onRefreshGrupos()" [disabled]="gruposLoading()" eduTooltip="Refrescar" eduTooltipPosition="top" [pt]="{ root: { 'aria-label': 'Refrescar grupos' } }" />
					</div>
					<app-estudiante-grupos-tab
						[gruposData]="gruposData()"
						[loading]="gruposLoading()"
						[error]="gruposError()"
						[cursoOptions]="cursosOptions()"
						[selectedCurso]="gruposCursoId()"
						(cursoChange)="gruposChange.emit($event)"
						(retry)="onRefreshGrupos()"
					/>
				</edu-tabpanel>

				<edu-tabpanel value="1">
					@if (activeTab() === '1') {
						<app-estudiante-notas [cursoNombres]="cursoNombresOptions()" [embedded]="true" />
					}
				</edu-tabpanel>

				<edu-tabpanel value="2">
					@if (activeTab() === '2') {
						<app-salon-asistencia-resumen
							[cursos]="cursosOptions()"
							[cursoIdPorHorario]="cursoIdPorHorario()"
							[resumenes]="asistenciaResumenes()"
							[seleccionado]="asistenciaCursoId()"
							(seleccionar)="asistenciaChange.emit($event)"
							(reintentar)="asistenciaResumenReintentar.emit($event)"
						/>
						<app-student-attendance-tab
							[asistenciaData]="asistenciaData()"
							[loading]="asistenciaLoading()"
							[error]="asistenciaError()"
							[cursoOptions]="cursosOptions()"
							[selectedCurso]="asistenciaCursoId()"
							[showCursoSelector]="false"
							[nivel]="nivel()"
							[solicitudes]="solicitudes()"
							[justificarDialogVisible]="justificarDialogVisible()"
							[justificarContext]="justificarContext()"
							[solicitudSaving]="solicitudSaving()"
							(cursoChange)="asistenciaChange.emit($event)"
							(retry)="onRetryAsistencia()"
							(abrirJustificar)="abrirJustificar.emit($event)"
							(justificarDialogVisibleChange)="justificarDialogVisibleChange.emit($event)"
							(guardarJustificacion)="guardarJustificacion.emit($event)"
						/>
					}
				</edu-tabpanel>

			</edu-tabs>
		}
	`,
})
export class EstudianteSalonDetalleComponent {
	readonly salon = input.required<EstudianteSalon | null>();
	readonly cursosOptions = input<{ label: string; value: number }[]>([]);
	readonly gruposData = input<GruposResumenDto | null>(null);
	readonly gruposLoading = input<boolean>(false);
	readonly gruposError = input<boolean>(false);
	readonly gruposCursoId = input<number | null>(null);
	readonly asistenciaData = input<MiAsistenciaCursoResumenDto | null>(null);
	readonly asistenciaLoading = input<boolean>(false);
	readonly asistenciaError = input<string | null>(null);
	readonly asistenciaCursoId = input<number | null>(null);
	readonly asistenciaResumenes = input<Readonly<Record<number, AsistenciaResumenEstado>>>({});
	readonly solicitudes = input<SolicitudJustificacionAsistenciaDto[]>([]);
	readonly justificarDialogVisible = input<boolean>(false);
	readonly justificarContext = input<JustificarInasistenciaContext | null>(null);
	readonly solicitudSaving = input<boolean>(false);

	readonly verCurso = output<EstudianteSalonCurso>();
	readonly gruposChange = output<number>();
	readonly asistenciaChange = output<number>();
	/** La pestaña Asistencia se abrió: el padre pide la de todos los cursos del salón. */
	readonly asistenciaAbierta = output<number[]>();
	readonly asistenciaResumenReintentar = output<number>();
	readonly abrirJustificar = output<JustificarInasistenciaContext>();
	readonly justificarDialogVisibleChange = output<boolean>();
	readonly guardarJustificacion = output<{ asistenciaCursoId: number; formData: FormData }>();

	protected readonly activeTab = signal<TabValor>('0');
	protected readonly cursoNombresOptions = computed(() => this.cursosOptions().map((o) => o.label));
	protected readonly cursoIdPorHorario = computed(() => {
		const mapa: Record<number, number> = {};
		for (const c of this.salon()?.cursos ?? []) mapa[c.horarioId] = c.cursoId;
		return mapa;
	});
	protected readonly nivel = computed(() => {
		const descripcion = this.salon()?.salonDescripcion;
		return descripcion ? detectarNivel(descripcion) : null;
	});

	protected onTabChange(value: TabValor): void {
		this.activeTab.set(value);
		if (value === '2') this.asistenciaAbierta.emit(this.cursosOptions().map((o) => o.value));
	}

	protected onRefreshGrupos(): void {
		const horarioId = this.gruposCursoId();
		if (horarioId) this.gruposChange.emit(horarioId);
	}

	protected onRetryAsistencia(): void {
		const horarioId = this.asistenciaCursoId();
		if (horarioId) this.asistenciaChange.emit(horarioId);
	}
}
