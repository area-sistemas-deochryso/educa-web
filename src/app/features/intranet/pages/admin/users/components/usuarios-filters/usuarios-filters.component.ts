import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { periodoActual, filtrarPorPeriodoAcademico } from '@shared/models';
import { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';
import { EduInputText, EduSelect } from '@edu-ui';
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
	count: number | null;
	active: boolean;
}

/**
 * Filtros del directorio como chips con conteo: tipo de persona (y cargo en «Personal»), estado, salón,
 * orden y buscador. Presentacional: cada cambio sale como evento y la página decide qué recargar.
 */
@Component({
	selector: 'app-users-filters',
	standalone: true,
	imports: [FormsModule, EduInputText, EduSelect],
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
			count: counts[tab.key ?? 'todos'],
			active: this.activeTab() === tab.key,
		}));
	});

	readonly cargoChips = computed<ChipView[]>(() => {
		const s = this.estadisticas();
		const rol = this.filterRol();
		return [
			{ key: '', label: 'Todo el personal', count: null, active: rol === null },
			...PERSONAL_ROLES.map((cargo) => ({
				key: cargo.rol,
				label: cargo.label,
				count: s ? s[cargo.statKey] : null,
				active: rol === cargo.rol,
			})),
		];
	});

	readonly estadoChips = computed<ChipView[]>(() => {
		const s = this.estadisticas();
		const estado = this.filterEstado();
		return [
			{ key: 'todos', label: 'Todos', count: null, active: estado === null },
			{ key: 'activos', label: 'Activos', count: s?.usuariosActivos ?? null, active: estado === true },
			{ key: 'inactivos', label: 'Inactivos', count: s?.usuariosInactivos ?? null, active: estado === false },
		];
	});

	readonly showSalonFilter = computed(() => this.activeTab() !== 'admin');
	readonly showCargos = computed(() => this.activeTab() === 'admin');
	readonly showContactFilter = computed(() => this.activeTab() === 'estudiantes');

	readonly salonOptions = computed(() => {
		const salonesFiltrados = filtrarPorPeriodoAcademico(this.salones(), this.periodo, (s) => s.seccion);
		const opts = salonesFiltrados.map((s) => ({
			label: `${s.grado} ${s.seccion}`,
			value: s.salonId,
			gradoOrden: s.gradoOrden,
		}));
		opts.sort((a, b) => a.gradoOrden - b.gradoOrden || a.label.localeCompare(b.label));
		return [{ label: 'Todos los salones', value: null as number | null, gradoOrden: 0 }, ...opts];
	});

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
