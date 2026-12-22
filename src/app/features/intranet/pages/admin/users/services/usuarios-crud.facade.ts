/* eslint-disable max-lines -- Razón: facade del Directorio: altas, edición con releer rowVersion, activar/desactivar e importación comparten helpers privados de confirmación y duplicados; separarlos duplicaría esos helpers. */
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';

import { environment } from '@config';
import { ErrorHandlerService, WalFacadeHelper } from '@core/services';
import { DebugService, logger, getEstadoToggleDeltas, getEstadoRollbackDeltas } from '@core/helpers';
import { UI_ADMIN_ERROR_DETAILS, UI_ERROR_CODES, UI_SUMMARIES } from '@app/shared/constants';
import { formatFullName } from '@shared/pipes';
import { firstValueFrom } from 'rxjs';
import {
	ActualizarUsuarioRequest,
	CrearUsuarioRequest,
	ImportarEstudianteItem,
	UsuarioDetalle,
	UsuarioLista,
} from '../models';
import { UsersService } from './usuarios.service';
import { UsersStore } from './usuarios.store';
import { UsersMatriculaOfertaService } from './usuarios-matricula-oferta.service';
import { UsersDataFacade } from './usuarios-data.facade';
import { buildCrearUsuarioPayload, buildActualizarUsuarioPayload } from './usuarios-payload.builder';
import {
	PendingDuplicateConfirmation,
	ROL_STAT_KEY,
	buildListaFieldsFromDetalle,
	resolveUpdateErrorMessage,
	extractDuplicateMatch,
	resolveSalonNombre,
} from './usuarios-crud.helpers';

/**
 * Facade for CRUD operations on usuarios.
 * Handles create, update, delete, toggle estado, and bulk import
 * with WAL-based optimistic updates.
 */
@Injectable({ providedIn: 'root' })
export class UsersCrudFacade {
	private usuariosService = inject(UsersService);
	private store = inject(UsersStore);
	private dataFacade = inject(UsersDataFacade);
	private errorHandler = inject(ErrorHandlerService);
	private wal = inject(WalFacadeHelper);
	private matriculaOferta = inject(UsersMatriculaOfertaService);
	private destroyRef = inject(DestroyRef);
	private debug = inject(DebugService);
	private log = this.debug.dbg('FACADE:UsuariosCrud');
	private readonly apiUrl = `${environment.apiUrl}/api/sistema/usuarios`;

	private readonly _pendingDuplicate = signal<PendingDuplicateConfirmation | null>(null);
	readonly pendingDuplicate = this._pendingDuplicate.asReadonly();
	private pendingRetryFn: (() => void) | null = null;

	// #region Duplicate Confirmation

	confirmDuplicate(): void {
		const retryFn = this.pendingRetryFn;
		this._pendingDuplicate.set(null);
		this.pendingRetryFn = null;
		retryFn?.();
	}

	cancelDuplicate(): void {
		this._pendingDuplicate.set(null);
		this.pendingRetryFn = null;
	}

	// #endregion
	// #region CRUD Operations

	/**
	 * CREAR: Optimistic close + WAL -> refetch en commit (necesitamos ID del servidor).
	 * EDITAR: Optimistic quirurgico + WAL -> mutacion local sin refetch (ya tenemos ID y campos).
	 */
	saveUsuario(): void {
		const data = this.store.formData();
		const isEditing = this.store.isEditing();
		const selectedUsuario = this.store.selectedUsuario();

		if (isEditing) {
			this.updateUsuario(data, selectedUsuario);
		} else {
			this.createUsuario(data);
		}
	}

