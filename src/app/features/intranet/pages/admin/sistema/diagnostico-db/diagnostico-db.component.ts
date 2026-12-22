import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';

import { PageHeaderComponent } from '@intranet-shared/components/page-header';

import { ActiveBlockingTableComponent } from './components/active-blocking-table/active-blocking-table.component';
import { IdentityValuesProgressComponent } from './components/identity-values-progress/identity-values-progress.component';
import { IndexFragmentationTableComponent } from './components/index-fragmentation-table/index-fragmentation-table.component';
import { MissingIndexesTableComponent } from './components/missing-indexes-table/missing-indexes-table.component';
import { ResourceStatsChartComponent } from './components/resource-stats-chart/resource-stats-chart.component';
import { StorageGaugesComponent } from './components/storage-gauges/storage-gauges.component';
import { TableSizesTableComponent } from './components/table-sizes-table/table-sizes-table.component';
import { TopQueriesTableComponent } from './components/top-queries-table/top-queries-table.component';
import { UnusedIndexesTableComponent } from './components/unused-indexes-table/unused-indexes-table.component';
import { DiagnosticoDbFacade, type DiagnosticoDbTab } from './services/diagnostico-db.facade';
import { EduTab, EduTabPanel, EduTabs } from '@edu-ui';

@Component({
	selector: 'app-diagnostico-db-page',
	standalone: true,
	imports: [EduTabs, EduTab, EduTabPanel, PageHeaderComponent, ResourceStatsChartComponent, TopQueriesTableComponent, ActiveBlockingTableComponent, StorageGaugesComponent, TableSizesTableComponent, MissingIndexesTableComponent, IndexFragmentationTableComponent, UnusedIndexesTableComponent, IdentityValuesProgressComponent],
	templateUrl: './diagnostico-db.component.html',
	styleUrl: './diagnostico-db.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	providers: [DiagnosticoDbFacade],
})
export class DiagnosticoDbPageComponent {
	private readonly facade = inject(DiagnosticoDbFacade);

	readonly resourceStatsVm = this.facade.resourceStatsVm;
	readonly topQueriesVm = this.facade.topQueriesVm;
	readonly activeBlockingVm = this.facade.activeBlockingVm;
	readonly storageVm = this.facade.storageVm;
	readonly tableSizesVm = this.facade.tableSizesVm;
	readonly missingIndexesVm = this.facade.missingIndexesVm;
	readonly indexFragmentationVm = this.facade.indexFragmentationVm;
	readonly unusedIndexesVm = this.facade.unusedIndexesVm;
	readonly identityValuesVm = this.facade.identityValuesVm;

	readonly activeTab = signal('resource-stats');

	constructor() {
		effect(() => {
			const tab = this.activeTab() as DiagnosticoDbTab;
			untracked(() => this.facade.selectTab(tab));
		});
	}

	onResourceStatsRefresh(): void {
		this.facade.loadResourceStats();
	}

	onTopQueriesRefresh(): void {
		this.facade.loadTopQueries();
	}

	onActiveBlockingRefresh(): void {
		this.facade.loadActiveBlocking();
	}

	onStorageRefresh(): void {
		this.facade.loadStorage();
	}

	onTableSizesRefresh(): void {
		this.facade.loadTableSizes();
	}

	onMissingIndexesRefresh(): void {
		this.facade.loadMissingIndexes();
	}

	onIndexFragmentationRefresh(): void {
		this.facade.loadIndexFragmentation();
	}

	onUnusedIndexesRefresh(): void {
		this.facade.loadUnusedIndexes();
	}

	onIdentityValuesRefresh(): void {
		this.facade.loadIdentityValues();
	}
}
