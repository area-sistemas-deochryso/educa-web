import { DestroyRef, Injectable, computed, inject } from '@angular/core';

import { createLoader, facadeErrorHandler } from '@core/helpers';
import { WalCrossTabRefetchService } from '@core/services';
import { ErrorHandlerService } from '@core/services/error';
import { DomainPauseMotivo, EmailDomainPauseFiltroEstado } from '@data/models';

import { EmailDomainPauseService } from './email-domain-pause.service';
import { EmailDomainPauseStore } from './email-domain-pause.store';

@Injectable({ providedIn: 'root' })
export class EmailDomainPauseDataFacade {
	private readonly api = inject(EmailDomainPauseService);
	private readonly store = inject(EmailDomainPauseStore);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly loader = createLoader({
		tag: 'EmailDomainPauseDataFacade',
		destroyRef: this.destroyRef,
		errHandler: facadeErrorHandler({ tag: 'EmailDomainPauseDataFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this.store.setLoading(loading),
	});

	constructor() {
		this.crossTabRefetch.subscribe({
			resourceType: 'email-domain-pause',
			refetchItems: () => this.loadData(),
			destroyRef: this.destroyRef,
		});
	}

	readonly vm = computed(() => ({
		items: this.filteredItems(),
		allItems: this.store.items(),
		loading: this.store.loading(),
		tableReady: this.store.tableReady(),
		failed: !!this.store.error(),
		searchTerm: this.store.searchTerm(),
		filterMotivo: this.store.filterMotivo(),
		filterEstado: this.store.filterEstadoPausa(),
		hasActiveFilters: this.store.hasActiveFilters(),
		activeCount: this.store.activeCount(),
		estadisticas: this.store.estadisticas(),
		dialogVisible: this.store.dialogVisible(),
		formData: this.store.formData(),
	}));

	// Filtrado client-side (≤ 50 filas)
	private readonly filteredItems = computed(() => {
		const term = this.store.searchTerm().toLowerCase();
		const motivo = this.store.filterMotivo();
		const estado = this.store.filterEstadoPausa();
		return this.store.items().filter((i) => {
			if (estado === 'activa' && !i.estado) return false;
			if (estado === 'liberada' && i.estado) return false;
			if (motivo && i.motivo !== motivo) return false;
			if (term && !i.dominio.toLowerCase().includes(term)) return false;
			return true;
		});
	});

	loadData(): void {
		if (this.store.loading()) return;

		this.store.clearError();

		this.loader.run(this.api.getActivas(false), {
			action: 'cargar listado',
			onData: (items) => {
				this.store.setItems(items);
				const total = items.length;
				const activas = items.filter((i) => i.estado).length;
				this.store.setEstadisticas({
					total,
					activas,
					liberadas: Math.max(0, total - activas),
				});
				this.store.setTableReady(true);
			},
			onError: () => {
				this.store.setError('No se pudieron cargar las pausas.');
				this.store.setTableReady(true);
			},
			notify: false,
		});
	}

	refresh(): void {
		this.loadData();
	}

	onSearchChange(term: string): void {
		this.store.setSearchTerm(term);
	}

	onFilterMotivoChange(motivo: DomainPauseMotivo | null): void {
		this.store.setFilterMotivo(motivo);
	}

	onFilterEstadoChange(estado: EmailDomainPauseFiltroEstado | null): void {
		this.store.setFilterEstadoPausa(estado);
	}

	clearFiltros(): void {
		this.store.clearFiltros();
		this.loadData();
	}

	updateFormDominio(value: string): void {
		this.store.updateFormField('dominio', value);
	}

	updateFormDuration(value: 1 | 6 | 12 | 24): void {
		this.store.updateFormField('durationHours', value);
	}

	updateFormObservacion(value: string): void {
		this.store.updateFormField('observacion', value);
	}
}