	/** ELIMINAR: Optimistic remove + stats incrementales + WAL. Sin refetch. */
	deleteUsuario(usuario: UsuarioLista): void {
		const rol = usuario.rol;
		const id = usuario.id;
		const endpoint = `${this.apiUrl}/${encodeURIComponent(rol)}/${id}`;

		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'usuarios',
			resourceId: id,
			endpoint,
			method: 'DELETE',
			payload: null,
			http$: () => this.usuariosService.eliminarUsuario(rol, id),
			onCommit: () => {},
			onError: (err) => {
				logger.error('Error al eliminar:', err);
				this.errorHandler.showError(
					UI_SUMMARIES.error,
					UI_ADMIN_ERROR_DETAILS.deleteUsuario,
				);
			},
			optimistic: {
				apply: () => {
					this.dataFacade.markCrudMutation();
					const { activosDelta, inactivosDelta } = getEstadoToggleDeltas(usuario.estado, 'delete');
					this.store.removeItem(id);
					this.store.setTotalRecords(this.store.totalRecords() - 1);
					this.store.incrementarEstadistica('totalUsuarios', -1);
					this.store.incrementarEstadistica('usuariosActivos', activosDelta);
					this.store.incrementarEstadistica('usuariosInactivos', inactivosDelta);
					this.updateRolEstadistica(rol, -1);
				},
				rollback: () => {
					const { activosDelta, inactivosDelta } = getEstadoRollbackDeltas(usuario.estado, 'delete');
					this.store.addItem(usuario);
					this.store.setTotalRecords(this.store.totalRecords() + 1);
					this.store.incrementarEstadistica('totalUsuarios', 1);
					this.store.incrementarEstadistica('usuariosActivos', activosDelta);
					this.store.incrementarEstadistica('usuariosInactivos', inactivosDelta);
					this.updateRolEstadistica(rol, 1);
				},
			},
		});
	}

	/** TOGGLE: Optimistic flip + stats incrementales + WAL. Sin refetch. */
	toggleEstado(usuario: UsuarioLista): void {
		const nuevoEstado = !usuario.estado;
		const rol = usuario.rol;
		const id = usuario.id;
		const endpoint = `${this.apiUrl}/${encodeURIComponent(rol)}/${id}/estado`;

		this.wal.execute({
			operation: 'TOGGLE',
			resourceType: 'usuarios',
			resourceId: id,
			endpoint,
			method: 'PATCH',
			payload: { estado: nuevoEstado },
			http$: () => this.usuariosService.cambiarEstado(rol, id, nuevoEstado),
			onCommit: () => {
				void this.reloadSelectedDetalle(rol, id);
			},
			onError: (err) => {
				logger.error('Error al cambiar estado:', err);
				this.errorHandler.showError(
					UI_SUMMARIES.error,
					UI_ADMIN_ERROR_DETAILS.changeEstado,
				);
			},
			optimistic: {
				apply: () => {
					this.dataFacade.markCrudMutation();
					const { activosDelta, inactivosDelta } = getEstadoToggleDeltas(usuario.estado);
					this.store.toggleEstadoUsuario(id);
					this.store.incrementarEstadistica('usuariosActivos', activosDelta);
					this.store.incrementarEstadistica('usuariosInactivos', inactivosDelta);
				},
				rollback: () => {
					const { activosDelta, inactivosDelta } = getEstadoRollbackDeltas(usuario.estado);
					this.store.toggleEstadoUsuario(id);
					this.store.incrementarEstadistica('usuariosActivos', activosDelta);
					this.store.incrementarEstadistica('usuariosInactivos', inactivosDelta);
				},
			},
		});
	}

	// #endregion
	// #region Import

	importarEstudiantes(filas: ImportarEstudianteItem[]): void {
		this.store.setImportLoading(true);
		this.usuariosService
			.importarEstudiantes(filas)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (result) => {
					this.store.setImportResult(result);
					this.store.setImportLoading(false);
					if (result.creados > 0) {
						this.store.triggerRefresh();
						this.store.incrementarEstadistica('totalEstudiantes', result.creados);
						this.store.incrementarEstadistica('totalUsuarios', result.creados);
						this.store.incrementarEstadistica('usuariosActivos', result.creados);
					} else if (result.actualizados > 0) {
						this.store.triggerRefresh();
					}
				},
				error: (err) => {
					logger.error('Error importando estudiantes:', err);
					this.errorHandler.showError(UI_SUMMARIES.error, 'No se pudo completar la importacion');
					this.store.setImportLoading(false);
				},
			});
	}

	// #endregion
	// #region Private Helpers

	private createUsuario(data: Partial<CrearUsuarioRequest & ActualizarUsuarioRequest>): void {
		const payload = buildCrearUsuarioPayload(data);
		if (!payload) {
			this.log.warn('createUsuario - payload inválido (falta rol o contrasena)');
			return;
		}

		const endpoint = `${this.apiUrl}/crear`;
		// P123 F8: un Estudiante con salón recibe un paso 2 («Generar matrícula e inscripción») que necesita al alumno ya
		// creado: ahí se espera al BE (sin cierre optimista) y el diálogo sigue abierto. El resto de las altas, como siempre.
		const anioOferta = this.matriculaOferta.anioParaOfertar(payload);
		if (anioOferta !== null) this.store.setSaving(true);

		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'usuarios',
			endpoint,
			method: 'POST',
			payload,
			http$: () => this.usuariosService.crearUsuario(payload),
			onCommit: () => {
				this.store.triggerRefresh();
				this.store.incrementarEstadistica('totalUsuarios', 1);
				this.store.incrementarEstadistica('usuariosActivos', 1);
				this.updateRolEstadistica(payload.rol, 1);
				if (anioOferta !== null) void this.matriculaOferta.abrir(payload.dni, anioOferta);
			},
			onError: (err) => {
				this.store.setSaving(false);
				const match = extractDuplicateMatch(err);
				if (match) {
					this._pendingDuplicate.set({
						nombres: payload.nombres,
						apellidos: payload.apellidos,
						match,
					});
					this.pendingRetryFn = () => {
						this.createUsuario({ ...data, confirmarDuplicado: true });
					};
					return;
				}
				logger.error('Error:', err);
				this.errorHandler.showError(UI_SUMMARIES.error, UI_ADMIN_ERROR_DETAILS.createUsuario);
			},
			...(anioOferta === null
				? { optimistic: { apply: () => this.store.closeDialog(), rollback: () => {} } }
				: { consistencyLevel: 'server-confirmed' as const }),
		});
	}

	// #endregion
	// #region Private Helpers (continuación)

	private updateUsuario(
		data: Partial<CrearUsuarioRequest & ActualizarUsuarioRequest>,
		selectedUsuario: UsuarioDetalle | null,
	): void {
		const payload = buildActualizarUsuarioPayload(data, selectedUsuario);
		if (!payload || !selectedUsuario) return;

		const rol = selectedUsuario.rol;
		const id = selectedUsuario.id;
		const endpoint = `${this.apiUrl}/${encodeURIComponent(rol)}/${id}`;

		// Snapshot para rollback
		const previousData = buildListaFieldsFromDetalle(selectedUsuario);
		const previousBaseline = this.store.baseline();

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'usuarios',
			resourceId: id,
			endpoint,
			method: 'PUT',
			payload,
			http$: () => this.usuariosService.actualizarUsuario(rol, id, payload),
			// WAL: onCommit no debe disparar refetch — el cambio visible ya ocurrió en apply.
			onCommit: () => {
				this.store.pendingSaves.clear(rol, id);
				void this.reloadSelectedDetalle(rol, id);
			},
			onError: (err) => {
				// El motor del WAL siempre llama rollback + onError en error, 409 y reintentos agotados.
				this.store.pendingSaves.clear(rol, id);
				const match = extractDuplicateMatch(err);
				if (match) {
					this._pendingDuplicate.set({
						nombres: payload.nombres,
						apellidos: payload.apellidos,
						match,
					});
					this.pendingRetryFn = () => {
						this.updateUsuario({ ...data, confirmarDuplicado: true }, selectedUsuario);
					};
					return;
				}
				logger.error('Error:', err);
				this.errorHandler.showError(UI_SUMMARIES.error, resolveUpdateErrorMessage(err));
				void this.refetchRowFromServer(rol, id, err instanceof HttpErrorResponse && err.status === 409);
			},
			optimistic: {
				apply: () => {
					this.store.pendingSaves.mark(rol, id);
					this.dataFacade.markCrudMutation();
					const salonNombre = resolveSalonNombre(data, selectedUsuario, this.store.salones());
					this.store.updateItem(id, {
						dni: payload.dni,
						nombreCompleto: formatFullName(payload.apellidos, payload.nombres),
						nombres: payload.nombres,
						apellidos: payload.apellidos,
						correo: data.correo || undefined,
						telefono: data.telefono || undefined,
						estado: data.estado ?? true,
						salonNombre,
						nombreApoderado: data.nombreApoderado || undefined,
						telefonoApoderado: data.telefonoApoderado || undefined,
						correoApoderado: data.correoApoderado || undefined,
					});
					// El modal sigue abierto en la misma persona: lo escrito pasa a ser lo vigente.
					this.store.markSaved();
				},
				rollback: () => {
					// Lo escrito vuelve a contar como sin guardar: el usuario puede reintentar.
					this.store.restoreBaseline(previousBaseline);
					this.store.updateItem(id, previousData);
				},
			},
		});
	}

	/**
	 * El servidor cambia el `rowVersion` en cada escritura: con el panel abierto en esa persona hay que releerlo,
	 * o el próximo «Guardar» saldría con la versión vieja y terminaría en 409.
	 * Si la relectura falla se cierra el panel: la siguiente apertura vuelve a leer desde el servidor.
	 */
	private async reloadSelectedDetalle(rol: string, id: number): Promise<void> {
		const selected = this.store.selectedUsuario();
		if (!selected || selected.id !== id || selected.rol !== rol) return;
		try {
			const detalle = await firstValueFrom(this.usuariosService.obtenerUsuario(rol, id));
			if (detalle) this.store.refreshSelectedDetalle(detalle);
		} catch (err) {
			logger.warn('No se pudo releer la persona tras guardar; se cierra el panel', err);
			this.store.closeDialog();
		}
	}

	/**
	 * Tras un rechazo del PUT (409 u otro), la fila se reemplaza con la lectura del servidor
	 * en vez del snapshot previo, que puede estar obsoleto. El motor del WAL ya invalidó el
	 * cache del SW antes de llamar a onError, así que el GET no sale del cache.
	 * Si la relectura falla, se refresca la lista completa: la fila nunca queda en estado optimista.
	 */
	private async refetchRowFromServer(rol: string, id: number, conflict: boolean): Promise<void> {
		try {
			const detalle = await firstValueFrom(this.usuariosService.obtenerUsuario(rol, id));
			if (!detalle) throw new Error('Respuesta vacía al releer el usuario');
			this.store.updateItem(id, buildListaFieldsFromDetalle(detalle));
			const selected = this.store.selectedUsuario();
			if (conflict && selected?.id === id && selected.rol === rol) {
				// Otro usuario cambió la ficha antes: el panel muestra lo vigente en el servidor, no lo escrito.
				this.store.openEditDialog(detalle);
			} else {
				this.store.refreshSelectedDetalle(detalle);
			}
		} catch (err) {
			logger.warn('No se pudo releer la fila tras el rechazo; se refresca la lista', err);
			this.store.triggerRefresh();
		}
	}

	private updateRolEstadistica(rol: string, delta: number): void {
		const key = ROL_STAT_KEY[rol];
		if (key) {
			this.store.incrementarEstadistica(key, delta);
		}
	}

	// #endregion
}
