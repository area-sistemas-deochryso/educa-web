// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { getPersonInitials } from '@core/helpers';
import { EduAvatar, EduButton, EduPaginator, EduSelectButton } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';
import { ErrorStateComponent, injectIsMobile } from '@shared/components';
import { etiquetaConcepto } from '@shared/utils';
import { TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import { QuienesDebenFiltersComponent } from '../quienes-deben/quienes-deben-filters.component';
import { formatSoles } from '../utils/pagos-format.util';
import { ConsistenciaFacade } from './consistencia.facade';
import { ConsistenciaSalonesComponent } from './consistencia-salones.component';
import { ConsistenciaTarjetasComponent } from './consistencia-tarjetas.component';
import type { ConsistenciaVista } from './consistencia.facade';
// #endregion

/** Mismo corte móvil que el resto de «Pagos» (A1-P07): bajo él cada alumno es una tarjeta (A5b-P01). */
const CORTE_TARJETAS = '(max-width: 640px)';

const VISTAS: { value: ConsistenciaVista; label: string }[] = [
	{ value: 'sin-cargo', label: 'Matriculados sin cargo' },
	{ value: 'sin-matricula', label: 'Cargos sin matrícula' },
];

/**
 * Consistencia matrícula ↔ cobro (P123 F5): quién está matriculado y no tiene ningún cargo del año, y de quién hay
 * cargos sin matrícula activa. Solo informa: no bloquea matrícula ni cobro. Acción por fila: abrir el estado de cuenta.
 * Generar el cargo de un alumno suelto no existe en el BE (solo por salón o año): queda para P123 F7.
 */
@Component({
	selector: 'app-consistencia',
	standalone: true,
	imports: [
		FormsModule,
		ConsistenciaSalonesComponent,
		ConsistenciaTarjetasComponent,
		EduAvatar,
		EduButton,
		EduPaginator,
		EduSelectButton,
		ErrorStateComponent,
		QuienesDebenFiltersComponent,
		RouterLink,
		TableSkeletonComponent,
	],
	providers: [ConsistenciaFacade],
	templateUrl: './consistencia.component.html',
	styleUrl: './consistencia.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsistenciaComponent implements OnInit {
	protected readonly facade = inject(ConsistenciaFacade);

	protected readonly vistas = VISTAS;
	protected readonly esMovil = injectIsMobile(CORTE_TARJETAS);
	protected readonly soles = formatSoles;

	/** «—» mientras esa lista no se abrió: la cifra se carga al abrir su pestaña. */
	protected cifra(valor: number | null): string {
		return valor === null ? '—' : String(valor);
	}

	protected readonly nombreConcepto = etiquetaConcepto;
	protected readonly iniciales = getPersonInitials;

	/** Recarga con datos ya en pantalla (la primera carga tiene su esqueleto): se dice y no se actúa sobre filas viejas. */
	protected readonly actualizando = computed(() => this.facade.loading() && !!this.facade.cargada() && !this.facade.error());

	/** La respuesta vigente llegó sin filas: «Descargar Excel» queda deshabilitado y se explica. */
	protected readonly sinContenido = computed(
		() => !this.facade.loading() && !this.facade.error() && !!this.facade.cargada() && this.facade.total() === 0,
	);

	protected readonly skeletonColumns: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text' },
		{ width: '160px', cellType: 'text' },
		{ width: '220px', cellType: 'text' },
	];

	/** «Sin cargo» sin búsqueda se ve por salón; al buscar un nombre, en lista. */
	protected readonly agrupada = computed(() => this.facade.vista() === 'sin-cargo' && this.facade.buscar().trim() === '');
	protected readonly salonesAgrupados = computed(() => {
		const elegido = this.facade.salonId();
		return (this.facade.sinCargo()?.salones ?? []).filter((s) => elegido === null || s.salonId === elegido);
	});

	ngOnInit(): void {
		this.facade.reload();
	}

	protected onVista(vista: ConsistenciaVista): void {
		this.facade.setVista(vista);
	}

	/** «Quitar filtros»: limpia búsqueda y salón y devuelve el foco al buscador, porque el botón desaparece al cargar. */
	protected quitarFiltros(filtros: QuienesDebenFiltersComponent): void {
		this.facade.limpiarFiltros();
		filtros.focusBuscar();
	}

	protected onPage(event: EduPaginatorPageEvent): void {
		this.facade.setPage(Math.floor(event.first / event.rows) + 1, event.rows);
	}
}
