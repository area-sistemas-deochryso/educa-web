import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { EduTab, EduTabPanel, EduTabs } from '@edu-ui';
import { CursoHubContextService } from '@intranet-shared/components';
import { UnsavedChangesPromptService } from '@intranet-shared/services';
import { AttendanceCourseFacade } from '../services/attendance-course.facade';
import { AttendanceRegistrationPanelComponent } from '../components/attendance-registration-panel/attendance-registration-panel.component';
import { AttendanceSummaryPanelComponent } from '../components/attendance-summary-panel/attendance-summary-panel.component';
import type { EstadoAsistenciaCurso } from '../../models';
import { buildClaseHoyLabel } from '../components/attendance-registration-panel/attendance-registration-panel.helpers';

const FECHA_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const EMPTY_STATS = { total: 0, presentes: 0, tardes: 0, faltas: 0 };

function todayIso(): string {
	const now = new Date();
	const month = String(now.getMonth() + 1).padStart(2, '0');
	const day = String(now.getDate()).padStart(2, '0');
	return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Pestaña Asistencia del hub de curso del profesor (`…/asistencia`).
 *
 * Embebe los paneles de registro y resumen con la franja que fija el shell (no hay
 * selector de curso). La asistencia depende del `horarioId` de la franja, no del
 * contenido, así que se pide con `hubContext.slot().id` y solo se muestra lo cuyo
 * `horarioId` coincide con la franja: nunca la lista de otra. El shell es dueño del
 * reset al salir del hub y del aviso por ediciones sin guardar al cambiar de franja;
 * esta pestaña no resetea al destruirse, así cambiar de pestaña conserva lo editado.
 * Cambiar la fecha del datepicker recarga la lista y descartaría lo editado, así que
 * pasa por el mismo aviso que el shell (guardar, descartar o quedarse en la fecha actual).
 *
 * `?fecha=yyyy-mm-dd` (viene del popover de «Mi Horario») fija la fecha inicial.
 */
@Component({
	selector: 'app-profesor-curso-hub-asistencia',
	standalone: true,
	imports: [
		EduTab,
		EduTabPanel,
		EduTabs,
		AttendanceRegistrationPanelComponent,
		AttendanceSummaryPanelComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		.hub-asistencia {
			padding: 1.25rem 0;
		}
	`,
	template: `
		<div class="hub-asistencia">
			<edu-tabs value="0">
				<edu-tab value="0" data-info-anchor="profesor-asistencia-tab">
					<i class="pi pi-check-square mr-2"></i>Registrar
				</edu-tab>
				<edu-tab value="1" data-info-anchor="profesor-asistencia-tab">
					<i class="pi pi-chart-line mr-2"></i>Resumen
				</edu-tab>

				<edu-tabpanel value="0">
					<app-attendance-registration-panel
						[estudiantes]="estudiantes()"
						[loading]="vm().registroLoading"
						[saving]="vm().registroSaving"
						[stats]="stats()"
						[tieneRegistros]="tieneRegistros()"
						[guardadoA]="guardadoA()"
						[claseHoy]="claseHoy()"
							[diaSemanaEsperado]="diaSemana()"
						[diaSemanaEsperadoDescripcion]="diaSemanaDescripcion()"
						[initialFecha]="fecha()"
						[recuperacion]="recuperacion()"
						(fechaChange)="onFechaChange($event)"
						(estadoChange)="onEstadoChange($event)"
						(justificacionChange)="onJustificacionChange($event)"
						(save)="onSave()"
						(recuperacionConfirm)="onRecuperacionConfirm($event)"
					/>
				</edu-tabpanel>
				<edu-tabpanel value="1">
					<app-attendance-summary-panel
						[resumen]="resumen()"
						[loading]="vm().resumenLoading"
						[error]="vm().resumenError"
						(buscar)="onBuscarResumen($event)"
					/>
				</edu-tabpanel>
			</edu-tabs>
		</div>
	`,
})
export class ProfesorCursoHubAsistenciaComponent {
	// #region Dependencias
	private readonly hubContext = inject(CursoHubContextService);
	private readonly facade = inject(AttendanceCourseFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly unsavedPrompt = inject(UnsavedChangesPromptService);
	// #endregion

	// #region Estado derivado
	protected readonly vm = this.facade.vm;
	private readonly slotId = computed(() => this.hubContext.slot()?.id ?? null);

	/** Fecha de la lista en pantalla (`yyyy-mm-dd`); también alimenta al datepicker del panel. */
	protected readonly fecha = signal<string | null>(this.readFechaQuery());
	/** Sube cuando el usuario se queda en la fecha actual: el datepicker del panel vuelve a ella. */
	protected readonly fechaResetKey = signal(0);

	/** La lista cargada pertenece a la franja elegida (descarta la de otra que aún quede en el store). */
	private readonly registroDeLaFranja = computed(() => this.vm().registroData?.horarioId === this.slotId());
	protected readonly estudiantes = computed(() => (this.registroDeLaFranja() ? this.vm().registroEstudiantes : []));
	protected readonly stats = computed(() => (this.registroDeLaFranja() ? this.vm().registroStats : EMPTY_STATS));
	protected readonly tieneRegistros = computed(() =>
		this.registroDeLaFranja() ? this.vm().registroTieneRegistros : undefined,
	);
	protected readonly guardadoA = computed(() => (this.registroDeLaFranja() ? this.vm().registroSavedAt : null));
	/** Recuperación declarada (o traída del servidor) para la lista cargada de esta franja. */
	protected readonly recuperacion = computed(() => {
		const data = this.registroDeLaFranja() ? this.vm().registroData : null;
		return data?.esRecuperacion ? { fecha: data.fecha, motivo: data.motivoRecuperacion ?? null } : null;
	});
	protected readonly resumen = computed(() => {
		const resumen = this.vm().resumen;
		return resumen && resumen.horarioId === this.slotId() ? resumen : null;
	});

	protected readonly claseHoy = computed(() => {
		const slot = this.hubContext.slot();
		return slot ? buildClaseHoyLabel(slot, new Date()) : null;
	});
	protected readonly diaSemana = computed(() => this.hubContext.slot()?.diaSemana ?? null);
	protected readonly diaSemanaDescripcion = computed(() => this.hubContext.slot()?.diaSemanaDescripcion ?? null);
	// #endregion

	constructor() {
		// Se carga una vez por franja: si el store ya tiene la lista de esta franja (volvió de otra pestaña)
		// se conserva tal cual —con sus ediciones— y la fecha pasa a ser la de esa lista.
		effect(() => {
			const id = this.slotId();
			if (id === null) return;
			untracked(() => this.loadForSlot(id));
		});
	}

	// #region Carga
	private loadForSlot(horarioId: number): void {
		const cargado = this.vm().registroData;
		if (cargado?.horarioId === horarioId) {
			this.fecha.set(cargado.fecha);
			return;
		}
		// Otra franja (o nada): se descarta lo suyo, incluido el resumen y su error, y se pide la de esta.
		this.facade.resetAsistencia();
		const fecha = this.fecha() ?? todayIso();
		this.fecha.set(fecha);
		this.facade.loadRegistro(fecha, horarioId);
	}

	private readFechaQuery(): string | null {
		const raw = this.route.snapshot.queryParamMap.get('fecha');
		return raw && FECHA_FORMAT.test(raw) ? raw : null;
	}
	// #endregion

	// #region Handlers
	protected onFechaChange(fecha: string): void {
		const id = this.slotId();
		if (id === null || !this.hasUnsavedEdits()) {
			this.applyFecha(fecha);
			return;
		}
		void this.unsavedPrompt
			.confirmProceed({
				message: 'Tienes cambios de asistencia sin guardar. Si cambias de fecha se perderán.',
				canSave: this.facade.canSaveOutsidePanel(this.hubContext.slot()?.diaSemana ?? null),
				save: () => this.facade.registrar(id),
			})
			.then((proceed) => {
				if (proceed) this.applyFecha(fecha);
				else this.fechaResetKey.update((n) => n + 1);
			});
	}

	/** Hay ediciones de la lista de esta franja que todavía no se guardaron. */
	private hasUnsavedEdits(): boolean {
		return this.vm().registroDirty && this.registroDeLaFranja();
	}

	private applyFecha(fecha: string): void {
		this.fecha.set(fecha);
		const id = this.slotId();
		if (id !== null) this.facade.loadRegistro(fecha, id);
	}

	protected onEstadoChange(event: { estudianteId: number; estado: EstadoAsistenciaCurso }): void {
		this.facade.setEstudianteEstado(event.estudianteId, event.estado);
	}

	protected onJustificacionChange(event: { estudianteId: number; justificacion: string | null }): void {
		this.facade.setEstudianteJustificacion(event.estudianteId, event.justificacion);
	}

	protected onRecuperacionConfirm(event: { fecha: string; motivo: string }): void {
		this.facade.declararRecuperacion(event.fecha, event.motivo);
	}

	protected onSave(): void {
		const id = this.slotId();
		if (id !== null) void this.facade.registrar(id);
	}

	protected onBuscarResumen(event: { fechaInicio: string; fechaFin: string }): void {
		const id = this.slotId();
		if (id !== null) this.facade.loadResumen(event.fechaInicio, event.fechaFin, id);
	}
	// #endregion
}
