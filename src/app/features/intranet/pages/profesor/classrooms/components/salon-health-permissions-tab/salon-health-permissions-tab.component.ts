import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import {
	HealthExitPermissionDto,
	HealthJustificationDto,
	StudentForHealthDto,
	SymptomDto,
	DateValidationResult,
} from '@features/intranet/pages/profesor/models';
import { HealthExitListComponent } from './components/health-exit-list.component';
import { HealthJustificationListComponent } from './components/health-justification-list.component';
import { HealthExitDialogComponent } from './components/health-exit-dialog.component';
import { HealthJustificationDialogComponent } from './components/health-justification-dialog.component';
import { EduButton, EduConfirmDialog, EduConfirmationService, EduTooltip } from '@edu-ui';

@Component({
	selector: 'app-salon-health-permissions-tab',
	standalone: true,
	imports: [EduButton, EduTooltip, EduConfirmDialog, HealthExitListComponent, HealthJustificationListComponent, HealthExitDialogComponent, HealthJustificationDialogComponent],
	providers: [EduConfirmationService],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<!-- #region Header + Acciones -->
		<div class="health-tab-header">
			<p class="health-tab-intro">Registra salidas por salud durante la jornada y justifica inasistencias con un documento médico.</p>
			<div class="health-tab-actions">
				<edu-button
					label="Permiso de Salida"
					icon="pi pi-sign-out"
					[outlined]="true"
					size="small"
					data-info-anchor="profesor-health-abrir-permiso-salida"
					(click)="openExitDialog.emit()"
					eduTooltip="Emitir permiso de salida por salud (solo hoy)"
					eduTooltipPosition="top"
				/>
				<edu-button
					label="Justificación Médica"
					icon="pi pi-file-plus"
					[outlined]="true"
					size="small"
					severity="secondary"
					data-info-anchor="profesor-health-abrir-justificacion"
					(click)="openJustificationDialog.emit()"
					eduTooltip="Justificar faltas con documento médico"
					eduTooltipPosition="top"
				/>
			</div>
		</div>
		<!-- #endregion -->

		<!-- #region Lista Permisos de Salida -->
		<section class="health-card" aria-label="Permisos de salida">
			<h2 class="section-title">Permisos de salida <span class="section-count">{{ permisosSalida().length }}</span></h2>
			<app-health-exit-list
				[permisos]="permisosSalida()"
				[loading]="loading()"
				(anular)="anularPermiso.emit($event)"
			/>
		</section>
		<!-- #endregion -->

		<!-- #region Lista Justificaciones -->
		<section class="health-card" aria-label="Justificaciones médicas">
			<h2 class="section-title">Justificaciones médicas <span class="section-count">{{ justificaciones().length }}</span></h2>
			<app-health-justification-list
				[justificaciones]="justificaciones()"
				[loading]="loading()"
				(anular)="anularJustificacion.emit($event)"
			/>
		</section>
		<!-- #endregion -->

		<!-- #region Dialogs -->
		<app-health-exit-dialog
			[visible]="exitDialogVisible()"
			[estudiantes]="estudiantesConEntrada()"
			[sintomas]="sintomas()"
			[saving]="saving()"
			[salonId]="salonId()"
			(visibleChange)="exitDialogVisibleChange.emit($event)"
			(save)="saveExitPermission.emit($event)"
		/>
		<app-health-justification-dialog
			[visible]="justificationDialogVisible()"
			[estudiantes]="estudiantes()"
			[fechasValidacion]="fechasValidacion()"
			[saving]="saving()"
			[salonId]="salonId()"
			(visibleChange)="justificationDialogVisibleChange.emit($event)"
			(save)="saveJustification.emit($event)"
			(validateDates)="validateDates.emit($event)"
		/>
		<edu-confirm-dialog (onHide)="confirmDialogHide.emit()" />
		<!-- #endregion -->
	`,
	styles: [
		`
			.health-tab-header {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				justify-content: space-between;
				gap: 0.75rem;
				margin-bottom: 1.25rem;
			}

			.health-tab-intro {
				margin: 0;
				max-width: 620px;
				font-size: 0.9375rem;
				color: var(--text-color-secondary);
			}

			.health-tab-actions {
				display: flex;
				flex-wrap: wrap;
				gap: 0.625rem;
			}

			.health-card {
				margin-bottom: 1.25rem;
				padding: 1.25rem 1.375rem;
				border: 1px solid var(--surface-border);
				border-radius: 20px;
				background: var(--surface-card);
			}

			.section-title {
				margin: 0 0 0.75rem;
				color: var(--text-color);
				font-size: 1.0625rem;
				font-weight: 700;
			}

			.section-count {
				margin-left: 0.375rem;
				padding: 0.125rem 0.5625rem;
				border-radius: 999px;
				background: var(--eduui-surface-100);
				color: var(--text-color);
				font-size: 0.8125rem;
			}
		`],
})
export class SalonHealthPermissionsTabComponent {
	// #region Inputs
	readonly salonId = input.required<number>();
	readonly permisosSalida = input<HealthExitPermissionDto[]>([]);
	readonly justificaciones = input<HealthJustificationDto[]>([]);
	readonly estudiantes = input<StudentForHealthDto[]>([]);
	readonly estudiantesConEntrada = input<StudentForHealthDto[]>([]);
	readonly sintomas = input<SymptomDto[]>([]);
	readonly fechasValidacion = input<DateValidationResult[]>([]);
	readonly loading = input(false);
	readonly saving = input(false);
	readonly exitDialogVisible = input(false);
	readonly justificationDialogVisible = input(false);
	// #endregion

	// #region Outputs
	readonly openExitDialog = output<void>();
	readonly openJustificationDialog = output<void>();
	readonly exitDialogVisibleChange = output<boolean>();
	readonly justificationDialogVisibleChange = output<boolean>();
	readonly saveExitPermission = output<{ estudianteId: number; sintomas: string[]; sintomaDetalle?: string; observacion?: string }>();
	readonly saveJustification = output<FormData>();
	readonly anularPermiso = output<number>();
	readonly anularJustificacion = output<number>();
	readonly validateDates = output<{ estudianteId: number; fechas: Date[] }>();
	readonly confirmDialogHide = output<void>();
	// #endregion
}
