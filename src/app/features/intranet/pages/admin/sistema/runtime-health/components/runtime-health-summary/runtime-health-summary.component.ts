import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { RuntimeHealthAlert, RuntimeHealthSnapshot } from '../../models/runtime-health.models';

import { buildSummaryKpis } from './runtime-health-summary.logic';

/** Franja de KPIs siempre visible sobre las pestañas: el estado de un vistazo, sin abrir Snapshot. */
@Component({
	selector: 'app-runtime-health-summary',
	standalone: true,
	templateUrl: './runtime-health-summary.component.html',
	styleUrl: './runtime-health-summary.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RuntimeHealthSummaryComponent {
	readonly snapshot = input<RuntimeHealthSnapshot | null>(null);
	readonly alerts = input<RuntimeHealthAlert[]>([]);

	readonly kpis = computed(() => buildSummaryKpis(this.snapshot(), this.alerts()));
}
