// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import type { DiaSemana, HorarioFormData } from '../../models/horario.interface';
import type { SalonOption } from '../../models/salon.interface';
import { EduButton, EduCheckbox, EduDialog, EduInputText, EduMultiSelect, EduSelect, EduTooltip } from '@edu-ui';

// #endregion
// #region Implementation
@Component({
	selector: 'app-schedules-form-dialog',
	standalone: true,
	imports: [FormsModule, EduButton, EduCheckbox, EduDialog, EduInputText, EduMultiSelect, EduSelect, EduTooltip],
	templateUrl: './horarios-form-dialog.component.html',
	styleUrl: './horarios-form-dialog.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchedulesFormDialogComponent {
	// #region Inputs
	readonly visible = input.required<boolean>();
	readonly isEditing = input.required<boolean>();
	readonly formData = input.required<HorarioFormData>();
	readonly salonesOptions = input.required<SalonOption[]>();
	readonly optionsLoading = input<boolean>(false);
	readonly formValid = input<boolean>(false);
	readonly loading = input<boolean>(false);
	readonly cursoSeleccionadoLabel = input<string>('Seleccionar curso por nivel');
	readonly cursoSeleccionadoNiveles = input<string>('');
	// #endregion

	// #region Outputs
	readonly visibleChange = output<boolean>();
	readonly save = output<void>();
	/** Cada cambio de campo sube como parche: el estado del formulario vive en el store, no se muta acá. */
	readonly fieldChange = output<Partial<HorarioFormData>>();
	readonly openCursoDialog = output<void>();
	readonly clearCurso = output<void>();
	// #endregion

	// #region Static options
	readonly diasOptions = [
		{ label: 'Lunes', value: 1 },
		{ label: 'Martes', value: 2 },
		{ label: 'Miercoles', value: 3 },
		{ label: 'Jueves', value: 4 },
		{ label: 'Viernes', value: 5 }];
	// #endregion

	// #region Días (C3)
	/** Al crear, el día es una selección múltiple: `diaSemana` (el primero) + `diasExtra`. */
	readonly diasSeleccionados = computed<DiaSemana[]>(() => {
		const { diaSemana, diasExtra } = this.formData();
		return diaSemana === null ? [] : [diaSemana, ...diasExtra];
	});

	readonly saveLabel = computed(() => {
		if (this.isEditing()) return 'Actualizar';
		const dias = this.diasSeleccionados().length;
		return dias > 1 ? `Crear ${dias} horarios` : 'Crear';
	});
	// #endregion

	// #region Event handlers
	onVisibleChange(visible: boolean): void {
		if (!visible) {
			this.visibleChange.emit(false);
		}
	}

	onFieldChange(patch: Partial<HorarioFormData>): void {
		this.fieldChange.emit(patch);
	}

	onDiasChange(dias: DiaSemana[] | null): void {
		const ordenados = [...(dias ?? [])].sort((a, b) => a - b);
		this.fieldChange.emit({ diaSemana: ordenados[0] ?? null, diasExtra: ordenados.slice(1) });
	}

	onSave(): void {
		this.save.emit();
	}

	onOpenCursoDialog(): void {
		this.openCursoDialog.emit();
	}

	onClearCurso(): void {
		this.clearCurso.emit();
	}

	onCancel(): void {
		this.visibleChange.emit(false);
	}
	// #endregion
}
// #endregion
