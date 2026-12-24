// #region Imports
import {
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	computed,
	effect,
	inject,
	input,
	output,
	untracked,
	viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { ErrorStateComponent } from '@shared/components';
import { TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import { EduButton } from '@edu-ui';
import { formatSoles } from '../utils/pagos-format.util';
import { QuienesDebenFacade } from './quienes-deben.facade';
import { QuienesDebenFiltersComponent } from './quienes-deben-filters.component';
import { QuienesDebenTableComponent } from './quienes-deben-table.component';
// #endregion

/**
 * «¿Quiénes deben?»: lista paginada (servidor) de alumnos con deuda vencida a la fecha de la foto del panel.
 * Los totales son del conjunto filtrado completo, no de la página visible.
 */
@Component({
	selector: 'app-quienes-deben',
	standalone: true,
	imports: [
		EduButton,
		RouterLink,
		ErrorStateComponent,
		TableSkeletonComponent,
		QuienesDebenFiltersComponent,
		QuienesDebenTableComponent,
	],
	providers: [QuienesDebenFacade],
	templateUrl: './quienes-deben.component.html',
	styleUrl: './quienes-deben.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuienesDebenComponent {
	/** Fecha de la foto del panel (`YYYY-MM-DD`); `null` = hoy. */
	readonly fecha = input<string | null>(null);
	/** Oculta el h2 interno cuando el título ya lo pone el encabezado de la pantalla que lo hospeda. */
	readonly ocultarTitulo = input(false);
	/**
	 * Modo compacto de vista previa (Panel): muestra solo las primeras `limite` filas con Alumno, Salón, Deuda y
	 * «Registrar pago», sin filtros, totales, exportar ni paginador. `null` = lista completa.
	 */
	readonly limite = input<number | null>(null);
	/** Total de alumnos que deben a la fecha (conjunto completo, no solo las filas visibles); `null` mientras carga. */
	readonly totalAlumnosChange = output<number | null>();

	protected readonly facade = inject(QuienesDebenFacade);
	private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
	protected readonly soles = formatSoles;
	protected readonly compacto = computed(() => this.limite() !== null);

	protected readonly skeletonColumns: SkeletonColumnDef[] = [
		{ width: '40px', cellType: 'text' },
		{ width: 'flex', cellType: 'text' },
		{ width: '120px', cellType: 'text' },
		{ width: '110px', cellType: 'badge' },
		{ width: '90px', cellType: 'text' },
		{ width: '90px', cellType: 'text' },
		{ width: '110px', cellType: 'text' },
		{ width: '130px', cellType: 'text-subtitle' },
	];

	protected readonly skeletonColumnsCompacto: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text' },
		{ width: '120px', cellType: 'text' },
		{ width: '90px', cellType: 'text' },
		{ width: '130px', cellType: 'text-subtitle' },
	];

	constructor() {
		effect(() => {
			const fecha = this.fecha();
			const limite = this.limite();
			untracked(() => {
				// El tamaño de página se fija antes de consultar: la vista previa pide solo `limite` filas.
				if (limite !== null) this.facade.pageSize.set(limite);
				this.facade.setFecha(fecha);
			});
		});

		effect(() => {
			const totales = this.facade.totales();
			this.totalAlumnosChange.emit(totales?.alumnos ?? null);
		});
	}

	/** Lleva el foco al encabezado de la lista: lo usa el salto «Ir a ¿Quiénes deben?» del panel en móvil (A3-P05). */
	focusTitulo(): void {
		this.titulo()?.nativeElement.focus({ preventScroll: true });
	}

	/** «Quitar filtros»: limpia búsqueda y salón y devuelve el foco al buscador, porque el botón desaparece al cargar. */
	protected quitarFiltros(filtros: QuienesDebenFiltersComponent): void {
		this.facade.limpiarFiltros();
		filtros.focusBuscar();
	}
}
