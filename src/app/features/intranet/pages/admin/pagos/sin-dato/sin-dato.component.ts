// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { getPersonInitials } from '@core/helpers';
import { EduAvatar, EduButton, EduPaginator } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';
import { ErrorStateComponent, injectIsMobile } from '@shared/components';
import { TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import type { SinDatoFila } from '@data/models';
import { QuienesDebenFiltersComponent } from '../quienes-deben/quienes-deben-filters.component';
import { DESENLACES } from '../utils/carga-inicial.logic';
import { formatSoles } from '../utils/pagos-format.util';
import { ConfirmarAlumnoDialogComponent } from './confirmar-alumno-dialog.component';
import { ConfirmarLoteDialogComponent } from './confirmar-lote-dialog.component';
import { resumirDetalle } from './sin-dato.logic';
import { SinDatoDetalleComponent } from './sin-dato-detalle.component';
import { SinDatoFacade } from './sin-dato.facade';
import { SinDatoTarjetasComponent } from './sin-dato-tarjetas.component';
// #endregion

/** Mismo corte móvil que el resto de «Pagos» (A1-P07): bajo él cada alumno es una tarjeta (A5a-P01). */
const CORTE_TARJETAS = '(max-width: 640px)';

/**
 * «Cargos por confirmar» (ruta `sin-dato`): cargos cuya deuda el colegio aún no confirmó, agrupados por alumno (INV-PG14).
 * Nunca muestran saldo ni recargo y no admiten pagos hasta confirmarse. Refleja hoy; no tiene fecha de corte.
 */
@Component({
	selector: 'app-sin-dato',
	standalone: true,
	imports: [
		ConfirmarAlumnoDialogComponent,
		ConfirmarLoteDialogComponent,
		EduAvatar,
		EduButton,
		EduPaginator,
		ErrorStateComponent,
		QuienesDebenFiltersComponent,
		RouterLink,
		SinDatoDetalleComponent,
		SinDatoTarjetasComponent,
		TableSkeletonComponent,
	],
	providers: [SinDatoFacade],
	templateUrl: './sin-dato.component.html',
	styleUrl: './sin-dato.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SinDatoComponent implements OnInit {
	protected readonly facade = inject(SinDatoFacade);
	private readonly route = inject(ActivatedRoute);

	private readonly dialogoLote = viewChild.required(ConfirmarLoteDialogComponent);

	protected readonly esMovil = injectIsMobile(CORTE_TARJETAS);
	protected readonly iniciales = getPersonInitials;
	/** Las dos salidas de «Confirmar…», con las mismas frases del diálogo. */
	protected readonly desenlaces = DESENLACES;

	private readonly dialogoAlumno = viewChild.required(ConfirmarAlumnoDialogComponent);
	/** Alumno con el detalle desplegado; solo uno a la vez. */
	protected readonly abierta = signal<number | null>(null);

	protected totalBase(fila: SinDatoFila): string {
		return formatSoles(resumirDetalle(fila.detalle).totalBase);
	}

	protected alternar(estudianteId: number): void {
		this.abierta.update((actual) => (actual === estudianteId ? null : estudianteId));
	}

	/** Las filas «sin dato» son del año de la foto que devuelve el servidor. */
	protected abrirConfirmarAlumno(fila: SinDatoFila): void {
		const anio = Number(this.facade.data()?.fecha.slice(0, 4));
		if (anio) this.dialogoAlumno().open(fila, anio);
	}

	/** Recarga con datos ya en pantalla (la primera carga tiene su esqueleto): se dice y no se actúa sobre filas viejas. */
	protected readonly actualizando = computed(() => this.facade.loading() && !!this.facade.data() && !this.facade.error());

	protected readonly skeletonColumns: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text' },
		{ width: '140px', cellType: 'text' },
		{ width: '90px', cellType: 'text' },
		{ width: 'flex', cellType: 'text-subtitle' },
		{ width: '130px', cellType: 'text' },
	];

	/**
	 * `?buscar=` llega desde el aviso del estado de cuenta («Confirmar los de <alumno>»): la lista abre ya filtrada
	 * por ese nombre. La lista filtra por texto, no por id, así que un homónimo exacto aparecería también.
	 */
	ngOnInit(): void {
		const buscar = this.route.snapshot.queryParamMap.get('buscar')?.trim();
		if (buscar) this.facade.buscar.set(buscar);
		this.facade.reload();
	}

	/** El diálogo parte del salón que la lista ya tiene filtrado (A5a-P03); sin salón filtrado, igual que siempre. */
	protected abrirConfirmarLote(): void {
		this.dialogoLote().open(this.facade.salonId());
	}

	protected onLoteCerrado(huboCambios: boolean): void {
		if (huboCambios) this.facade.reload();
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
