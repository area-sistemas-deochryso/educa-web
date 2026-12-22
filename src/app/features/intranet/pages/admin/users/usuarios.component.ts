/* eslint-disable max-lines -- Razón: god-page admin/usuarios concentra CRUD + dev migration + validation dialog + excel export + autoOpen + aviso de cambios (Plan 43 A13). Extracciones aplicadas (helpers/, services/payload.builder, helpers/auto-open-from-query). Resto requiere refactor mayor fuera del scope del brief 147. */
// #region Imports
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

import {
	UsersCrudFacade,
	UsersDataFacade,
	UsersUiFacade,
	UsuarioLista,
} from './services';
import { RoleTab } from './models';
import { UsersService } from './services/usuarios.service';
import { UsersMatriculaOfertaService } from './services/usuarios-matricula-oferta.service';
import { buildUsuarioKey } from './services/usuarios-pending-saves';
import { UsersHeaderComponent } from './components/usuarios-header/usuarios-header.component';
import {
	USUARIOS_SORT,
	UsersFiltersComponent,
	type UsuariosSortKey,
} from './components/usuarios-filters/usuarios-filters.component';
import { UsersListComponent } from './components/usuarios-list/usuarios-list.component';
import { UsuarioModalComponent } from './components/usuario-modal/usuario-modal.component';
import { FormValidationErrors, UsuarioFormData } from './components/usuario-form/usuario-form.component';
import { UsersImportDialogComponent } from './components/usuarios-import-dialog/usuarios-import-dialog.component';
import {
	UsuarioValidacionItem,
	UsersValidationDialogComponent,
} from './components/usuarios-validation-dialog/usuarios-validation-dialog.component';
import {
	UI_CONFIRM_HEADERS,
	UI_CONFIRM_LABELS,
	buildDuplicateNameMessage,
	buildToggleUsuarioMessage,
} from '@app/shared/constants';
import { environment } from '@config/environment';
import { logger } from '@core/helpers';
import type { HasPendingChanges } from '@core/guards';
import { ErrorStateComponent } from '@shared/components';
import { ExcelService, UserPermissionsService } from '@core/services';
import { UnsavedChangesPromptService } from '@intranet-shared/services';
import type { ImportarEstudianteItem } from './services';
import { validarUsuarios } from './usuarios-validation.helpers';
import {
	AutoOpenTarget,
	findAutoOpenMatch,
	readAutoOpenQueryParams,
} from './helpers/auto-open-from-query.helper';
import { EduConfirmDialog, EduConfirmationService } from '@edu-ui';
import { resolveModoAsignacion } from '@data/adapters';

const USUARIOS_MIGRAR_CONTRASENAS_MANAGE = 'USUARIOS_MIGRAR_CONTRASENAS_MANAGE';

// #endregion
// #region Implementation
/**
 * Directorio de personas en dos pasos: 1) filtros y tabla a ancho completo; 2) el detalle de la persona
 * elegida (o el alta) se ve y se edita en un modal. Abrir o cerrar el modal no recarga la lista.
 */
