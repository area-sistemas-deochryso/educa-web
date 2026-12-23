import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IndexFragmentationDto, IndexFragmentationRecommendation } from '../../models/diagnostico-db.models';
import { EduButton, EduTable } from '@edu-ui';

const HIGH_FRAGMENTATION_THRESHOLD = 50;

@Component({
	selector: 'app-index-fragmentation-table',
	standalone: true,
	imports: [DecimalPipe, EduButton, EduTable],
	templateUrl: './index-fragmentation-table.component.html',
	styleUrl: './index-fragmentation-table.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IndexFragmentationTableComponent {
	readonly indexes = input<IndexFragmentationDto[]>([]);
	readonly loading = input(false);
	readonly error = input<string | null>(null);

	readonly refresh = output<void>();

	onRefresh(): void {
		this.refresh.emit();
	}

	recommendationLabel(recommendation: IndexFragmentationRecommendation | undefined): string {
		if (recommendation === 'REBUILD') return 'Reconstruir';
		if (recommendation === 'REORGANIZE') return 'Reorganizar';
		return '—';
	}

	isHighlyFragmented(fragmentationPercent: number): boolean {
		return fragmentationPercent > HIGH_FRAGMENTATION_THRESHOLD;
	}
}
