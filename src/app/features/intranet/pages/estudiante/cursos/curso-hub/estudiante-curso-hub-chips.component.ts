import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { CursoHubChip, CursoHubChipsComponent, CursoHubContextService } from '@intranet-shared/components';
import { TareasPendientesService } from '@intranet-shared/services';
// eslint-disable-next-line layer-enforcement/imports-error -- Razón: summary dialogs de archivos/tareas son vistas read-only cross-role (estudiante lee contenido que profesor publica); migración a @intranet-shared diferida (ver maestro F3.5.C).
import { ArchivosSummaryDialogComponent } from '@features/intranet/pages/profesor/cursos/components/archivos-summary-dialog/archivos-summary-dialog.component';
// eslint-disable-next-line layer-enforcement/imports-error -- Razón: ver import anterior — mismo dialog cross-role.
import { TareasSummaryDialogComponent } from '@features/intranet/pages/profesor/cursos/components/tareas-summary-dialog/tareas-summary-dialog.component';
import { EstudianteCursosFacade } from '../../services/estudiante-cursos.facade';

/**
 * Chips de resumen del hub de curso del estudiante (reemplazan la pestaña Información):
 * solo archivos y tareas, que abren sus resúmenes de solo lectura. Ir a calificaciones
 * ya no tiene chip: es la pestaña Calificaciones, a un click, en la misma barra.
 *
 * Viven en el encabezado del shell, así que sus diálogos también (los chips se ven en
 * todas las pestañas). El contenido lo carga el shell; acá solo se lee.
 */
@Component({
	selector: 'app-estudiante-curso-hub-chips',
	standalone: true,
	imports: [CursoHubChipsComponent, ArchivosSummaryDialogComponent, TareasSummaryDialogComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		:host {
			display: contents;
		}
		/* Los diálogos son overlays (se muestran fuera de este árbol): sus hosts no deben ocupar un hueco en el flex del encabezado. */
		app-archivos-summary-dialog,
		app-tareas-summary-dialog {
			display: none;
		}
	`,
	template: `
		@if (vm().contentLoading || vm().contenido) {
			<app-curso-hub-chips [chips]="chips()" [loading]="vm().contentLoading" [skeletonCount]="2" (chipClick)="onChip($event)" />
		}

		<!-- #region Diálogos (siempre en el DOM, nunca dentro de @if) -->
		<app-archivos-summary-dialog
			[visible]="vm().archivosSummaryDialogVisible"
			[semanas]="vm().semanas"
			(visibleChange)="onArchivosSummaryVisibleChange($event)"
		/>

		<app-tareas-summary-dialog
			[visible]="vm().tareasSummaryDialogVisible"
			[semanas]="vm().semanas"
			(visibleChange)="onTareasSummaryVisibleChange($event)"
		/>
		<!-- #endregion -->
	`,
})
export class EstudianteCursoHubChipsComponent {
	private readonly facade = inject(EstudianteCursosFacade);

	private readonly hubContext = inject(CursoHubContextService);
	private readonly pendientes = inject(TareasPendientesService);

	protected readonly vm = this.facade.vm;

	/** Tareas sin entregar de este curso (dato del servidor); `null` mientras no cargó o si falló. */
	private readonly porEntregar = computed(() => {
		if (!this.pendientes.loaded() || this.pendientes.failed()) return null;
		const cursoId = this.hubContext.slot()?.cursoId;
		const tareas = this.pendientes.tareas().filter((t) => t.cursoId === cursoId);
		return { total: tareas.length, vencidas: tareas.filter((t) => t.vencida === true).length };
	});

	protected readonly chips = computed<CursoHubChip[]>(() => {
		const { totalArchivos, totalTareas } = this.vm();
		const chips: CursoHubChip[] = [
			{ key: 'archivos', icon: 'pi pi-paperclip', label: 'Archivos', count: totalArchivos, ariaLabel: 'Ver todos los archivos' },
			{ key: 'tareas', icon: 'pi pi-file-edit', label: 'Tareas', count: totalTareas, ariaLabel: 'Ver todas las tareas' },
		];
		const pendientes = this.porEntregar();
		if (pendientes) {
			const { total, vencidas } = pendientes;
			const textoTotal = total === 1 ? '1 tarea por entregar' : `${total} tareas por entregar`;
			const textoVencidas = vencidas > 0 ? (vencidas === 1 ? ', 1 vencida' : `, ${vencidas} vencidas`) : '';
			chips.push({
				key: 'por-entregar',
				icon: 'pi pi-clock',
				label: 'por entregar',
				count: total,
				ariaLabel: `${textoTotal}${textoVencidas}. Ver todas las tareas`,
				tone: total > 0 ? 'warn' : undefined,
			});
		}
		return chips;
	});

	constructor() {
		// Los resúmenes viven en el store compartido con el modal: no dejarlos abiertos al salir del hub.
		inject(DestroyRef).onDestroy(() => {
			this.facade.closeArchivosSummaryDialog();
			this.facade.closeTareasSummaryDialog();
		});
	}

	protected onChip(key: string): void {
		if (key === 'archivos') this.facade.openArchivosSummaryDialog();
		else if (key === 'tareas' || key === 'por-entregar') this.facade.openTareasSummaryDialog();
	}

	protected onArchivosSummaryVisibleChange(visible: boolean): void {
		if (!visible) this.facade.closeArchivosSummaryDialog();
	}

	protected onTareasSummaryVisibleChange(visible: boolean): void {
		if (!visible) this.facade.closeTareasSummaryDialog();
	}
}
