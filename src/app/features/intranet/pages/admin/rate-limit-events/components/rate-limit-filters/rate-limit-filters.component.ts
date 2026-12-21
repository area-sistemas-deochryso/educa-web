import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { RolService } from '@core/services/roles';

import {
	RATE_LIMIT_POLICIES,
	RateLimitEventFiltro,
	RateLimitPolicy,
} from '../../models';
import { EduDatePicker, EduSelect, EduToggle } from '@edu-ui';

interface SelectOption<T> {
	label: string;
	value: T | null;
}

@Component({
	selector: 'app-rate-limit-filters',
	standalone: true,
	imports: [FormsModule, EduDatePicker, EduSelect, EduToggle],
	templateUrl: './rate-limit-filters.component.html',
	styleUrl: './rate-limit-filters.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RateLimitFiltersComponent {
	// #region Dependencias
	private rolService = inject(RolService);
	// #endregion

	// #region Inputs / Outputs
	readonly filter = input.required<RateLimitEventFiltro>();
	readonly filterChange = output<Partial<RateLimitEventFiltro>>();
	readonly clearFilters = output<void>();
	// #endregion

	// #region Opciones
	readonly rolOptions = computed<SelectOption<string>[]>(() => [
		{ label: 'Todos los roles', value: null },
		...this.rolService.all().map((rol) => ({ label: rol.nombre, value: rol.nombre }))]);

	readonly policyOptions: SelectOption<RateLimitPolicy>[] = [
		{ label: 'Todas', value: null },
		...RATE_LIMIT_POLICIES.map((p) => ({ label: p, value: p }))];
	// #endregion

	// #region Computed / helpers
	readonly endpointSearch = computed(() => this.filter().endpoint ?? '');
	readonly fechaRango = computed<Date[] | null>(() => {
		const { desde, hasta } = this.filter();
		if (!desde && !hasta) return null;
		return [desde ?? null, hasta ?? null].filter((d): d is Date => d !== null);
	});
	// #endregion

	// #region Más filtros
	readonly moreOpen = signal(false);
	/** Filtros activos que quedan escondidos tras «Más filtros». */
	readonly moreCount = computed(() => {
		const { policy, desde, hasta, soloRechazados } = this.filter();
		return [policy, desde || hasta, soloRechazados].filter(Boolean).length;
	});
	// #endregion

	// #region Event handlers
	onEndpointChange(value: string): void {
		this.filterChange.emit({ endpoint: value || undefined });
	}

	onRolChange(value: string | null): void {
		this.filterChange.emit({ rol: value });
	}

	onPolicyChange(value: RateLimitPolicy | null): void {
		this.filterChange.emit({ policy: value });
	}

	onSoloRechazadosChange(value: boolean): void {
		this.filterChange.emit({ soloRechazados: value });
	}

	onFechaRangoChange(value: Date[] | null): void {
		const desde = value?.[0] ?? null;
		const hasta = value?.[1] ?? null;
		this.filterChange.emit({ desde, hasta });
	}

	onClear(): void {
		this.clearFilters.emit();
	}
	// #endregion
}
