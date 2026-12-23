import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { IdentityValueDto } from '../../models/diagnostico-db.models';
import { EduButton, EduProgressBar } from '@edu-ui';

const VISIBLE_BY_DEFAULT = 12;

@Component({
	selector: 'app-identity-values-progress',
	standalone: true,
	imports: [EduButton, EduProgressBar],
	templateUrl: './identity-values-progress.component.html',
	styleUrl: './identity-values-progress.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IdentityValuesProgressComponent {
	readonly columns = input<IdentityValueDto[]>([]);
	readonly loading = input(false);
	readonly error = input<string | null>(null);

	readonly refresh = output<void>();

	readonly showAll = signal(false);

	/** Las más consumidas primero (lo único que importa de esta lista); el resto, bajo demanda. */
	readonly visibleColumns = computed(() => {
		const sorted = [...this.columns()].sort((a, b) => b.percentConsumed - a.percentConsumed);
		return this.showAll() ? sorted : sorted.slice(0, VISIBLE_BY_DEFAULT);
	});
	readonly hiddenCount = computed(() => Math.max(0, this.columns().length - VISIBLE_BY_DEFAULT));

	toggleShowAll(): void {
		this.showAll.update((v) => !v);
	}

	onRefresh(): void {
		this.refresh.emit();
	}

	// * currentValue llega como `long`; el parseo JSON en JS pierde precisión más allá de 2^53, pero un
	// * contador de identity real nunca llega ahí. El máximo SÍ (bigint = 9223372036854775807): el BE lo
	// * manda también como texto exacto y aquí se formatea con BigInt, sin pasar por number.
	formatValue(value: number): string {
		return value.toLocaleString('es-AR');
	}

	formatMax(col: IdentityValueDto): string {
		return col.maxValueText ? BigInt(col.maxValueText).toLocaleString('es-AR') : this.formatValue(col.maxValue);
	}
}
