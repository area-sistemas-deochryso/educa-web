import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ListCardComponent,
	ListDetailComponent,
	PageContainerComponent,
} from '@shared/components';
import {
	SkeletonColumnDef,
	TableSkeletonComponent,
} from '@intranet-shared/components/table-skeleton';

import { RateLimitDetailDrawerComponent } from './components/rate-limit-detail-drawer';
import { RateLimitFiltersComponent } from './components/rate-limit-filters';
import { RateLimitStatsComponent } from './components/rate-limit-stats';
import { HubContextBannerComponent, readHubContext } from '../hub-context-shared';
import { RateLimitEventFiltro, RateLimitEventListaDto } from './models';
import { RateLimitEventsFacade } from './services';
import { buildRateLimitConclusion } from './services/rate-limit-conclusion';
import { eventDetailRows, eventMeta, eventTitle } from './services/rate-limit-list-view';
import { EduMessageService, EduPaginator, EduToast } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';

@Component({
	selector: 'app-rate-limit-events',
	standalone: true,
	imports: [
		EduPaginator,
		EduToast,
		PageContainerComponent,
		ConclusionBlockComponent,
		ListDetailComponent,
		ListCardComponent,
		DetailPanelComponent,
		EmptyCardComponent,
		TableSkeletonComponent,
		RateLimitStatsComponent,
		RateLimitFiltersComponent,
		RateLimitDetailDrawerComponent,
		HubContextBannerComponent],
	providers: [EduMessageService],
	templateUrl: './rate-limit-events.component.html',
	styleUrl: './rate-limit-events.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RateLimitEventsComponent implements OnInit {
	// #region Dependencias
	private readonly facade = inject(RateLimitEventsFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly destroyRef = inject(DestroyRef);
	// #endregion

	// #region Estado
	readonly vm = this.facade.vm;
	readonly conclusion = computed(() => buildRateLimitConclusion(this.vm().stats, this.vm().loadingStats));
	/** Con filtros activos la tabla no es el historial completo, y así se rotula. */
	readonly tableFiltered = computed(() => {
		const f = this.vm().filter;
		return !!(f.dni || f.rol || f.endpoint || f.policy || f.soloRechazados || f.desde || f.hasta || f.correlationId);
	});
	readonly hubFiltered = signal(false);
	readonly hubFilterMessage = signal('');
	// #endregion

	// #region Lista + detalle
	private readonly narrow = window.matchMedia?.('(max-width: 900px)').matches ?? false;
	readonly selectedId = signal<number | null>(null);
	/** En escritorio siempre hay una fila a la vista; en angosto el detalle se abre al tocarla. */
	readonly selected = computed(() => {
		const items = this.vm().items;
		return items.find((i) => i.id === this.selectedId()) ?? (this.narrow ? null : (items[0] ?? null));
	});
	/** Vacío de verdad: sin filtros, sin error y sin ningún evento. */
	readonly nothingRegistered = computed(() => {
		const { error, loading, total, items } = this.vm();
		return !error && !loading && !this.tableFiltered() && total === 0 && items.length === 0;
	});
	readonly showStats = signal(false);
	readonly eventTitle = eventTitle;
	readonly eventMeta = eventMeta;
	readonly eventDetailRows = eventDetailRows;
	// #endregion

	// #region Skeleton
	readonly tableSkeletonColumns: SkeletonColumnDef[] = [
		{ width: '120px', cellType: 'text' },
		{ width: '70px', cellType: 'badge' },
		{ width: 'flex', cellType: 'text' },
		{ width: '100px', cellType: 'badge' },
		{ width: '90px', cellType: 'text' },
		{ width: '110px', cellType: 'badge' },
		{ width: '90px', cellType: 'text' },
		{ width: '90px', cellType: 'badge' },
		{ width: '100px', cellType: 'text' },
		{ width: '140px', cellType: 'text' },
		{ width: '60px', cellType: 'actions' }];
	// #endregion

	// #region Lifecycle
	ngOnInit(): void {
		const hubCtx = readHubContext(this.route);
		if (hubCtx.fromHub && hubCtx.level) {
			this.facade.updateFilter({ soloRechazados: true });
			this.hubFiltered.set(true);
			this.hubFilterMessage.set('Filtrado desde el hub — mostrando solo eventos rechazados');
		}

		this.route.queryParamMap
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((params) => {
				const correlationId = params.get('correlationId');
				if (correlationId) {
					this.facade.updateFilter({ correlationId });
				} else {
					this.facade.loadData();
				}
			});
	}
	// #endregion

	// #region Event handlers
	onRefresh(): void {
		this.facade.refresh();
	}

	onFilterChange(partial: Partial<RateLimitEventFiltro>): void {
		this.facade.updateFilter(partial);
	}

	onPageChange(event: EduPaginatorPageEvent): void {
		const rows = event.rows ?? this.vm().pageSize;
		this.facade.loadPage((event.page ?? 0) + 1, rows);
	}

	onEndpointHistory(item: RateLimitEventListaDto): void {
		this.facade.updateFilter({ endpoint: item.endpoint });
	}

	onShowRejected(): void {
		this.facade.updateFilter({ soloRechazados: true });
	}

	onExportCsv(): void {
		this.facade.exportarCsv();
	}

	onClearFilters(): void {
		this.facade.clearFilters();
		this.hubFiltered.set(false);
	}

	clearHubFilter(): void {
		this.onClearFilters();
	}

	onRowSelected(item: RateLimitEventListaDto): void {
		this.facade.openDetail(item);
	}

	onDrawerVisibleChange(visible: boolean): void {
		if (!visible) {
			this.facade.closeDrawer();
		}
	}
	// #endregion
}