@Component({
	selector: 'app-users',
	standalone: true,
	imports: [EduConfirmDialog, UsersHeaderComponent, UsersFiltersComponent, UsersListComponent, UsuarioModalComponent, UsersImportDialogComponent, UsersValidationDialogComponent, ErrorStateComponent],
	providers: [EduConfirmationService, UnsavedChangesPromptService],
	templateUrl: './usuarios.component.html',
	styleUrl: './usuarios.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersComponent implements HasPendingChanges {
	protected dataFacade = inject(UsersDataFacade);
	private crudFacade = inject(UsersCrudFacade);
	private matriculaOfertaService = inject(UsersMatriculaOfertaService);
	/** Paso 2 del alta de un estudiante (P123 F8). */
	protected readonly matriculaOferta = this.matriculaOfertaService.oferta;
	private uiFacade = inject(UsersUiFacade);
	private confirmationService = inject(EduConfirmationService);
	private unsavedPrompt = inject(UnsavedChangesPromptService);
	private usuariosApi = inject(UsersService);
	private excelService = inject(ExcelService);
	private destroyRef = inject(DestroyRef);
	private route = inject(ActivatedRoute);
	private router = inject(Router);
	private userPermisos = inject(UserPermissionsService);

	/** Con permiso de pagos, asignar salón al crear abre la oferta de matrícula: el formulario lo avisa. */
	readonly puedeOfrecerMatricula = computed(() => this.userPermisos.hasCapability('PAGOS_API_MANAGE'));

	private autoOpenTarget = signal<AutoOpenTarget | null>(null);

	/** Cambia al descartar: recrea el formulario para que no queden estados locales del borrador. */
	private readonly discardEpoch = signal(0);
	/** Cambia en cada alta nueva: dos altas seguidas no comparten estado local. */
	private readonly newEpoch = signal(0);

	// * Migration state (one-time, only in development)
	readonly isDev = !environment.production;
	readonly canMigrarContrasenas = computed(
		() => this.isDev && this.userPermisos.hasCapability(USUARIOS_MIGRAR_CONTRASENAS_MANAGE),
	);
	readonly migracionLoading = signal(false);
	readonly migracionCompletada = signal(false);
	readonly migracionMensaje = signal('');
	readonly migrationPhase = signal<'toast' | 'spotlight' | 'hidden'>('toast');

	// * Validation dialog state
	readonly validationDialogVisible = signal(false);
	readonly validationLoading = signal(false);
	readonly validationItems = signal<UsuarioValidacionItem[]>([]);
	readonly validationAllValid = signal(false);
	private validationUsuarios = signal<UsuarioLista[]>([]);

	readonly vm = this.dataFacade.vm;

	readonly formData = computed<UsuarioFormData>(() => this.vm().formData as UsuarioFormData);

	readonly formErrors = computed<FormValidationErrors>(() => ({
		dniError: this.vm().dniError,
		correoError: this.vm().correoError,
		correoApoderadoError: this.vm().correoApoderadoError,
		nombreApoderadoError: this.vm().nombreApoderadoError,
		telefonoApoderadoError: this.vm().telefonoApoderadoError,
	}));

	/** Resumen bajo el título: qué reúne el directorio y cuántas personas hay. */
	readonly subtitle = computed(() => {
		const stats = this.vm().estadisticas;
		const base = 'Usuarios del sistema: estudiantes, profesores y personal';
		return stats ? `${base} · ${stats.totalUsuarios} personas` : base;
	});

	readonly sortKey = computed<UsuariosSortKey>(() => {
		const { sortField, sortOrder } = this.vm();
		const match = (Object.keys(USUARIOS_SORT) as UsuariosSortKey[]).find(
			(key) => USUARIOS_SORT[key].field === sortField && USUARIOS_SORT[key].order === (sortOrder ?? 'asc'),
		);
		return match ?? 'nombre-asc';
	});

	/** Hay una persona o un alta abierta en el modal. */
	readonly modalOpen = computed(() => this.vm().dialogVisible);

	/** Persona abierta en el modal (`rol:id`), para resaltar su fila. */
	readonly selectedKey = computed(() => {
		const { dialogVisible, isEditing, selectedUsuario } = this.vm();
		return dialogVisible && isEditing && selectedUsuario ? buildUsuarioKey(selectedUsuario.rol, selectedUsuario.id) : null;
	});

	/** Guardado en vuelo de la persona abierta (o alta esperando al servidor): bloquea el formulario. */
	readonly modalSaving = computed(() => {
		const { isEditing, selectedUsuario, pendingSaveKeys, loading } = this.vm();
		if (isEditing && selectedUsuario) return pendingSaveKeys.has(buildUsuarioKey(selectedUsuario.rol, selectedUsuario.id));
		return loading;
	});

	readonly formKey = computed(() => {
		const { isEditing, selectedUsuario } = this.vm();
		const who = isEditing && selectedUsuario ? buildUsuarioKey(selectedUsuario.rol, selectedUsuario.id) : `nueva-${this.newEpoch()}`;
		return `${who}#${this.discardEpoch()}`;
	});

	constructor() {
		this.dataFacade.loadData();
		this.initAutoOpen();
		this.initTabFromQueryParams();
		this.initSalonFilterFromQueryParams();
		this.initMigrationTimer();

		effect(() => {
			const pending = this.crudFacade.pendingDuplicate();
			if (!pending) return;

			const { nombres, apellidos, match } = pending;
			const fullName = `${nombres} ${apellidos}`;
			const header = UI_CONFIRM_HEADERS.duplicateName;

			this.uiFacade.openConfirmDialog();
			this.confirmationService.confirm({
				message: buildDuplicateNameMessage(fullName, match.dniPartial, match.grado, match.seccion),
				header,
				icon: 'pi pi-exclamation-triangle',
				acceptLabel: UI_CONFIRM_LABELS.yesContinue,
				rejectLabel: UI_CONFIRM_LABELS.cancel,
				acceptButtonStyleClass: 'p-button-warning',
				accept: () => this.crudFacade.confirmDuplicate(),
				reject: () => this.crudFacade.cancelDuplicate(),
			});
			this.fixConfirmDialogAria(header);
		});
	}

	// #region Cambios sin guardar
	hasPendingChanges(): boolean {
		return this.vm().isDirty && this.matriculaOferta() === null;
	}

	/** `true` si se puede seguir: sin borrador o el usuario eligió salir sin guardar. */
	confirmLeave(): Promise<boolean> {
		if (!this.hasPendingChanges()) return Promise.resolve(true);
		const { isEditing, selectedUsuario } = this.vm();
		const who = isEditing && selectedUsuario ? ` de ${selectedUsuario.nombreCompleto}` : ' de la nueva persona';
		return this.unsavedPrompt.confirmProceed({
			message: `Tienes cambios sin guardar${who}. Se pierden si sigues sin guardar.`,
			// Guardar desde fuera del modal se saltaría las validaciones y avisos del formulario.
			canSave: false,
			save: () => Promise.resolve(false),
		});
	}

	/** Recargar o cerrar la pestaña no pasa por el router: solo el navegador puede preguntar. */
	@HostListener('window:beforeunload', ['$event'])
	protected onBeforeUnload(event: BeforeUnloadEvent): void {
		if (this.hasPendingChanges()) event.preventDefault();
	}
	// #endregion

	// #region Data & Filter handlers
	onTabChange(tab: RoleTab): void {
		this.dataFacade.setActiveTab(tab);
		this.router.navigate([], {
			relativeTo: this.route,
			queryParams: { tab: tab ?? undefined },
			queryParamsHandling: 'merge',
		});
	}

	onCargoChange(rol: string | null): void { this.dataFacade.setFilterRol(rol); }
	onRefresh(): void { this.dataFacade.refresh(); }
	onSearchChange(value: string): void { this.dataFacade.setSearchTerm(value); }
	onFilterEstadoChange(value: boolean | null): void { this.dataFacade.setFilterEstado(value); }
	onFilterSalonIdChange(value: number | null): void { this.dataFacade.setFilterSalonId(value); }
	onFilterSinCorreoApoderadoChange(value: boolean): void { this.dataFacade.setFilterSinCorreoApoderado(value); }
	onClearFilters(): void { this.dataFacade.clearFilters(); }

	onSortChange(key: UsuariosSortKey): void {
		const { field, order } = USUARIOS_SORT[key];
		this.dataFacade.setSort(field, order);
	}

	onPageChange(event: { page: number; pageSize: number }): void {
		const { sortField, sortOrder } = this.vm();
		this.dataFacade.loadPage(event.page, event.pageSize, sortField, sortOrder);
	}
	// #endregion

	// #region Modal handlers
	async onNewUsuario(): Promise<void> {
		if (!(await this.confirmLeave())) return;
		this.newEpoch.update((n) => n + 1);
		this.uiFacade.openNew();
		const tab = this.vm().activeTab;
		if (tab === 'estudiantes') {
			this.uiFacade.updateFormField('rol', 'Estudiante');
		} else if (tab === 'profesores') {
			this.uiFacade.updateFormField('rol', 'Profesor');
		}
	}

	async onSelectUsuario(usuario: UsuarioLista): Promise<void> {
		if (this.selectedKey() === buildUsuarioKey(usuario.rol, usuario.id)) return;
		if (!(await this.confirmLeave())) return;
		this.uiFacade.editUsuario(usuario);
	}

	/** El modal ya preguntó por los cambios sin guardar antes de cerrarse (`dirty` del diálogo). */
	onCloseModal(): void {
		this.uiFacade.hideDialog();
	}

	onDiscard(): void {
		this.uiFacade.discardChanges();
		this.discardEpoch.update((n) => n + 1);
	}

	onImportUsuarios(): void { this.uiFacade.openImportDialog(); }
	onConfirmDialogHide(): void { this.uiFacade.closeConfirmDialog(); }
	onImportDialogVisibleChange(visible: boolean): void { if (!visible) this.uiFacade.closeImportDialog(); }

	onFormFieldChange(event: { field: string; value: unknown }): void {
		this.uiFacade.updateFormField(event.field, event.value);
	}

	onAsignarCursos(cursoIds: number[]): void {
		const usuario = this.vm().selectedUsuario;
		if (usuario) {
			this.uiFacade.asignarCursos(usuario.id, cursoIds);
		}
	}

	onDesasignarCurso(profesorCursoId: number): void {
		this.uiFacade.desasignarCurso(profesorCursoId);
	}
	// #endregion

	// #region CRUD handlers
	onToggleSelectedEstado(): void {
		const usuario = this.vm().selectedUsuario;
		if (usuario) this.onToggleEstado(usuario);
	}

	onToggleEstado(usuario: UsuarioLista): void {
		const header = usuario.estado
			? UI_CONFIRM_HEADERS.deactivateUser
			: UI_CONFIRM_HEADERS.activateUser;
		this.uiFacade.openConfirmDialog();

		this.confirmationService.confirm({
			message: buildToggleUsuarioMessage(usuario.nombreCompleto, usuario.estado),
			header,
			icon: 'pi pi-question-circle',
			acceptLabel: UI_CONFIRM_LABELS.yes,
			rejectLabel: UI_CONFIRM_LABELS.cancel,
			acceptButtonStyleClass: usuario.estado ? 'p-button-warning' : 'p-button-success',
			accept: () => {
				if (this.vm().loading) return;
				this.crudFacade.toggleEstado(usuario);
				const abierta = this.vm().selectedUsuario;
				if (abierta && abierta.id === usuario.id && abierta.rol === usuario.rol) {
					this.uiFacade.syncEstado(!usuario.estado);
				}
			},
			reject: () => {},
		});

		this.fixConfirmDialogAria(header);
	}

	onSaveUsuario(): void {
		this.crudFacade.saveUsuario();
	}

	onOfertaTerminada(): void {
		this.matriculaOfertaService.terminar();
	}

	onImportar(filas: ImportarEstudianteItem[]): void {
		this.crudFacade.importarEstudiantes(filas);
	}

	onExportCredenciales(rol: string, esVerano = false, anio?: number): void {
		this.usuariosApi
			.exportarCredenciales(rol, anio, esVerano)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
			next: async (credenciales) => {
				if (!credenciales || credenciales.length === 0) {
					logger.warn('No hay credenciales para exportar');
					return;
				}
				try {
					await this.generateExcel(credenciales, rol);
				} catch (err) {
					logger.error('Error al generar Excel', err);
				}
			},
			error: (err) => logger.error('Error al exportar credenciales', err),
		});
	}

	private async generateExcel(
		credenciales: { nombreCompleto: string; dni: string; contrasena: string | null; grado: string | null; seccion: string | null }[],
		rol: string,
	): Promise<void> {
		const rolLabel = rol === 'Estudiante' ? 'Alumnos' : 'Profesores';
		const fecha = new Date().toISOString().slice(0, 10);

		await this.excelService.exportToXlsx({
			sheetName: `Credenciales ${rolLabel}`,
			fileName: `Credenciales_${rolLabel}_${fecha}.xlsx`,
			columns: [
				{ header: 'Nombre Completo', key: 'nombreCompleto', width: 40 },
				{ header: 'DNI', key: 'dni', width: 15 },
				{ header: 'Grado', key: 'grado', width: 20 },
				{ header: 'Sección', key: 'seccion', width: 12 }],
			data: credenciales.map((c) => ({
				nombreCompleto: c.nombreCompleto,
				dni: c.dni,
				grado: c.grado ?? '',
				seccion: c.seccion ?? '',
			})),
		});
	}

	onMigrarContrasenas(): void {
		this.migracionLoading.set(true);
		this.usuariosApi
			.migrarContrasenas()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
			next: (res) => {
				const d = res.data;
				this.migracionMensaje.set(
					`Migración completada: ${d.migrados} migrados, ${d.yaHasheados} ya hasheados, ${d.yaMigrados} ya migrados.`,
				);
				this.migracionCompletada.set(true);
				this.migracionLoading.set(false);
			},
			error: () => {
				this.migracionLoading.set(false);
			},
		});
	}
	// #endregion

	// #region Validation handlers
	onValidarDatos(): void {
		this.validationDialogVisible.set(true);
		this.validationLoading.set(true);
		this.validationAllValid.set(false);
		this.validationItems.set([]);

		this.usuariosApi
			.listarUsuarios()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (usuarios) => {
					this.validationUsuarios.set(usuarios);
					const invalidos = validarUsuarios(usuarios);
					this.validationItems.set(invalidos);
					this.validationAllValid.set(invalidos.length === 0);
					this.validationLoading.set(false);
				},
				error: () => {
					this.validationLoading.set(false);
					logger.error('Error al cargar usuarios para validación');
				},
			});
	}

	onValidationDialogVisibleChange(visible: boolean): void {
		if (!visible) {
			this.validationDialogVisible.set(false);
		}
	}

	async onEditFromValidation(item: UsuarioValidacionItem): Promise<void> {
		const usuario = this.validationUsuarios().find(
			(u) => u.dni === item.dni && u.rol === item.rol,
		);
		if (!usuario) return;
		if (!(await this.confirmLeave())) return;
		this.validationDialogVisible.set(false);
		this.uiFacade.editUsuario(usuario);
	}
	// #endregion

	// #region Private helpers
	private initMigrationTimer(): void {
		if (!this.canMigrarContrasenas()) return;
		setTimeout(() => {
			if (this.migrationPhase() === 'toast') {
				this.migrationPhase.set('spotlight');
			}
		}, 3500);
	}

	private initAutoOpen(): void {
		this.autoOpenTarget.set(
			readAutoOpenQueryParams(this.route, (term) => this.dataFacade.setSearchTerm(term)),
		);
		effect(() => {
			const target = this.autoOpenTarget();
			if (!target) return;

			if (target.kind === 'new') {
				const snapshot = this.vm();
				if (snapshot.loading !== false) return;
				this.autoOpenTarget.set(null);
				this.dataFacade.setFilterRol(target.rol);
				if (target.salonId) {
					this.dataFacade.setFilterSalonId(target.salonId);
				}
				const defaults: Partial<UsuarioFormData> = { rol: target.rol };
				if (target.salonId) {
					const salon = this.vm().salones.find((s) => s.salonId === target.salonId);
					const esTutor = salon
						? resolveModoAsignacion(salon.gradoOrden, salon.seccion) === 'TutorPleno'
						: false;
					defaults.salones = [{ salonId: target.salonId, esTutor }];
				}
				this.newEpoch.update((n) => n + 1);
				this.uiFacade.openNew(defaults);
				return;
			}

			const snapshot = this.vm();
			const items = snapshot.usuarios as UsuarioLista[] | undefined;
			const match = findAutoOpenMatch(target, items);
			if (match) {
				this.autoOpenTarget.set(null);
				this.uiFacade.editUsuario(match);
				return;
			}
			if (target.kind === 'dni' && snapshot.loading === false && items !== undefined) {
				this.autoOpenTarget.set(null);
			}
		});
	}

	private initTabFromQueryParams(): void {
		const tabParam = this.route.snapshot.queryParamMap.get('tab');
		if (tabParam && ['estudiantes', 'profesores', 'admin'].includes(tabParam)) {
			this.dataFacade.setActiveTab(tabParam as RoleTab);
		}
	}

	/** Filtra por salón cuando se llega desde "Gestión de Salones" (brief 436). */
	private initSalonFilterFromQueryParams(): void {
		const salonIdParam = this.route.snapshot.queryParamMap.get('salonId');
		if (salonIdParam) {
			this.dataFacade.setFilterSalonId(Number(salonIdParam));
		}
	}

	private fixConfirmDialogAria(header: string): void {
		setTimeout(() => {
			const dialog = document.querySelector('p-dialog[role="alertdialog"]');
			if (dialog) {
				dialog.setAttribute('aria-label', header);
			}
		});
	}
	// #endregion
}
// #endregion
