import { NgComponentOutlet } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { EduConfirmDialog, EduSpinner } from '@edu-ui';
import { EmptyStateComponent } from '../empty-state';
import { CursoHubHeaderComponent } from '../curso-hub-header';
import { CursoHubTabsComponent } from '../curso-hub-tabs';


// #region Shared template
export const CURSO_HUB_SHELL_IMPORTS = [
	NgComponentOutlet,
	RouterOutlet,
	EduSpinner,
	EduConfirmDialog,
	EmptyStateComponent,
	CursoHubHeaderComponent,
	CursoHubTabsComponent,
];

export const CURSO_HUB_SHELL_TEMPLATE = `
	@switch (state()) {
		@case ('loading') {
			<div class="flex justify-content-center p-5">
				<edu-spinner strokeWidth="4" />
			</div>
		}
		@case ('error') {
			<app-empty-state
				icon="pi pi-exclamation-triangle"
				title="Curso"
				message="No se pudieron cargar tus cursos. Intenta de nuevo más tarde."
			/>
		}
		@case ('ready') {
			@if (slot(); as current) {
				<app-curso-hub-header
					[cursoNombre]="current.cursoNombre"
					[salonDescripcion]="current.salonDescripcion"
					[slots]="pairSlots()"
					[selectedSlotId]="current.id"
					[sharedId]="'curso-' + pairKey()"
					[resetKey]="selectionResetKey()"
					[rich]="richHub"
					[cursoId]="current.cursoId"
					[profesorNombre]="current.profesorNombreCompleto"
					[metaText]="metaText()"
					[liveInfo]="liveInfo"
					[progresoClase]="current.progresoClase ?? null"
					[semanaActual]="current.contenidoResumen?.semanaActual ?? null"
					[numeroSemanas]="current.contenidoResumen?.numeroSemanas ?? null"
					(slotChange)="onSlotChange($event)"
				>
					<ng-container [ngComponentOutlet]="chipsComponent" />
				</app-curso-hub-header>
				<app-curso-hub-tabs [tabs]="tabs()" [counts]="tabCounts()" [brand]="richHub" [icons]="!plainTabs" />
				<router-outlet />
			}
		}
	}
	<edu-confirm-dialog />
`;
// #endregion
