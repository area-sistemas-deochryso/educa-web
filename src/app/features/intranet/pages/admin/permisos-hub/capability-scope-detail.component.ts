import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { CapabilityCatalogItem, CapabilityEndpoint, CapabilityScope } from '@core/services';

import { accessLabel } from './capability-access';

interface EndpointGroup {
	method: string;
	endpoints: CapabilityEndpoint[];
}

/** Qué habilita una capability: página y endpoints. No maneja su propia apertura. */
@Component({
	selector: 'app-capability-scope-detail',
	standalone: true,
	templateUrl: './capability-scope-detail.component.html',
	styleUrl: './capability-scope-detail.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CapabilityScopeDetailComponent {
	readonly cap = input.required<CapabilityCatalogItem>();
	readonly scope = input<CapabilityScope | null>(null);

	protected readonly levelLabel = computed(() => accessLabel(this.scope()?.accessLevel ?? this.cap().accessLevel));

	protected readonly groups = computed<EndpointGroup[]>(() => {
		const byMethod = new Map<string, CapabilityEndpoint[]>();
		for (const ep of this.scope()?.endpoints ?? []) {
			const method = ep.method.toUpperCase();
			byMethod.set(method, [...(byMethod.get(method) ?? []), ep]);
		}
		return [...byMethod].map(([method, endpoints]) => ({ method, endpoints }));
	});
}
