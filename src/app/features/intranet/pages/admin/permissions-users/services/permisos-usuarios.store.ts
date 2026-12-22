import { Injectable, computed, signal } from '@angular/core';
import { searchMatchAny } from '@core/helpers';
import {
	CapabilityCatalogItem,
	RolCapabilityMatrixRow,
	UsuarioBusqueda,
	UsuarioCapabilityOverview,
} from '@core/services';
import { groupByModulo } from '../../permisos-hub/permisos-modulo';
import type { ModuloCapabilities } from './permisos-usuarios.models';

@Injectable({ providedIn: 'root' })
export class PermissionsUsersStore {
	// #region Private state
	private readonly _catalog = signal<CapabilityCatalogItem[]>([]);
	private readonly _matrixRows = signal<RolCapabilityMatrixRow[]>([]);

	private readonly _loading = signal(false);
	private readonly _error = signal<string | null>(null);

	private readonly _usuariosSugeridos = signal<UsuarioBusqueda[]>([]);
	private readonly _selectedUsuario = signal<UsuarioBusqueda | null>(null);
	private readonly _selectedRolId = signal<number | null>(null);
	private readonly _overview = signal<UsuarioCapabilityOverview | null>(null);

	private readonly _grantIds = signal<number[]>([]);
	private readonly _denyIds = signal<number[]>([]);

	private readonly _capBusqueda = signal('');
	private readonly _soloExcepcion = signal(false);
	// #endregion

	// #region Public readonly
	readonly catalog = this._catalog.asReadonly();
	readonly matrixRows = this._matrixRows.asReadonly();
	readonly loading = this._loading.asReadonly();
	readonly error = this._error.asReadonly();
	readonly usuariosSugeridos = this._usuariosSugeridos.asReadonly();
	readonly selectedUsuario = this._selectedUsuario.asReadonly();
	readonly selectedRolId = this._selectedRolId.asReadonly();
	readonly overview = this._overview.asReadonly();
	readonly grantIds = this._grantIds.asReadonly();
	readonly denyIds = this._denyIds.asReadonly();
	readonly capBusqueda = this._capBusqueda.asReadonly();
	readonly soloExcepcion = this._soloExcepcion.asReadonly();
	// #endregion

	// #region Computed
	readonly roles = computed(() =>
		this._matrixRows().map((r) => ({ label: r.rolNombre, value: r.rolId })),
	);

