import { Injectable, signal, computed } from '@angular/core';

import { searchMatchAny } from '@core/helpers';
import { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';
import { buildModuloCapabilities, type ModuloCapabilities } from '../helpers/permisos-modulos.utils';

export type { ModuloCapabilities } from '../helpers/permisos-modulos.utils';

// #region Interfaces
/** Módulo tal como se pinta: capabilities ya filtradas por la búsqueda; contadores sobre el módulo completo. */
export interface VisibleModulo extends ModuloCapabilities {
	/** Posición en `modulosCapabilities` (lo que espera `toggleModuloAt`). */
	index: number;
	allSelected: boolean;
}
// #endregion

@Injectable({ providedIn: 'root' })
export class PermissionsRolesStore {
	// #region Private state
	private readonly _matrixRows = signal<RolCapabilityMatrixRow[]>([]);
	private readonly _catalog = signal<CapabilityCatalogItem[]>([]);
	private readonly _loading = signal(false);
	private readonly _error = signal<string | null>(null);

	private readonly _selectedRow = signal<RolCapabilityMatrixRow | null>(null);
	private readonly _selectedCapIds = signal<number[]>([]);
	private readonly _capBusqueda = signal('');
	// #endregion

	// #region Public readonly
	readonly matrixRows = this._matrixRows.asReadonly();
	readonly catalog = this._catalog.asReadonly();
	readonly loading = this._loading.asReadonly();
	readonly error = this._error.asReadonly();

	readonly selectedRow = this._selectedRow.asReadonly();
	readonly selectedCapIds = this._selectedCapIds.asReadonly();
	readonly capBusqueda = this._capBusqueda.asReadonly();
	// #endregion

	// #region Computed
	/** Módulos del catálogo con lo que el rol seleccionado tiene marcado en la edición en curso. */
	readonly modulosCapabilities = computed(() => buildModuloCapabilities(this._catalog(), this._selectedCapIds()));

	readonly visibleModulos = computed<VisibleModulo[]>(() => {
		const busqueda = this._capBusqueda();
		const selected = new Set(this._selectedCapIds());
		return this.modulosCapabilities()
			.map((modulo, index) => ({
				...modulo,
				index,
				allSelected: modulo.capabilities.every((c) => selected.has(c.id)),
				capabilities: busqueda
					? modulo.capabilities.filter((c) => searchMatchAny([c.nombre, c.codigo, c.descripcion ?? ''], busqueda))
					: modulo.capabilities,
			}))
			.filter((modulo) => modulo.capabilities.length > 0);
	});

	/** Diferencia simétrica entre lo marcado y lo guardado del rol: agregadas + quitadas. */
	readonly dirtyCount = computed(() => {
		const row = this._selectedRow();
		if (!row) return 0;
		const saved = new Set(row.capabilityIds);
		const current = new Set(this._selectedCapIds());
		let diff = 0;
		for (const id of current) if (!saved.has(id)) diff++;
		for (const id of saved) if (!current.has(id)) diff++;
		return diff;
	});

	readonly capsCountLabel = computed(() => {
		const count = this._selectedCapIds().length;
		return `${count} ${count !== 1 ? 'capabilities' : 'capability'} seleccionada${count !== 1 ? 's' : ''}`;
	});
	// #endregion

	// #region ViewModel
	readonly vm = computed(() => ({
		matrixRows: this._matrixRows(),
		catalog: this._catalog(),
		loading: this._loading(),
		error: this._error(),
		selectedRow: this._selectedRow(),
		selectedCapIds: this._selectedCapIds(),
		modulosCapabilities: this.modulosCapabilities(),
		visibleModulos: this.visibleModulos(),
		capBusqueda: this._capBusqueda(),
		dirtyCount: this.dirtyCount(),
		capsCountLabel: this.capsCountLabel(),
	}));
	// #endregion

	// #region Data commands
	setMatrixRows(rows: RolCapabilityMatrixRow[]): void {
		this._matrixRows.set(rows);
		const selected = this._selectedRow();
		if (!selected) return;
		const fresh = rows.find((r) => r.rolId === selected.rolId);
		if (fresh) this._selectedRow.set(fresh);
	}

	setCatalog(catalog: CapabilityCatalogItem[]): void {
		this._catalog.set(catalog);
	}

	setLoading(loading: boolean): void {
		this._loading.set(loading);
	}

	setError(error: string | null): void {
		this._error.set(error);
	}

	clearError(): void {
		this._error.set(null);
	}

	/** Actualiza la fila y, si es el rol en edición, también su base guardada (`dirtyCount` vuelve a 0 tras guardar). */
	updateRowCapabilities(rolId: number, capabilityIds: number[]): void {
		this._matrixRows.update((rows) => rows.map((r) => (r.rolId === rolId ? { ...r, capabilityIds } : r)));
		const selected = this._selectedRow();
		if (selected?.rolId === rolId) this._selectedRow.set({ ...selected, capabilityIds });
	}
	// #endregion

	// #region Form commands
	/** No cambia de rol mientras haya cambios sin guardar. */
	selectRole(row: RolCapabilityMatrixRow): void {
		const current = this._selectedRow();
		if (current && current.rolId !== row.rolId && this.dirtyCount() > 0) return;
		this._selectedRow.set(row);
		this._selectedCapIds.set([...row.capabilityIds]);
	}

	discard(): void {
		const row = this._selectedRow();
		if (row) this._selectedCapIds.set([...row.capabilityIds]);
	}

	setCapBusqueda(term: string): void {
		this._capBusqueda.set(term);
	}

	toggleCapability(capId: number): void {
		const current = this._selectedCapIds();
		this._selectedCapIds.set(current.includes(capId) ? current.filter((id) => id !== capId) : [...current, capId]);
	}

	/** Marca todo el módulo; si ya estaba completo, lo desmarca. Actúa sobre el módulo entero, no sobre lo filtrado. */
	toggleModuloAt(index: number): void {
		const modulo = this.modulosCapabilities()[index];
		if (!modulo) return;

		const moduloIds = modulo.capabilities.map((c) => c.id);
		const current = this._selectedCapIds();
		if (moduloIds.every((id) => current.includes(id))) {
			this._selectedCapIds.set(current.filter((id) => !moduloIds.includes(id)));
		} else {
			this._selectedCapIds.set([...current, ...moduloIds.filter((id) => !current.includes(id))]);
		}
	}
	// #endregion
}
