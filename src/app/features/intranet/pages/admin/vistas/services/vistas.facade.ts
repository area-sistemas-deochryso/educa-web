import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import {
	BaseCrudFacade,
	type BaseCrudFacadeConfig,
	type PaginatedResult,
	PermissionsService,
	CapabilityCatalogItem,
} from '@core/services';
import { searchMatchAny } from '@core/helpers';
import { environment } from '@config';

import { groupByModulo, moduloKey } from '../../permisos-hub/permisos-modulo';

import { VistasStore, type CapabilityForm } from './vistas.store';

interface CapabilityStats { total: number; totalModulos: number; modulos: string[] }

@Injectable({ providedIn: 'root' })
export class VistasFacade extends BaseCrudFacade<CapabilityCatalogItem, CapabilityForm, CapabilityStats> {
	private readonly api = inject(PermissionsService);
	protected readonly store = inject(VistasStore);
	protected readonly config: BaseCrudFacadeConfig = {
		tag: 'VistasFacade',
		resourceType: 'capabilities',
		apiUrl: `${environment.apiUrl}/api/admin/capabilities`,
		loadErrorMessage: 'No se pudieron cargar las capabilities',
	};

	readonly vm = this.store.vm;

	constructor() {
		super();
		this.initErrorHandler();
		this.initCrossTabRefetch();
	}

	// #region API calls
	protected fetchItems(): Observable<PaginatedResult<CapabilityCatalogItem>> {
		return this.api.getCapabilityCatalog().pipe(
			map((items) => {
				const term = this.store.searchTerm();
				const modulo = this.store.filterModulo();
				const rutaFilter = this.store.filterRuta();

				let filtered = items;
				if (modulo) {
					filtered = filtered.filter((c) => moduloKey(c.modulo) === modulo);
				}
				if (rutaFilter === 'with') {
					filtered = filtered.filter((c) => !!c.ruta);
				} else if (rutaFilter === 'without') {
					filtered = filtered.filter((c) => !c.ruta);
				}
				if (term) {
					filtered = filtered.filter((c) =>
						searchMatchAny([c.nombre, c.codigo, c.descripcion ?? '', c.ruta ?? ''], term),
					);
				}

				return {
					data: filtered,
					page: 1,
					pageSize: filtered.length || 50,
					total: filtered.length,
				};
			}),
		);
	}

	protected fetchEstadisticas(): Observable<CapabilityStats> {
		return this.api.getCapabilityCatalog().pipe(
			map((items) => {
				const modulos = groupByModulo(items).map((g) => g.key);
				return { total: items.length, totalModulos: modulos.length, modulos };
			}),
		);
	}
	// #endregion

	// #region CRUD commands
	saveCapability(): void {
		const formData = this.store.formData();
		const ruta = this.normalizeRuta(formData.ruta);

		if (this.store.isEditing()) {
			const cap = this.store.selectedItem();
			if (!cap) return;
			const payload = { nombre: formData.nombre, modulo: formData.modulo, descripcion: formData.descripcion, ruta };
			// The server only exposes PATCH for this endpoint; the WAL replays the stored method.
			this.crudOps.walUpdate(cap.id, payload, { ...formData, ruta: ruta ?? '' },
				() => this.api.updateCapability(cap.id, payload),
				{
					method: 'PATCH',
					endpointSuffix: `catalog/${cap.id}`,
					callbacks: {
						onCommit: () => this.silentRefreshAfterCrud(),
						errorLabel: this.getUpdateErrorLabel(),
					},
				},
			);
		} else {
			const payload = { codigo: formData.codigo, nombre: formData.nombre, modulo: formData.modulo, descripcion: formData.descripcion, ruta };
			this.walCreate(payload, () => this.api.createCapability(payload), 'catalog');
		}
	}

	private normalizeRuta(ruta: string): string | undefined {
		const trimmed = ruta.trim();
		if (!trimmed) return undefined;
		return trimmed.startsWith('/') ? trimmed.substring(1) : trimmed;
	}

	delete(cap: CapabilityCatalogItem): void {
		this.walDelete(cap,
			() => this.api.deleteCapability(cap.id),
			{ total: 'total', activos: 'total', inactivos: 'total' },
			`catalog/${cap.id}`,
			'hard',
		);
	}
	// #endregion

	// #region UI commands
	override openEditDialog(cap: CapabilityCatalogItem): void {
		this.store.setSelectedItem(cap);
		this.store.setFormData({ codigo: cap.codigo, nombre: cap.nombre, modulo: cap.modulo, descripcion: cap.descripcion ?? '', ruta: cap.ruta ?? '' });
		this.store.setIsEditing(true);
		this.store.openDialog();
	}

	updateFormField<K extends keyof CapabilityForm>(field: K, value: CapabilityForm[K]): void {
		this.store.updateFormField(field, value);
	}
	// #endregion

	// #region Filtros
	setFilterModulo(modulo: string | null): void {
		this.store.setFilterModulo(modulo);
		this.store.setPage(1);
		this.refreshItemsOnly();
	}

	setFilterRuta(value: 'all' | 'with' | 'without'): void {
		this.store.setFilterRuta(value);
		this.store.setPage(1);
		this.refreshItemsOnly();
	}
	// #endregion

	// #region Error labels
	protected override getCreateErrorLabel(): string { return 'crear la capability'; }
	protected override getUpdateErrorLabel(): string { return 'actualizar la capability'; }
	protected override getDeleteErrorLabel(): string { return 'eliminar la capability'; }
	// #endregion
}