	readonly moduloCapabilities = computed<ModuloCapabilities[]>(() => {
		const catalog = this._catalog();
		if (!catalog.length) return [];

		return groupByModulo(catalog).map(({ label: nombre, items: caps }) => ({
			nombre,
			capabilities: caps.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre)),
			total: caps.length,
		}));
	});

	/** Módulos con solo las capabilities que pasan búsqueda y filtro de excepciones; sin módulos vacíos. */
	readonly modulosFiltrados = computed<ModuloCapabilities[]>(() => {
		const busqueda = this._capBusqueda();
		const soloExcepcion = this._soloExcepcion();
		const grants = this._grantIds();
		const denies = this._denyIds();

		return this.moduloCapabilities()
			.map((modulo) => {
				const capabilities = modulo.capabilities.filter(
					(c) =>
						(!soloExcepcion || grants.includes(c.id) || denies.includes(c.id)) &&
						(!busqueda || searchMatchAny([c.nombre, c.codigo, c.descripcion ?? ''], busqueda)),
				);
				return { nombre: modulo.nombre, capabilities, total: capabilities.length };
			})
			.filter((modulo) => modulo.total > 0);
	});

	/** Cantidad de capabilities cuyo override difiere de lo guardado en el servidor. */
	readonly pendingChanges = computed(() => {
		const overview = this._overview();
		if (!overview) return 0;
		const changed = new Set<number>();
		const diff = (current: number[], saved: number[]) => {
			for (const id of current) if (!saved.includes(id)) changed.add(id);
			for (const id of saved) if (!current.includes(id)) changed.add(id);
		};
		diff(this._grantIds(), overview.grantIds);
		diff(this._denyIds(), overview.denyIds);
		return changed.size;
	});

	readonly effectiveCaps = computed(() => {
		const overview = this._overview();
		if (!overview) return new Set<number>();
		const effective = new Set(overview.inheritedCapabilityIds);
		for (const id of this._grantIds()) effective.add(id);
		for (const id of this._denyIds()) effective.delete(id);
		return effective;
	});

	readonly overrideSummary = computed(() => ({
		inherited: this._overview()?.inheritedCapabilityIds.length ?? 0,
		grants: this._grantIds().length,
		denies: this._denyIds().length,
		effective: this.effectiveCaps().size,
	}));

	readonly vm = computed(() => ({
		catalog: this._catalog(),
		loading: this._loading(),
		error: this._error(),
		usuariosSugeridos: this._usuariosSugeridos(),
		selectedUsuario: this._selectedUsuario(),
		selectedRolId: this._selectedRolId(),
		overview: this._overview(),
		grantIds: this._grantIds(),
		denyIds: this._denyIds(),
		roles: this.roles(),
		moduloCapabilities: this.moduloCapabilities(),
		capBusqueda: this._capBusqueda(),
		soloExcepcion: this._soloExcepcion(),
		modulosFiltrados: this.modulosFiltrados(),
		pendingChanges: this.pendingChanges(),
		effectiveCaps: this.effectiveCaps(),
		overrideSummary: this.overrideSummary(),
	}));
	// #endregion

	// #region Data commands
	setCatalog(catalog: CapabilityCatalogItem[]): void {
		this._catalog.set(catalog);
	}

	setMatrixRows(rows: RolCapabilityMatrixRow[]): void {
		this._matrixRows.set(rows);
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

	setUsuariosSugeridos(usuarios: UsuarioBusqueda[]): void {
		this._usuariosSugeridos.set(usuarios);
	}

	/** Cambiar de usuario descarta el overview y las ediciones del anterior: nunca deben sobrevivir al nuevo usuario. */
	setSelectedUsuario(usuario: UsuarioBusqueda | null): void {
		if (this._selectedUsuario()?.id !== usuario?.id) this.clearOverrideState();
		this._selectedUsuario.set(usuario);
	}

	/** Cambiar de rol descarta el overview y las ediciones del rol anterior. */
	setSelectedRolId(rolId: number | null): void {
		if (this._selectedRolId() !== rolId) this.clearOverrideState();
		this._selectedRolId.set(rolId);
	}

	setOverview(overview: UsuarioCapabilityOverview | null): void {
		this._overview.set(overview);
		if (overview) {
			this._grantIds.set([...overview.grantIds]);
			this._denyIds.set([...overview.denyIds]);
		} else {
			this._grantIds.set([]);
			this._denyIds.set([]);
		}
	}

	private clearOverrideState(): void {
		this._overview.set(null);
		this._grantIds.set([]);
		this._denyIds.set([]);
	}
	// #endregion

	// #region Filter commands
	setCapBusqueda(term: string): void {
		this._capBusqueda.set(term);
	}

	setSoloExcepcion(value: boolean): void {
		this._soloExcepcion.set(value);
	}
	// #endregion

	// #region Grant/Deny toggle
	toggleGrant(capId: number): void {
		const grants = this._grantIds();
		if (grants.includes(capId)) {
			this._grantIds.set(grants.filter((id) => id !== capId));
		} else {
			this._grantIds.set([...grants, capId]);
			this._denyIds.update((d) => d.filter((id) => id !== capId));
		}
	}

	toggleDeny(capId: number): void {
		const denies = this._denyIds();
		if (denies.includes(capId)) {
			this._denyIds.set(denies.filter((id) => id !== capId));
		} else {
			this._denyIds.set([...denies, capId]);
			this._grantIds.update((g) => g.filter((id) => id !== capId));
		}
	}
	// #endregion

	// #region Override commands
	/** Lleva la capability a "usar lo del rol", "conceder" o "negar" reutilizando la semántica de los toggles. */
	setOverride(capId: number, mode: 'role' | 'grant' | 'deny'): void {
		const granted = this._grantIds().includes(capId);
		const denied = this._denyIds().includes(capId);
		if (mode === 'grant' && !granted) this.toggleGrant(capId);
		else if (mode === 'deny' && !denied) this.toggleDeny(capId);
		else if (mode === 'role') {
			if (granted) this.toggleGrant(capId);
			if (denied) this.toggleDeny(capId);
		}
	}

	/** Descarta las ediciones sin guardar volviendo a lo que tiene el servidor. */
	discardChanges(): void {
		const overview = this._overview();
		if (!overview) return;
		this._grantIds.set([...overview.grantIds]);
		this._denyIds.set([...overview.denyIds]);
	}
	// #endregion

	// #region Reset
	resetSelection(): void {
		this._selectedUsuario.set(null);
		this._selectedRolId.set(null);
		this._overview.set(null);
		this._grantIds.set([]);
		this._denyIds.set([]);
		this._usuariosSugeridos.set([]);
		this._capBusqueda.set('');
		this._soloExcepcion.set(false);
	}
	// #endregion
}
