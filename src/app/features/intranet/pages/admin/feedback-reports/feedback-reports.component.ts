// #region Imports
import { ChangeDetectionStrategy, Component, DestroyRef, computed, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
	REPORTE_ESTADOS,
	REPORTE_TIPO_OPTIONS,
	ReporteEstado,
	ReporteUsuarioListaDto,
} from '@core/services/feedback';
import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ListCardComponent,
	ListDetailComponent,
	PageContainerComponent,
	StickyFilterBarComponent,
} from '@shared/components';
import { CorrelationIdPillComponent } from '@intranet-shared/components';

import { HubContextBannerComponent, readHubContext } from '../hub-context-shared';
import { FeedbackReportsFacade } from './services';
import { buildFeedbackConclusion } from './services/feedback-reports-conclusion';
import {
	estadoLabel,
	estadoTone,
	reportDetailRows,
	reportMeta,
	tipoLabel,
} from './services/feedback-reports-list-view';
import { EduButton, EduConfirmDialog, EduConfirmationService, EduDatePicker, EduDrawer, EduPaginator, EduSelect, EduTag, EduTextarea } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';

// #endregion
// #region Implementation
interface EstadoOption {
	label: string;
	value: ReporteEstado;
}

@Component({
	selector: 'app-feedback-reports',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [DatePipe,
		FormsModule,
		EduTag,
		EduButton,
		EduConfirmDialog,
		EduSelect,
		EduDatePicker,
		EduDrawer,
		EduPaginator,
		EduTextarea,
		CorrelationIdPillComponent,
		PageContainerComponent,
		StickyFilterBarComponent,
		ConclusionBlockComponent,
		ListDetailComponent,
		ListCardComponent,
		DetailPanelComponent,
		EmptyCardComponent,
		HubContextBannerComponent],
	providers: [EduConfirmationService],
	templateUrl: './feedback-reports.component.html',
	styleUrl: './feedback-reports.component.scss',
})
export class FeedbackReportsComponent implements OnInit {
	private readonly facade = inject(FeedbackReportsFacade);
	private readonly confirmationService = inject(EduConfirmationService);
	private readonly route = inject(ActivatedRoute);
	private readonly destroyRef = inject(DestroyRef);

	readonly vm = this.facade.vm;
	readonly tipoOptions = REPORTE_TIPO_OPTIONS;

	readonly estadoOptions: EstadoOption[] = REPORTE_ESTADOS.map((e) => ({
		label: this.estadoLabel(e),
		value: e,
	}));

	// Estado local del formulario de cambio de estado en el drawer
	readonly nuevoEstado = signal<ReporteEstado | null>(null);
	readonly observacionCambio = signal<string>('');

	// #region Lista + detalle
	private readonly narrow = window.matchMedia?.('(max-width: 900px)').matches ?? false;
	readonly selectedId = signal<number | null>(null);
	/** En escritorio siempre hay una fila a la vista; en angosto el detalle se abre al tocarla. */
	readonly selected = computed(() => {
		const items = this.vm().items;
		return items.find((i) => i.id === this.selectedId()) ?? (this.narrow ? null : (items[0] ?? null));
	});
	/** Vacío de verdad: la lista respondió sin filtros ni error y no hay ningún reporte. */
	readonly nothingReceived = computed(() => {
		const { tableReady, loading, error, total, items, searchQuery, filterCorrelationId } = this.vm();
		const filtered = !!(searchQuery || filterCorrelationId) || this.activeFilterCount() > 0;
		return tableReady && !loading && !error && !filtered && total === 0 && items.length === 0;
	});
	readonly moreFiltersOpen = signal(false);
	readonly moreFiltersCount = computed(() => {
		const { filterEstado, filterDesde, filterHasta } = this.vm();
		return [filterEstado, filterDesde, filterHasta].filter(Boolean).length;
	});
	readonly reviewNewLabel = computed(() => (this.vm().estadisticas?.nuevos === 1 ? 'Revisar el nuevo' : 'Revisar los nuevos'));
	readonly reportMeta = reportMeta;
	readonly reportDetailRows = reportDetailRows;
	readonly estadoTone = estadoTone;
	// #endregion

	/** Filtros activos sin contar el buscador (los muestra el botón «Filtros» de la barra compacta). */
	readonly activeFilterCount = computed(() => {
		const { filterTipo, filterEstado, filterDesde, filterHasta } = this.vm();
		return [filterTipo, filterEstado, filterDesde, filterHasta].filter((v) => v !== null && v !== undefined && v !== '').length;
	});
	readonly conclusion = computed(() => {
		const { estadisticas, statsReady, statsFailed } = this.vm();
		return buildFeedbackConclusion(estadisticas, statsReady, statsFailed);
	});
	readonly hubFiltered = signal(false);
	readonly hubFilterMessage = signal('');

