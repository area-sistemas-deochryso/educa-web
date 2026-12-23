import { DecimalPipe } from '@angular/common';
import {
	ChangeDetectionStrategy,
	Component,
	input,
	output,
} from '@angular/core';
import { SlowRequestEntry } from '../../models/runtime-health.models';
import { MIN_PERCENTILE_SAMPLES } from '../runtime-health-history/history-chart.helpers';
import { EduButton, EduTable, EduTag, EduTooltip } from '@edu-ui';

/** Por debajo de este volumen por endpoint el percentil depende de una o dos requests. */
const MIN_ENDPOINT_SAMPLES = 5;

@Component({
	selector: 'app-slow-requests-table',
	standalone: true,
	imports: [DecimalPipe, EduButton, EduTable, EduTag, EduTooltip],
	templateUrl: './slow-requests-table.component.html',
	styleUrl: './slow-requests-table.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlowRequestsTableComponent {
	readonly slowRequests = input<SlowRequestEntry[]>([]);
	readonly loading = input(false);

	readonly refresh = output<void>();

	readonly minSamples = MIN_PERCENTILE_SAMPLES;

	getLatencySeverity(p95: number): 'success' | 'warn' | 'danger' {
		if (p95 >= 2000) return 'danger';
		if (p95 >= 500) return 'warn';
		return 'success';
	}

	isLowSample(count: number): boolean {
		return count < MIN_ENDPOINT_SAMPLES;
	}

	onRefresh(): void {
		this.refresh.emit();
	}
}
