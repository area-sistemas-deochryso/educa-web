import { escapeCsvCell } from '@core/helpers';
import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	OnInit,
	computed,
	inject,
	signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DecimalPipe, formatDate } from '@angular/common';

import { DeferEventTipo } from '@data/models';
import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ListCardComponent,
	ListDetailComponent,
	PageContainerComponent,
	type ChipTone,
	type DetailRow,
} from '@shared/components';
import { UiMappingService } from '@intranet-shared/services';
import { MiniSparklineComponent, TableSkeletonComponent, type SkeletonColumnDef } from '@intranet-shared/components';

import {
	HubContextBannerComponent,
	readHubContext,
} from '@features/intranet/pages/admin/hub-context-shared';
import { EmailDeferEventDataFacade } from '../../services';
import { trendSummary, TrendSummary } from '../../utils/trend-summary';
import { buildDeferEventsConclusion } from './defer-events.conclusion';
import { DomainBlockedAlertBannerComponent } from '../domain-blocked-alert-banner/domain-blocked-alert-banner.component';
import {
	EduDatePicker,
	EduInputText,
	EduPaginator,
	EduSelect,
} from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';

const PAGE_SIZE = 25;

@Component({
	selector: 'app-defer-events-tab',
	standalone: true,
	imports: [
		ConclusionBlockComponent,
		DetailPanelComponent,
		EmptyCardComponent,
		ListCardComponent,
		ListDetailComponent,
		PageContainerComponent,
		TableSkeletonComponent,
		DecimalPipe,
		FormsModule,
		RouterLink,
		EduDatePicker,
		EduInputText,
		EduPaginator,
		EduSelect,
		MiniSparklineComponent,
		DomainBlockedAlertBannerComponent,
		HubContextBannerComponent,
	],
	templateUrl: './defer-events-tab.component.html',
	styleUrl: './defer-events-tab.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeferEventsTabComponent implements OnInit {
	private readonly dataFacade = inject(EmailDeferEventDataFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly destroyRef = inject(DestroyRef);

	readonly uiMapping = inject(UiMappingService);
	readonly pageSize = PAGE_SIZE;
	readonly vm = this.dataFacade.vm;

	readonly trendNumbers = computed(() => this.vm().trend.map((t) => t.count));
	readonly trendSummaryValue = computed<TrendSummary>(() => trendSummary(this.trendNumbers()));
	readonly trendTotal = computed(() => this.trendNumbers().reduce((a, b) => a + b, 0));
	readonly hasTrend = computed(() => this.vm().trend.length > 0);

	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildDeferEventsConclusion({
			events: vm.events,
			total: vm.total,
			loaded: vm.loaded,
			loading: vm.loading,
			failed: vm.failed,
			filterDesde: vm.filterDesde,
			filterHasta: vm.filterHasta,
			hasOtherFilters: !!(vm.filterTipo || vm.filterDominio),
		});
	});

	// #region Lista y detalle
	readonly skeletonColumns: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text-subtitle' },
		{ width: '90px', cellType: 'badge' }];
	/** Evento elegido; en dos columnas el más grave de la página se muestra de entrada. */
	readonly selectedId = signal<number | null>(null);
	private readonly narrow = window.matchMedia?.('(max-width: 900px)').matches ?? false;
	readonly selected = computed(() => {
		const events = this.vm().events;
		const chosen = events.find((e) => e.id === this.selectedId());
		if (chosen || this.narrow) return chosen ?? null;
		return events.find((e) => e.id === this.conclusion().worstId) ?? events[0] ?? null;
	});

	/** Historial del destinatario del evento más grave. */
	readonly historyLink = computed(() => {
		const { worstId } = this.conclusion();
		const recipient = this.vm().events.find((e) => e.id === worstId)?.destinatario;
		return recipient ? `/intranet/admin/monitoreo/correos/persona/${recipient}` : null;
	});

	/** Primero los retrasos del mismo destinatario (de la página), luego los datos del elegido. */
	readonly detailRows = computed<DetailRow[]>(() => {
		const event = this.selected();
		if (!event) return [];
		const related = event.destinatario
			? this.vm().events.filter((e) => e.destinatario === event.destinatario)
			: [event];
		const rows: DetailRow[] = [];
		for (const item of [...related].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
			let label = this.dateOf(item.fecha);
			// El panel distingue las filas por su rótulo.
			while (rows.some((row) => row.label === label)) label += ' ';
			rows.push({ label, value: this.uiMapping.getDeferEventTipoLabel(item.tipo) });
		}
		if (event.dominio) rows.push({ label: 'Dominio', value: event.dominio });
		if (event.statusCode) rows.push({ label: 'Código', value: event.statusCode });
		if (event.diagnosticCode) rows.push({ label: 'Diagnóstico', value: event.diagnosticCode });
		return rows;
	});

	dateOf(value: string): string {
		return formatDate(value, 'dd/MM HH:mm', 'en-US');
	}

	chipOf(tipo: DeferEventTipo): string {
		if (tipo === 'WARNING_DELAYED_72H') return '72 h';
		if (tipo === 'WARNING_DELAYED_24H') return '24 h';
		return this.uiMapping.getDeferEventTipoLabel(tipo);
	}

	toneOf(tipo: DeferEventTipo): ChipTone {
		if (tipo === 'WARNING_DELAYED_72H' || tipo === 'DOMAIN_BLOCKED') return 'critical';
		return tipo === 'WARNING_DELAYED_24H' ? 'warn' : 'neutral';
	}

	readonly hasFilters = computed(() => {
		const vm = this.vm();
		return !!(vm.filterTipo || vm.filterDominio || vm.filterDesde || vm.filterHasta);
	});
	private readonly datesRequested = signal(false);
	/** Un filtro de fecha aplicado (hub, enlace) nunca queda escondido. */
	readonly showDates = computed(() => this.datesRequested() || !!this.vm().filterDesde || !!this.vm().filterHasta);

	toggleDates(): void {
		this.datesRequested.update((open) => !open);
	}
	// #endregion

	readonly hubFiltered = signal(false);
	readonly hubFilterMessage = signal('');

	ngOnInit(): void {
		const hubCtx = readHubContext(this.route);
		if (hubCtx.fromHub && hubCtx.level) {
			const today = new Date();
			today.setHours(0, 0, 0, 0);
			this.dataFacade.onFilterDesdeChange(today);
			this.hubFiltered.set(true);
			this.hubFilterMessage.set('Filtrado desde el hub — mostrando eventos de hoy');
		}

		this.dataFacade.loadCatalogoTipos();
		this.dataFacade.loadTrend();

		// Cross-link from defer-fail widget: ?desde=hoy&tipo=<tipo>
		this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
			const desde = params.get('desde');
			const tipo = params.get('tipo');
			if (desde === 'hoy') {
				const today = new Date();
				today.setHours(0, 0, 0, 0);
				this.dataFacade.onFilterDesdeChange(today);
			}
			if (tipo) {
				// String libre — el BE valida; si es desconocido, devuelve tabla vacía.
				this.dataFacade.onFilterTipoChange(tipo);
			}
			this.dataFacade.loadData();
		});
	}

	onTipoChange(value: DeferEventTipo | null): void {
		this.dataFacade.onFilterTipoChange(value);
	}

	onDominioChange(value: string): void {
		this.dataFacade.onFilterDominioChange(value);
	}

	onDominioApply(): void {
		this.dataFacade.onFilterDominioApply();
	}

	onDesdeChange(value: Date | null): void {
		this.dataFacade.onFilterDesdeChange(value);
	}

	onHastaChange(value: Date | null): void {
		this.dataFacade.onFilterHastaChange(value);
	}

	onClearFilters(): void {
		this.dataFacade.clearFiltros();
		this.hubFiltered.set(false);
	}

	clearHubFilter(): void {
		this.onClearFilters();
	}

	onRefresh(): void {
		this.dataFacade.refresh();
	}

	onPageChange(event: EduPaginatorPageEvent): void {
		const first = event.first ?? 0;
		const newPage = Math.floor(first / PAGE_SIZE) + 1;
		if (newPage === this.vm().page) return;
		this.dataFacade.loadPage(newPage);
	}

	onExportCsv(): void {
		const rows = [
			[
				'id',
				'fecha',
				'tipo',
				'destinatario',
				'dominio',
				'statusCode',
				'diagnosticCode',
				'emailOutboxId',
				'correlationId',
			].join(','),
			...this.vm().events.map((e) =>
				[
					e.id,
					e.fecha,
					e.tipo,
					e.destinatario ?? '',
					e.dominio ?? '',
					e.statusCode ?? '',
					(e.diagnosticCode ?? '').replace(/[\r\n]/g, ' '),
					e.emailOutboxId ?? '',
					e.correlationId ?? '',
				]
					.map((v) => escapeCsvCell(v, { alwaysQuote: true }))
					.join(','),
			),
		];
		const csv = rows.join('\n');
		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `defer-events-${Date.now()}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	}
}
