// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';


import { ExcelService } from '@core/services';
import { logger } from '@core/helpers';
import { describirCruce } from '../../helpers/horario-asignacion-salon.utils';
import {
	type HorarioImportRow,
	type ImportarHorarioItem,
	type ImportarHorariosRequest,
	type ImportarHorariosResult,
	markIntraBatchConflicts,
} from '../../helpers/horario-import.config';
import { buildImportRows } from '../../helpers/horario-import.rows';
import { buildHorarioTemplate } from '../../helpers/horario-import.template';
import type { CursoOption } from '../../models/curso.interface';
import type { SalonOption } from '../../models/salon.interface';
import { EduButton, EduCheckbox, EduDialog, EduSpinner, EduTable, EduTag, EduTemplate } from '@edu-ui';

// #endregion

type DialogStep = 'upload' | 'preview' | 'result';

// #region Component
@Component({
	selector: 'app-schedules-import-dialog',
	standalone: true,
	imports: [FormsModule, EduButton, EduCheckbox, EduDialog, EduSpinner, EduTable, EduTag, EduTemplate],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './horarios-import-dialog.component.html',
	styleUrl: './horarios-import-dialog.component.scss',
})
export class SchedulesImportDialogComponent {
	private readonly excelService = inject(ExcelService);

	// #region Inputs / Outputs
	readonly visible = input.required<boolean>();
	readonly salones = input.required<SalonOption[]>();
	readonly cursos = input.required<CursoOption[]>();
	readonly loading = input<boolean>(false);
	readonly result = input<ImportarHorariosResult | null>(null);

	readonly visibleChange = output<boolean>();
	readonly importar = output<ImportarHorariosRequest>();
	// #endregion

	// #region Estado local
	readonly step = signal<DialogStep>('upload');
	readonly filas = signal<HorarioImportRow[]>([]);
	readonly parseError = signal<string | null>(null);
	readonly fileName = signal<string | null>(null);
	/** Brief 1010: desmarcada por defecto, igual que en el alta de un horario. */
	readonly asignarEstudiantesSalon = signal(false);
	// #endregion

	// #region Computed
	readonly totalFilas = computed(() => this.filas().length);
	readonly validCount = computed(() => this.filas().filter((f) => f.valido).length);
	readonly invalidCount = computed(() => this.filas().filter((f) => !f.valido).length);
	readonly canImport = computed(() => this.validCount() > 0 && !this.loading());
	readonly canDownloadTemplate = computed(() => this.salones().length > 0 && this.cursos().length > 0);
	/** Errores del backend con la fila descrita por nombre, en vez del detalle con IDs. */
	readonly errorRows = computed(() => {
		const porFila = new Map(this.filas().map((f) => [f.fila, f]));
		return (this.result()?.errores ?? []).map((error) => {
			const f = porFila.get(error.fila);
			if (!f) return error;
			return { ...error, detalle: `${f.diaLabel} ${f.horaInicio}-${f.horaFin} · ${f.salonLabel} · ${f.cursoLabel}` };
		});
	});
	/** Asignaciones que no se hicieron porque el estudiante ya tiene clase a esa hora (INV-U05). */
	readonly crucesAsignacion = computed(() => (this.result()?.asignacion?.conCruce ?? []).map(describirCruce));
	// #endregion

	// #region Handlers - step navigation

	async onDownloadTemplate(): Promise<void> {
		this.parseError.set(null);
		try {
			await this.excelService.exportWorkbook(buildHorarioTemplate(this.salones(), this.cursos()));
		} catch (error) {
			logger.error('No se pudo generar la plantilla de horarios', error);
			this.parseError.set('No se pudo generar la plantilla. Inténtalo de nuevo.');
		}
	}

	onSelectFile(event: Event): void {
		const fileInput = event.target as HTMLInputElement;
		const file = fileInput.files?.[0];
		if (!file) return;

		this.fileName.set(file.name);
		this.parseError.set(null);

		const reader = new FileReader();
		reader.onload = async (e) => {
			try {
				const buffer = e.target?.result as ArrayBuffer;
				const parsed = await this.parseExcel(buffer);
				if (parsed.length === 0) {
					this.parseError.set(
						'No se encontraron horarios. Verifica que las columnas sean: Dia, HoraInicio, HoraFin, Salon, Curso.',
					);
					this.filas.set([]);
				} else {
					this.filas.set(markIntraBatchConflicts(parsed));
					this.step.set('preview');
				}
			} catch {
				this.parseError.set('Error al leer el archivo. Asegurate de que es un archivo .xlsx o .csv valido.');
				this.filas.set([]);
			}
			// Reset input para permitir seleccionar el mismo archivo de nuevo
			fileInput.value = '';
		};
		reader.readAsArrayBuffer(file);
	}

	onImportar(): void {
		const validRows = this.filas().filter(
			(f): f is HorarioImportRow & { diaSemana: NonNullable<HorarioImportRow['diaSemana']>; salonId: number; cursoId: number } =>
				f.valido && f.diaSemana != null && f.salonId != null && f.cursoId != null,
		);
		const payload: ImportarHorarioItem[] = validRows.map((f) => ({
			fila: f.fila,
			diaSemana: f.diaSemana,
			horaInicio: f.horaInicio,
			horaFin: f.horaFin,
			salonId: f.salonId,
			cursoId: f.cursoId,
		}));
		this.step.set('result');
		this.importar.emit({ horarios: payload, asignarEstudiantesSalon: this.asignarEstudiantesSalon() });
	}

	onNuevoArchivo(): void {
		this.step.set('upload');
		this.filas.set([]);
		this.fileName.set(null);
		this.parseError.set(null);
		this.asignarEstudiantesSalon.set(false);
	}

	onClose(): void {
		this.visibleChange.emit(false);
	}

	onDialogHide(): void {
		this.visibleChange.emit(false);
		// Reset al cerrar para que el proximo open empiece limpio
		setTimeout(() => this.onNuevoArchivo(), 300);
	}
	// #endregion

	// #region Excel parsing

	private async parseExcel(buffer: ArrayBuffer): Promise<HorarioImportRow[]> {
		const sheets = await this.excelService.parseXlsx(buffer);
		// La primera hoja es la de horarios; la plantilla trae además «Referencia».
		const rows = buildImportRows(sheets[0]?.data ?? [], this.salones(), this.cursos());
		if (rows.length === 0) logger.warn('No se detectaron horarios en el archivo');
		return rows;
	}
	// #endregion
}
// #endregion
