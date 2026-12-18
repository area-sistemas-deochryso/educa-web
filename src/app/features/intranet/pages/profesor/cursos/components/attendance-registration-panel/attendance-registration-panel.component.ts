import { Component, ChangeDetectionStrategy, input, output, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
	AsistenciaCursoEstudianteDto,
	EstadoAsistenciaCurso,
	ESTADO_ASISTENCIA_LABELS,
	ESTADO_ASISTENCIA_SEVERITIES,
	ESTADO_ASISTENCIA_ICONS,
} from '@features/intranet/pages/profesor/models';
import { findNearestValidDate } from './attendance-registration-panel.helpers';
import { SkeletonLoaderComponent } from '@shared/components';
import { EduButton, EduDatePicker, EduDialog, EduInputText, EduTag, EduTextarea, EduTooltip } from '@edu-ui';

/** Motivo mínimo de una recuperación (`INV-AC10`, criterio de `INV-AD04`); el BE lo valida tras recortar. */
export const MOTIVO_RECUPERACION_MIN_LENGTH = 10;

/** Recuperación declarada para la lista cargada: `fecha` es la de esa lista (`yyyy-mm-dd`). */
export interface RecuperacionDeclarada {
	fecha: string;
	motivo: string | null;
}

@Component({
	selector: 'app-attendance-registration-panel',
	standalone: true,
	imports: [FormsModule, EduButton, EduDatePicker, EduDialog, EduTag, EduInputText, EduTextarea, EduTooltip, SkeletonLoaderComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './attendance-registration-panel.component.html',
	styleUrl: './attendance-registration-panel.component.scss',
})
export class AttendanceRegistrationPanelComponent {
	// #region Inputs
	readonly estudiantes = input<AsistenciaCursoEstudianteDto[]>([]);
	readonly loading = input(false);
	readonly saving = input(false);
	readonly stats = input<{ total: number; presentes: number; tardes: number; faltas: number }>({
		total: 0,
		presentes: 0,
		tardes: 0,
		faltas: 0,
	});
	/** false = lista sin guardar (defaults). undefined = backend sin el flag desplegado todavía (no mostrar indicador). */
	readonly tieneRegistros = input<boolean | undefined>(undefined);
	/** Momento del último guardado confirmado de la lista en pantalla; null si no se guardó desde que se cargó. */
	readonly guardadoA = input<Date | null>(null);
	/** día de semana (0=domingo, 1=lunes...5=viernes) esperado según el horario del curso — null si no aplica. */
	readonly diaSemanaEsperado = input<number | null>(null);
	readonly diaSemanaEsperadoDescripcion = input<string | null>(null);
	/** Texto del chip «Hay clase hoy · hh:mm–hh:mm»; `null` si hoy no hay clase de esta franja. */
	readonly claseHoy = input<string | null>(null);
	/** Fecha inicial en formato "yyyy-mm-dd" (ej. al llegar desde el popover de "Mi Horario"). */
	readonly initialFecha = input<string | null>(null);
	/** Sube cuando el padre rechazó el cambio de fecha: el datepicker vuelve a `initialFecha` aunque no haya cambiado. */
	readonly fechaResetKey = input(0);
	/** Recuperación ya declarada para la lista cargada (confirmada aquí o traída del servidor); null si no hay. */
	readonly recuperacion = input<RecuperacionDeclarada | null>(null);
	// #endregion

	// #region Outputs
	readonly fechaChange = output<string>();
	readonly estadoChange = output<{ estudianteId: number; estado: EstadoAsistenciaCurso }>();
	readonly justificacionChange = output<{ estudianteId: number; justificacion: string | null }>();
	readonly save = output<void>();
	/** El profesor declaró la fecha elegida como clase de recuperación, con su motivo ya recortado y válido. */
	readonly recuperacionConfirm = output<{ fecha: string; motivo: string }>();
	// #endregion

	// #region Estado local
	selectedDate: Date = new Date();
	private lastAppliedInitialFecha: string | null = null;
	private lastAppliedResetKey = 0;
	readonly motivoDialogVisible = signal(false);
	readonly motivoText = signal('');
	// #endregion

	constructor() {
		// * Aplica `initialFecha` (llegada desde el popover de "Mi Horario") sin pisar
		// * ediciones posteriores del usuario en el datepicker.
		effect(() => {
			const fecha = this.initialFecha();
			const resetKey = this.fechaResetKey();
			if (!fecha || (fecha === this.lastAppliedInitialFecha && resetKey === this.lastAppliedResetKey)) return;
			this.lastAppliedInitialFecha = fecha;
			this.lastAppliedResetKey = resetKey;
			const [y, m, d] = fecha.split('-').map(Number);
			this.selectedDate = new Date(y, m - 1, d);
		});
	}

	// #region Computed
	readonly hasEstudiantes = computed(() => this.estudiantes().length > 0);
	/** true solo cuando el backend confirmó explícitamente que no hay registro guardado (evita falso positivo si el flag no llegó). */
	readonly esListaSinGuardar = computed(() => this.tieneRegistros() === false);
	readonly motivoValido = computed(() => this.motivoText().trim().length >= MOTIVO_RECUPERACION_MIN_LENGTH);
	/** "HH:MM" del último guardado confirmado, para el indicador "Guardado a las …". */
	readonly guardadoALabel = computed(() => {
		const fecha = this.guardadoA();
		return fecha ? fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false }) : null;
	});
	// #endregion

	// #region Constants
	readonly labels = ESTADO_ASISTENCIA_LABELS;
	readonly severities = ESTADO_ASISTENCIA_SEVERITIES;
	readonly icons = ESTADO_ASISTENCIA_ICONS;
	readonly estados: EstadoAsistenciaCurso[] = ['P', 'T', 'F'];
	// #endregion

	// #region Handlers
	onDateSelect(): void {
		const fecha = this.formatDate(this.selectedDate);
		this.fechaChange.emit(fecha);
	}

	onEstadoChange(estudianteId: number, estado: EstadoAsistenciaCurso): void {
		this.estadoChange.emit({ estudianteId, estado });
	}

	onJustificacionChange(estudianteId: number, value: string): void {
		this.justificacionChange.emit({ estudianteId, justificacion: value || null });
	}

	onSave(): void {
		if (!this.puedeGuardar()) return;
		this.save.emit();
	}

	/** true solo mientras `selectedDate` sea la fecha de la recuperación declarada: otra fecha no la hereda. */
	confirmadoFechaAtipica(): boolean {
		return this.recuperacion()?.fecha === this.formatDate(this.selectedDate);
	}

	/** `selectedDate` no es un signal, por eso se deriva en cada lectura en vez de cachearse en un `computed`. */
	puedeGuardar(): boolean {
		return !this.fechaFueraDeHorario() || this.confirmadoFechaAtipica();
	}

	/** Advertencia no-bloqueante: la fecha elegida no cae en el día de horario del curso. */
	fechaFueraDeHorario(): boolean {
		const dia = this.diaSemanaEsperado();
		if (dia === null) return false;
		return this.selectedDate.getDay() !== dia;
	}

	/** Busca la fecha válida más cercana que no sea futura (el backend rechaza fechas posteriores a hoy) y dispara la búsqueda. */
	irAFechaValida(): void {
		const dia = this.diaSemanaEsperado();
		if (dia === null) return;
		this.selectedDate = findNearestValidDate(this.selectedDate, dia, new Date());
		this.onDateSelect();
	}

	/** Abre el diálogo que pide el motivo para declarar la fecha elegida como clase de recuperación. */
	confirmarFechaAtipica(): void {
		this.motivoText.set(this.recuperacion()?.motivo ?? '');
		this.motivoDialogVisible.set(true);
	}

	onMotivoDialogVisibleChange(visible: boolean): void {
		this.motivoDialogVisible.set(visible);
	}

	confirmarRecuperacion(): void {
		if (!this.motivoValido()) return;
		this.recuperacionConfirm.emit({ fecha: this.formatDate(this.selectedDate), motivo: this.motivoText().trim() });
		this.motivoDialogVisible.set(false);
	}
	// #endregion

	// #region Helpers
	getEstadoSeverity(estado: EstadoAsistenciaCurso): 'success' | 'warn' | 'danger' | 'info' {
		const map: Record<EstadoAsistenciaCurso, 'success' | 'warn' | 'danger' | 'info'> = {
			P: 'success',
			T: 'warn',
			F: 'danger',
			J: 'info',
		};
		return map[estado];
	}

	private formatDate(date: Date): string {
		const y = date.getFullYear();
		const m = String(date.getMonth() + 1).padStart(2, '0');
		const d = String(date.getDate()).padStart(2, '0');
		return `${y}-${m}-${d}`;
	}
	// #endregion
}
