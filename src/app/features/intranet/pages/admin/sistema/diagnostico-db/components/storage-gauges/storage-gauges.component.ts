import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { DatabaseFileStatsDto } from '../../models/diagnostico-db.models';
import { DecimalPipe } from '@angular/common';
import { EduButton, EduProgressBar } from '@edu-ui';
@Component({
	selector: 'app-storage-gauges',
	standalone: true,
	imports: [DecimalPipe, EduButton, EduProgressBar],
	templateUrl: './storage-gauges.component.html',
	styleUrl: './storage-gauges.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorageGaugesComponent {
	readonly files = input<DatabaseFileStatsDto[]>([]);
	readonly loading = input(false);
	readonly error = input<string | null>(null);

	readonly refresh = output<void>();

	onRefresh(): void {
		this.refresh.emit();
	}

	/** Archivo que crece solo y no tiene tope real: casi lleno respecto a lo asignado es normal, no una alerta. */
	isGrowable(file: DatabaseFileStatsDto): boolean {
		return file.unlimited === true && file.autoGrow === true;
	}

	getFillColor(fillPercent: number, file?: DatabaseFileStatsDto): string {
		if (file && this.isGrowable(file)) return 'var(--blue-500, #3b82f6)';
		if (fillPercent >= 90) return 'var(--red-500, #ef4444)';
		if (fillPercent >= 75) return 'var(--yellow-500, #eab308)';
		return 'var(--green-500, #22c55e)';
	}
}