	ngOnInit(): void {
		const hubCtx = readHubContext(this.route);
		if (hubCtx.fromHub && hubCtx.level) {
			const estado: ReporteEstado = hubCtx.level === 'critical' ? 'NUEVO' : 'EN_PROGRESO';
			this.facade.setFilterEstado(estado);
			this.hubFiltered.set(true);
			this.hubFilterMessage.set(`Filtrado desde el hub — mostrando reportes ${this.estadoLabel(estado)}`);
		}

		this.route.queryParamMap
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((params) => {
				const correlationId = params.get('correlationId');
				if (correlationId) {
					this.facade.setFilterCorrelationId(correlationId);
					this.facade.loadEstadisticas();
				} else {
					this.facade.loadAll();
				}
			});
	}

	// #region Handlers — Filtros
	onFilterTipoChange(v: string | null): void {
		this.facade.setFilterTipo(v);
	}

	onFilterEstadoChange(v: string | null): void {
		this.facade.setFilterEstado(v);
	}

	onFilterDesdeChange(v: Date | null): void {
		this.facade.setFilterDesde(v);
	}

	onFilterHastaChange(v: Date | null): void {
		this.facade.setFilterHasta(v);
	}

	onClearFilters(): void {
		this.facade.clearFilters();
		this.hubFiltered.set(false);
	}

	clearHubFilter(): void {
		this.onClearFilters();
	}

	onRefresh(): void {
		this.facade.loadAll();
	}

	onSearchChange(term: string): void {
		this.facade.onSearchChange(term);
	}

	onPageChange(event: EduPaginatorPageEvent): void {
		const rows = event.rows ?? this.vm().pageSize;
		this.facade.loadPage((event.page ?? 0) + 1, rows);
	}

	onReviewNew(): void {
		this.facade.setFilterEstado('NUEVO');
	}

	onExportCsv(): void {
		this.facade.exportarCsv();
	}
	// #endregion

	// #region Handlers — Drawer
	onRowClick(item: ReporteUsuarioListaDto): void {
		this.nuevoEstado.set(item.estado);
		this.observacionCambio.set('');
		this.facade.openDetalle(item);
	}

	/** El cambio se confirma en el detalle (admite observación): acá solo llega preseleccionado. */
	onOpenWithStatus(item: ReporteUsuarioListaDto, estado: ReporteEstado): void {
		this.onRowClick(item);
		this.nuevoEstado.set(estado);
	}

	onDrawerVisibleChange(visible: boolean): void {
		if (!visible) {
			this.facade.closeDetalle();
		}
	}

	onGuardarCambioEstado(): void {
		const estado = this.nuevoEstado();
		if (!estado) return;
		const obs = this.observacionCambio().trim();
		this.facade.cambiarEstado(estado, obs || null);
	}

	onDeleteReport(): void {
		const detalle = this.vm().detalle;
		if (!detalle) return;

		const fecha = new Date(detalle.fechaReg).toLocaleString('es-PE');
		const tipo = this.tipoLabel(detalle.tipo);
		const descripcion = detalle.descripcion.length > 100
			? detalle.descripcion.slice(0, 100) + '…'
			: detalle.descripcion;
		const usuario = detalle.usuarioNombre || detalle.usuarioRol || 'Anónimo';

		this.confirmationService.confirm({
			header: 'Confirmar eliminación',
			message: `¿Eliminar el reporte #${detalle.id}?

Fecha: ${fecha}
Tipo: ${tipo}
Usuario: ${usuario}
Estado: ${this.estadoLabel(detalle.estado)}
Descripción: "${descripcion}"

Esta acción es irreversible.`,
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: 'Sí, eliminar',
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-danger',
			accept: () => {
				this.facade.deleteReporte(detalle.id);
			},
		});
	}
	// #endregion

	// #region Helpers visuales
	estadoSeverity(estado: ReporteEstado): 'info' | 'warn' | 'success' | 'danger' | 'secondary' {
		switch (estado) {
			case 'NUEVO':
				return 'info';
			case 'REVISADO':
			case 'EN_PROGRESO':
				return 'warn';
			case 'RESUELTO':
				return 'success';
			case 'DESCARTADO':
				return 'secondary';
			default:
				return 'secondary';
		}
	}

	estadoLabel(estado: ReporteEstado): string {
		return estadoLabel(estado);
	}

	tipoLabel(tipo: string): string {
		return tipoLabel(tipo);
	}
	// #endregion
}
// #endregion
