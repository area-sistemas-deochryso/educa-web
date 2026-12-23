import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { periodoActual, filtrarPorPeriodoAcademico } from '@shared/models';
import { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';
import { EduInputText, EduPopover } from '@edu-ui';
import { SalonPickerComponent } from '../salon-picker/salon-picker.component';
import { PERSONAL_ROLES, RoleTab, ROLE_TAB_CONFIG, UsuariosEstadisticas } from '../../models';

export type UsuariosSortKey = 'nombre-asc' | 'nombre-desc' | 'reciente' | 'rol';

/** Cómo se traduce cada orden elegido al par que entiende el servidor. */
export const USUARIOS_SORT: Record<UsuariosSortKey, { field: string; order: 'asc' | 'desc' }> = {
	'nombre-asc': { field: 'nombreCompleto', order: 'asc' },
	'nombre-desc': { field: 'nombreCompleto', order: 'desc' },
	reciente: { field: 'fechaRegistro', order: 'desc' },
	rol: { field: 'rol', order: 'asc' },
};

interface ChipView {
	key: string;
	label: string;
	icon: string;
	count: number | null;
	active: boolean;
}

const TAB_ICONS: Record<string, string> = {
	todos: 'pi pi-users',
	estudiantes: 'pi pi-graduation-cap',
	profesores: 'pi pi-book',
	admin: 'pi pi-briefcase',
};

const CARGO_ICONS: Record<string, string> = {
	'': 'pi pi-users',
	Director: 'pi pi-star',
	'Asistente Administrativo': 'pi pi-clipboard',
	Promotor: 'pi pi-megaphone',
	'Coordinador Académico': 'pi pi-sitemap',
};

const SORT_ICONS: Record<UsuariosSortKey, string> = {
	'nombre-asc': 'pi pi-sort-alpha-down',
	'nombre-desc': 'pi pi-sort-alpha-up',
	reciente: 'pi pi-clock',
	rol: 'pi pi-id-card',
};

/**
 * Filtros del directorio como chips con conteo: tipo de persona (y cargo en «Personal»), estado, salón,
 * orden y buscador. Presentacional: cada cambio sale como evento y la página decide qué recargar.
 */
@Component({
	selector: 'app-users-filters',
	standalone: true,
	imports: [FormsModule, EduInputText, EduPopover, SalonPickerComponent],
	templateUrl: './usuarios-filters.component.html',
	styleUrl: './usuarios-filters.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersFiltersComponent {
	readonly estadisticas = input<UsuariosEstadisticas | null>(null);
	readonly activeTab = input<RoleTab>(null);
	/** Cargo elegido dentro de «Personal» (un solo rol del servidor). */
	readonly filterRol = input<string | null>(null);
	readonly searchTerm = input.required<string>();
	readonly filterEstado = input.required<boolean | null>();
	readonly filterSalonId = input.required<number | null>();
	readonly filterSinCorreoApoderado = input<boolean>(false);
	readonly salones = input.required<SalonListDto[]>();
	readonly sortKey = input<UsuariosSortKey>('nombre-asc');

	readonly tabChange = output<RoleTab>();
	readonly cargoChange = output<string | null>();
	readonly searchChange = output<string>();
	readonly estadoChange = output<boolean | null>();
	readonly salonChange = output<number | null>();
	readonly sinCorreoApoderadoChange = output<boolean>();
	readonly sortChange = output<UsuariosSortKey>();
	readonly clearFilters = output<void>();

	private readonly periodo = periodoActual();

	readonly sortOptions: { label: string; value: UsuariosSortKey }[] = [
		{ label: 'Nombre A–Z', value: 'nombre-asc' },
		{ label: 'Nombre Z–A', value: 'nombre-desc' },
		{ label: 'Más recientes', value: 'reciente' },
		{ label: 'Por rol', value: 'rol' },
	];

	readonly tabChips = computed<ChipView[]>(() => {
		const s = this.estadisticas();
		const counts: Record<string, number | null> = {
			todos: s?.totalUsuarios ?? null,
			estudiantes: s?.totalEstudiantes ?? null,
			profesores: s?.totalProfesores ?? null,
			admin: s ? s.totalDirectores + s.totalAsistentesAdministrativos + s.totalPromotores + s.totalCoordinadoresAcademicos : null,
		};
		return ROLE_TAB_CONFIG.map((tab) => ({
			key: tab.key ?? 'todos',
			label: tab.label,
			icon: TAB_ICONS[tab.key ?? 'todos'] ?? 'pi pi-user',
			count: counts[tab.key ?? 'todos'],
			active: this.activeTab() === tab.key,
		}));
	});

	readonly cargoChips = computed<ChipView[]>(() => {
		const s = this.estadisticas();
		const rol = this.filterRol();
		return [
			{ key: '', label: 'Todo el personal', icon: CARGO_ICONS[''], count: null, active: rol === null },
			...PERSONAL_ROLES.map((cargo) => ({
				key: cargo.rol,
				label: cargo.label,
				icon: CARGO_ICONS[cargo.rol] ?? 'pi pi-user',
				count: s ? s[cargo.statKey] : null,
				active: rol === cargo.rol,
			})),
		];
	});

	readonly estadoChips = computed<ChipView[]>(() => {
		const s = this.estadisticas();
		const estado = this.filterEstado();
		return [
			{ key: 'todos', label: 'Todos', icon: 'pi pi-list', count: null, active: estado === null },
			{ key: 'activos', label: 'Activos', icon: 'pi pi-check-circle', count: s?.usuariosActivos ?? null, active: estado === true },
			{ key: 'inactivos', label: 'Inactivos', icon: 'pi pi-ban', count: s?.usuariosInactivos ?? null, active: estado === false },
		];
	});

	readonly showSalonFilter = computed(() => this.activeTab() !== 'admin');
	readonly showCargos = computed(() => this.activeTab() === 'admin');
	readonly showContactFilter = computed(() => this.activeTab() === 'estudiantes');

	/** Salones del período académico actual (la lista que ofrece el selector jerárquico). */
	readonly salonesPeriodo = computed(() => filtrarPorPeriodoAcademico(this.salones(), this.periodo, (s) => s.seccion));

	readonly sortLabel = computed(() => this.sortOptions.find((o) => o.value === this.sortKey())?.label ?? 'Orden');
	readonly sortIcon = computed(() => SORT_ICONS[this.sortKey()]);
	protected readonly sortIcons = SORT_ICONS;

	onSortPick(key: UsuariosSortKey, pop: { hide(): void }): void {
		this.sortChange.emit(key);
		pop.hide();
	}

	readonly hasActiveFilters = computed(
		() =>
			this.filterEstado() !== null ||
			this.filterSalonId() !== null ||
			this.filterSinCorreoApoderado() ||
			this.filterRol() !== null ||
			this.searchTerm() !== '',
	);

	onTabClick(key: string): void {
		this.tabChange.emit(key === 'todos' ? null : (key as RoleTab));
	}

	onEstadoClick(key: string): void {
		this.estadoChange.emit(key === 'activos' ? true : key === 'inactivos' ? false : null);
	}
}
