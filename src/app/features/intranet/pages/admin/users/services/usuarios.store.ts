/* eslint-disable max-lines -- Razón: store del Directorio de personas: el panel de detalle (selección, borrador, validaciones y viewmodel) vive en un solo store por diseño, igual que permisos-roles; partirlo obliga a duplicar el viewmodel entre dos clases. */
import { Injectable, computed, inject, signal } from '@angular/core';

import { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';
import { CursoListaDto } from '@features/intranet/pages/admin/schedules/models/curso.interface';
import { DebugService } from '@core/helpers';
import { BaseCrudStore } from '@core/store';
import { type ProfesorCursoListaDto } from '@data/models';
import {
	ActualizarUsuarioRequest,
	CrearUsuarioRequest,
	ImportarEstudiantesResponse,
	RoleTab,
	SedeSimpleDto,
	UsuarioDetalle,
	UsuarioLista,
	UsuariosEstadisticas,
} from '../models';
import { PendingSaveRegistry } from './usuarios-pending-saves';
import { applyFormPolicies } from '../helpers/usuario-form-policies.utils';
import { isUsuarioFormDirty } from '../helpers/usuario-dirty.utils';
import {
	isUsuarioFormValid,
	validateCorreo,
	validateCorreoApoderado,
	validateDni,
	validateNombreApoderado,
	validateTelefonoApoderado,
} from '../helpers/usuario-validation.utils';

type UsuarioFormData = Partial<CrearUsuarioRequest & ActualizarUsuarioRequest>;

/** Debe coincidir con `USUARIOS_SORT['nombre-asc']` (selector de orden de la página). */
const DEFAULT_SORT = { field: 'nombreCompleto', order: 'asc' } as const;

const DEFAULT_FORM_DATA: UsuarioFormData = {
	dni: '',
	nombres: '',
	apellidos: '',
	contrasena: '',
	rol: undefined,
	estado: true,
	salonId: undefined,
	salones: undefined,
};

/**
 * Store para gestión de usuarios.
 * Extiende BaseCrudStore para items, loading, error, dialog, pagination, filtros base.
 * Solo agrega: salones, skeletons, import, filtros extra y validaciones de formulario.
 */
@Injectable({ providedIn: 'root' })
export class UsersStore extends BaseCrudStore<UsuarioLista, UsuarioFormData, UsuariosEstadisticas> {
	private debug = inject(DebugService);
	private log = this.debug.dbg('STORE:Usuarios');

	constructor() {
		super({ ...DEFAULT_FORM_DATA });
	}

	protected override getDefaultFormData(): UsuarioFormData {
		return { ...DEFAULT_FORM_DATA };
	}

	// #region Estado privado — Feature-specific
	private readonly _salones = signal<SalonListDto[]>([]);
	private readonly _salonesFilter = signal<SalonListDto[]>([]);
	private readonly _sedes = signal<SedeSimpleDto[]>([]);

	private readonly _showSkeletons = signal(true);
	private readonly _statsReady = signal(false);
	private readonly _tableReady = signal(false);

	private readonly _importDialogVisible = signal(false);
	private readonly _importLoading = signal(false);
	private readonly _importResult = signal<ImportarEstudiantesResponse | null>(null);

	private readonly _selectedUsuario = signal<UsuarioDetalle | null>(null);
	/** Foto del formulario al abrir o guardar: contra ella se mide si hay cambios sin guardar. */
	private readonly _baseline = signal<UsuarioFormData>({ ...DEFAULT_FORM_DATA });
	private readonly _filterRol = signal<string | null>(null);
	private readonly _filterSalonId = signal<number | null>(null);
	private readonly _filterSinCorreoApoderado = signal(false);
	private readonly _refreshCounter = signal(0);
	private readonly _activeTab = signal<RoleTab>(null);
	// * Orden inicial = el valor por defecto del selector de orden («Nombre A–Z»): la tabla carga ya ordenada.
	private readonly _sortField = signal<string | null>(DEFAULT_SORT.field);
	private readonly _sortOrder = signal<'asc' | 'desc' | null>(DEFAULT_SORT.order);

	// ProfesorCurso — cursos asignados al profesor en edición
	private readonly _profesorCursos = signal<ProfesorCursoListaDto[]>([]);
	private readonly _cursosDisponibles = signal<CursoListaDto[]>([]);
	private readonly _profesorCursosLoading = signal(false);

	/** Guardados (PUT) en vuelo por usuario; bloquea reabrir su edición. */
	readonly pendingSaves = new PendingSaveRegistry();
	// #endregion

	// #region Lecturas públicas — Feature-specific
	readonly salones = this._salones.asReadonly();
	readonly salonesFilter = this._salonesFilter.asReadonly();
	readonly sedes = this._sedes.asReadonly();
	readonly showSkeletons = this._showSkeletons.asReadonly();
	readonly statsReady = this._statsReady.asReadonly();
	readonly tableReady = this._tableReady.asReadonly();
	readonly importDialogVisible = this._importDialogVisible.asReadonly();
	readonly importLoading = this._importLoading.asReadonly();
	readonly importResult = this._importResult.asReadonly();
	readonly selectedUsuario = this._selectedUsuario.asReadonly();
	readonly filterRol = this._filterRol.asReadonly();
	readonly filterSalonId = this._filterSalonId.asReadonly();
	readonly filterSinCorreoApoderado = this._filterSinCorreoApoderado.asReadonly();
	readonly refreshCounter = this._refreshCounter.asReadonly();
	readonly activeTab = this._activeTab.asReadonly();
	readonly sortField = this._sortField.asReadonly();
	readonly sortOrder = this._sortOrder.asReadonly();
	readonly profesorCursos = this._profesorCursos.asReadonly();
	readonly cursosDisponibles = this._cursosDisponibles.asReadonly();
	readonly profesorCursosLoading = this._profesorCursosLoading.asReadonly();
	// #endregion

	// #region Computed — Validaciones
	readonly dniError = computed(() => validateDni(this.formData().dni));
	readonly correoError = computed(() => validateCorreo(this.formData().correo));
	readonly correoApoderadoError = computed(() =>
		validateCorreoApoderado(this.formData().correoApoderado, this.formData().rol),
	);
	readonly nombreApoderadoError = computed(() =>
		validateNombreApoderado(this.formData().nombreApoderado, this.formData().rol),
	);
	readonly telefonoApoderadoError = computed(() =>
		validateTelefonoApoderado(this.formData().telefonoApoderado, this.formData().rol),
	);

	readonly isEstudiante = computed(() => this.formData().rol === 'Estudiante');
	readonly isProfesor = computed(() => this.formData().rol === 'Profesor');

	/** `true` si el formulario del panel difiere de lo cargado o guardado (hay algo que perder al salir). */
	readonly isDirty = computed(() =>
		this.dialogVisible() && isUsuarioFormDirty(this._baseline(), this.formData(), this.isEditing()),
	);

	readonly isFormValid = computed(() =>
		isUsuarioFormValid(this.formData(), this.isEditing(), {
			dniError: this.dniError(),
			correoError: this.correoError(),
			correoApoderadoError: this.correoApoderadoError(),
			nombreApoderadoError: this.nombreApoderadoError(),
			telefonoApoderadoError: this.telefonoApoderadoError(),
		}),
	);
	// #endregion

	// #region ViewModel
	readonly vm = computed(() => ({
		// Data (from base)
		usuarios: this.items(),
		estadisticas: this.estadisticas(),
		salones: this._salones(),
		salonesFilter: this._salonesFilter(),
		sedes: this._sedes(),
		isEmpty: this.isEmpty(),
		hasEstadisticas: this.estadisticas() !== null,
		page: this.page(),
		pageSize: this.pageSize(),
		totalRecords: this.totalRecords(),
		// UI state
		// Un solo indicador visible (tabla, diálogo y guards del componente): carga o mutación en curso.
		loading: this.loading() || this.saving(),
		error: this.error(),
		showSkeletons: this._showSkeletons(),
		statsReady: this._statsReady(),
		tableReady: this._tableReady(),
		dialogVisible: this.dialogVisible(),
		confirmDialogVisible: this.confirmDialogVisible(),
		importDialogVisible: this._importDialogVisible(),
		importLoading: this._importLoading(),
		importResult: this._importResult(),
		searchTerm: this.searchTerm(),
		filterRol: this._filterRol(),
		filterEstado: this.filterEstado() as boolean | null,
		filterSalonId: this._filterSalonId(),
		filterSinCorreoApoderado: this._filterSinCorreoApoderado(),
		activeTab: this._activeTab(),
		sortField: this._sortField(),
		sortOrder: this._sortOrder(),
		// Form
		formData: this.formData(),
		isEditing: this.isEditing(),
		selectedUsuario: this._selectedUsuario(),
		isFormValid: this.isFormValid(),
		isDirty: this.isDirty(),
		isEstudiante: this.isEstudiante(),
		isProfesor: this.isProfesor(),
		profesorCursos: this._profesorCursos(),
		cursosDisponibles: this._cursosDisponibles(),
		profesorCursosLoading: this._profesorCursosLoading(), pendingSaveKeys: this.pendingSaves.keys(),
		dniError: this.dniError(),
		correoError: this.correoError(),
		correoApoderadoError: this.correoApoderadoError(),
		nombreApoderadoError: this.nombreApoderadoError(),
		telefonoApoderadoError: this.telefonoApoderadoError(),
	}));
	// #endregion

	// #region Comandos — Feature-specific setters
	setSalones(salones: SalonListDto[]): void {
		this._salones.set(salones);
	}

	setSalonesFilter(salones: SalonListDto[]): void {
		this._salonesFilter.set(salones);
	}

	setSedes(sedes: SedeSimpleDto[]): void {
		this._sedes.set(sedes);
	}

	setShowSkeletons(show: boolean): void {
		this._showSkeletons.set(show);
	}

	setStatsReady(ready: boolean): void {
		this._statsReady.set(ready);
	}

	setTableReady(ready: boolean): void {
		this._tableReady.set(ready);
	}

	setFilterRol(rol: string | null): void {
		this._filterRol.set(rol);
	}

	setFilterSalonId(salonId: number | null): void {
		this._filterSalonId.set(salonId);
	}

	setFilterSinCorreoApoderado(value: boolean): void {
		this._filterSinCorreoApoderado.set(value);
	}

	setActiveTab(tab: RoleTab): void {
		this._activeTab.set(tab);
	}

	setSort(field: string | null, order: 'asc' | 'desc' | null): void {
		this._sortField.set(field);
		this._sortOrder.set(order);
	}

	setImportLoading(loading: boolean): void {
		this._importLoading.set(loading);
	}

	setImportResult(result: ImportarEstudiantesResponse | null): void {
		this._importResult.set(result);
	}

	triggerRefresh(): void {
		this._refreshCounter.update((c) => c + 1);
	}

	setProfesorCursos(cursos: ProfesorCursoListaDto[]): void {
		this._profesorCursos.set(cursos);
	}

	setCursosDisponibles(cursos: CursoListaDto[]): void {
		this._cursosDisponibles.set(cursos);
	}

	setProfesorCursosLoading(loading: boolean): void {
		this._profesorCursosLoading.set(loading);
	}

	clearProfesorCursos(): void {
		this._profesorCursos.set([]);
		this._cursosDisponibles.set([]);
		this._profesorCursosLoading.set(false);
	}
	// #endregion

	// #region Comandos — Mutations con logging
	override addItem(item: UsuarioLista): void {
		super.addItem(item);
		this.log.info('Usuario agregado', { usuario: item });
	}

	override updateItem(id: number, updates: Partial<UsuarioLista>): void {
		super.updateItem(id, updates);
		this.log.info('Usuario actualizado', { id, updates });
	}

	override removeItem(id: number): void {
		super.removeItem(id);
		this.log.info('Usuario eliminado', { id });
	}

	toggleEstadoUsuario(id: number): void {
		const user = this.items().find((u) => u.id === id);
		if (user) this.updateItem(id, { estado: !user.estado } as Partial<UsuarioLista>);
		this.log.info('Estado de usuario toggleado', { id });
	}
	// #endregion

	// #region Comandos — Form
	setSelectedUsuario(usuario: UsuarioDetalle | null): void {
		this._selectedUsuario.set(usuario);
	}

	updateFormDataWithPolicies(updates: UsuarioFormData): void {
		const current = this.formData();
		const newData = applyFormPolicies(current, updates, this.isEditing());
		this.log.trace('updateFormData', { updates, newData });
		this.setFormData(newData);
	}
	// #endregion

	// #region Comandos — Clear filtros extra
	protected override onClearFiltros(): void {
		this._filterRol.set(null);
		this._filterSalonId.set(null);
		this._filterSinCorreoApoderado.set(false);
	}
	// #endregion

	// #region Comandos — Panel de detalle (dialogVisible = hay una persona o un alta abierta en el panel)
	openNewDialog(defaults?: Partial<UsuarioFormData>): void {
		this._selectedUsuario.set(null);
		this.resetFormData();
		if (defaults) {
			this.setFormData(defaults);
		}
		this.clearProfesorCursos();
		this.setIsEditing(false);
		this.openDialog();
		this._baseline.set(this.formData());
	}

	openEditDialog(usuario: UsuarioDetalle): void {
		this._selectedUsuario.set(usuario);
		this.setFormData({
			dni: usuario.dni,
			nombres: usuario.nombres,
			apellidos: usuario.apellidos,
			contrasena: usuario.contrasena ?? '',
			rol: usuario.rol,
			estado: usuario.estado,
			telefono: usuario.telefono,
			correo: usuario.correo,
			sedeId: usuario.sedeId,
			fechaNacimiento: usuario.fechaNacimiento,
			grado: usuario.grado,
			seccion: usuario.seccion,
			nombreApoderado: usuario.nombreApoderado,
			telefonoApoderado: usuario.telefonoApoderado,
			correoApoderado: usuario.correoApoderado,
			salonId: usuario.salonId,
			salones: usuario.salones?.map((s) => ({ salonId: s.salonId, esTutor: s.esTutor })),
		});
		this.setIsEditing(true);
		this.openDialog();
		this._baseline.set(this.formData());
	}

	/** Cierra el panel: sin persona seleccionada ni borrador. */
	override closeDialog(): void {
		super.closeDialog();
		this._selectedUsuario.set(null);
		this._baseline.set({ ...DEFAULT_FORM_DATA });
	}

	readonly baseline = this._baseline.asReadonly();

	restoreBaseline(baseline: UsuarioFormData): void {
		this._baseline.set(baseline);
	}

	/** Tras guardar: el panel sigue abierto y lo que hay en el formulario pasa a ser lo vigente. */
	markSaved(): void {
		this._baseline.set(this.formData());
	}

	/** El estado cambia por una acción aparte (activar/desactivar): se refleja en la ficha sin tocar lo demás. */
	syncEstado(estado: boolean): void {
		const current = this._selectedUsuario();
		if (!current) return;
		this._selectedUsuario.set({ ...current, estado });
		this.setFormData({ ...this.formData(), estado });
		this._baseline.update((b) => ({ ...b, estado }));
	}

	/**
	 * Relee el detalle de la persona abierta (nuevo `rowVersion` tras guardar o cambiar de estado).
	 * No toca lo que el usuario escribe, salvo el estado, que cambia por fuera del formulario.
	 */
	refreshSelectedDetalle(detalle: UsuarioDetalle): void {
		const current = this._selectedUsuario();
		if (!current || current.id !== detalle.id || current.rol !== detalle.rol) return;
		this._selectedUsuario.set(detalle);
		this.setFormData({ ...this.formData(), estado: detalle.estado });
		this._baseline.update((b) => ({ ...b, estado: detalle.estado }));
	}

	openConfirmDialogVisible(): void {
		this.openConfirmDialog();
	}

	closeConfirmDialogVisible(): void {
		this.closeConfirmDialog();
	}

	openImportDialog(): void {
		this._importResult.set(null);
		this._importDialogVisible.set(true);
	}

	closeImportDialog(): void {
		this._importDialogVisible.set(false);
	}
	// #endregion
}
