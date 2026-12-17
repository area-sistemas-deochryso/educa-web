/* eslint-disable max-lines -- Razón: facade de grupos cohesivo (CRUD + asignación + mover + UI + cross-tab refetch) sobre un mismo store y refetch. */
import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, switchMap } from 'rxjs/operators';
import { of, throwError } from 'rxjs';
import { facadeErrorHandler } from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import { environment } from '@config';
import { ProfesorApiService } from '../../services/profesor-api.service';
import { GruposStore } from './grupos.store';
import {
	CrearGrupoDto,
	ActualizarGrupoDto,
	AsignarEstudiantesGrupoDto,
	ConfigurarMaxEstudiantesDto,
	GrupoContenidoDto,
} from '../../models';

@Injectable({ providedIn: 'root' })
export class GruposFacade {
	// #region Dependencias
	private readonly api = inject(ProfesorApiService);
	private readonly store = inject(GruposStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly wal = inject(WalFacadeHelper);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly grupoUrl = `${environment.apiUrl}/api/GrupoContenido`;
	private readonly errHandler = facadeErrorHandler({
		tag: 'GruposFacade',
		errorHandler: this.errorHandler,
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	constructor() {
		this.crossTabRefetch.subscribe({ resourceType: 'grupoContenido', refetchItems: () => this.refetchGrupos(), destroyRef: this.destroyRef });
	}

	// #region Comandos de carga

	/**
	 * Load groups for a horario.
	 * Resolves contenidoId by: horarioId → getContenido → contenidoId.
	 * El caller resuelve horarioId desde sus propios datos (sin acoplamiento cross-store).
	 */
	loadGruposForHorario(horarioId: number): void {
		this.store.setLoading(true);

		this.api
			.getContenido(horarioId)
			.pipe(
				switchMap((contenido) => {
					if (!contenido) {
						this.store.setNoContenido();
						return of(null);
					}
					this.store.setContenidoId(contenido.id);
					return this.api.getGrupos(contenido.id);
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe({
				next: (data) => {
					if (data) {
						this.store.setGruposData(
							data.grupos,
							data.estudiantesSinGrupo,
							data.maxEstudiantesPorGrupo,
						);
					}
				},
				error: (err) => {
					this.errHandler.handle(err, 'cargar grupos');
					this.store.setLoading(false);
				},
			});
	}

	/** Reload groups using the stored contenidoId. */
	private refetchGrupos(): void {
		const contenidoId = this.store.contenidoId();
		if (!contenidoId) return;

		this.api
			.getGrupos(contenidoId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (data) => {
					this.store.setGruposData(
						data.grupos,
						data.estudiantesSinGrupo,
						data.maxEstudiantesPorGrupo,
					);
					this.store.setSaving(false);
				},
				error: () => this.store.setSaving(false),
			});
	}

	// #endregion

	// #region CRUD Grupos

	/** Create group with WAL → quirurgical add on commit (server returns full DTO). */
	crearGrupo(nombre: string): void {
		const contenidoId = this.store.contenidoId();
		if (!contenidoId) return;

		const dto: CrearGrupoDto = { cursoContenidoId: contenidoId, nombre };
		this.store.setSaving(true);

		this.wal.execute<GrupoContenidoDto>({
			operation: 'CREATE',
			resourceType: 'grupoContenido',
			endpoint: this.grupoUrl,
			method: 'POST',
			payload: dto,
			http$: () => this.api.crearGrupo(dto),
			onCommit: (grupo) => {
				this.store.addGrupo(grupo);
				this.store.setSaving(false);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'crear grupo');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
		});
	}

	/** Rename group with WAL → quirurgical update. */
	actualizarGrupo(grupoId: number, dto: ActualizarGrupoDto): void {
		const snapshot = this.store.grupos().find((g) => g.id === grupoId);
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'grupoContenido',
			resourceId: grupoId,
			endpoint: `${this.grupoUrl}/${grupoId}`,
			method: 'PUT',
			payload: dto,
			http$: () => this.api.actualizarGrupo(grupoId, dto),
			onCommit: () => {
				this.store.updateGrupoNombre(grupoId, dto.nombre);
				this.store.setSaving(false);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'actualizar grupo');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => this.store.updateGrupoNombre(grupoId, dto.nombre),
				rollback: () => {
					if (snapshot) this.store.updateGrupoNombre(grupoId, snapshot.nombre);
				},
			},
		});
	}

	/** Delete group with WAL → optimistic removal + rollback. */
	eliminarGrupo(grupoId: number): void {
		const snapshotGrupos = this.store.grupos().map((g) => ({ ...g }));
		const snapshotSinGrupo = [...this.store.estudiantesSinGrupo()];
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'grupoContenido',
			resourceId: grupoId,
			endpoint: `${this.grupoUrl}/${grupoId}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.eliminarGrupo(grupoId),
			onCommit: () => {
				this.store.setSaving(false);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'eliminar grupo');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => this.store.removeGrupo(grupoId),
				rollback: () => this.store.setGruposData(snapshotGrupos, snapshotSinGrupo, this.store.maxEstudiantesPorGrupo()),
			},
		});
	}

	/** Assign students to group with WAL → refetch on commit. */
	asignarEstudiantes(grupoId: number, dto: AsignarEstudiantesGrupoDto): void {
		this.store.setSaving(true);

		// CUSTOM: el WAL fusiona los UPDATE con la misma clave y descartaría una operación en cola.
		this.wal.execute({
			operation: 'CUSTOM',
			resourceType: 'grupoContenido',
			resourceId: grupoId,
			endpoint: `${this.grupoUrl}/${grupoId}/estudiantes`,
			method: 'POST',
			payload: dto,
			http$: () => this.api.asignarEstudiantes(grupoId, dto),
			onCommit: () => {
				this.refetchGrupos();
				this.store.closeAsignarDialog();
			},
			onError: (err) => {
				this.errHandler.handle(err, 'asignar estudiantes');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => this.store.closeAsignarDialog(),
				rollback: () => this.store.openAsignarDialog(grupoId),
			},
		});
	}

	/** Remove student from group with WAL → refetch on commit. */
	removerEstudiante(grupoId: number, estudianteId: number): void {
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'CUSTOM',
			resourceType: 'grupoContenido',
			resourceId: grupoId,
			endpoint: `${this.grupoUrl}/${grupoId}/estudiante/${estudianteId}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.removerEstudianteDeGrupo(grupoId, estudianteId),
			onCommit: () => this.refetchGrupos(),
			onError: (err) => {
				this.errHandler.handle(err, 'remover estudiante');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => this.store.removeEstudianteOptimistic(estudianteId, grupoId),
				rollback: () => this.refetchGrupos(),
			},
		});
	}

	/** Drag-drop: assign and unassign are optimistic; a move between groups waits for the server. */
	dropEstudiante(data: { estudianteId: number; fromGrupoId: number | null; toGrupoId: number | null }): void {
		const { estudianteId, fromGrupoId, toGrupoId } = data;
		if (fromGrupoId !== null && toGrupoId !== null) {
			this.moverEstudiante(estudianteId, fromGrupoId, toGrupoId);
			return;
		}

		const request = this.buildDropRequest(estudianteId, fromGrupoId, toGrupoId);
		if (!request) return;

		const snapshotGrupos = this.store.grupos().map((g) => ({ ...g, estudiantes: [...g.estudiantes] }));
		const snapshotSinGrupo = [...this.store.estudiantesSinGrupo()];

		this.wal.execute({
			operation: 'CUSTOM',
			resourceType: 'grupoContenido',
			endpoint: request.endpoint,
			method: request.method,
			payload: request.payload,
			http$: request.http$,
			onCommit: () => this.refetchGrupos(),
			onError: (err) => this.errHandler.handle(err, 'mover estudiante'),
			optimistic: {
				apply: () => this.applyDropOptimistic(estudianteId, fromGrupoId, toGrupoId),
				rollback: () => this.store.setGruposData(snapshotGrupos, snapshotSinGrupo, this.store.maxEstudiantesPorGrupo()),
			},
		});
	}

	/**
	 * Mover son dos peticiones (quitar y asignar) y el envío optimista del WAL solo manda `endpoint`:
	 * por eso es server-confirmed, que ejecuta `http$`. No hay INV de grupos que citar.
	 */
	private moverEstudiante(estudianteId: number, fromGrupoId: number, toGrupoId: number): void {
		// El servidor rechaza asignar a un grupo lleno, y para entonces ya habría quitado al estudiante.
		const max = this.store.maxEstudiantesPorGrupo();
		const destino = this.store.grupos().find((g) => g.id === toGrupoId);
		if (max && destino && destino.estudiantes.length >= max) {
			this.errorHandler.showWarning('Grupo lleno', `"${destino.nombre}" ya llegó al máximo por grupo (${max}).`);
			return;
		}

		this.wal.execute({
			operation: 'CUSTOM',
			resourceType: 'grupoContenido',
			endpoint: `${this.grupoUrl}/${fromGrupoId}/estudiante/${estudianteId}`,
			method: 'DELETE',
			payload: null,
			consistencyLevel: 'server-confirmed',
			http$: () => {
				// Aquí y no antes: sin conexión el WAL no llama a ningún callback que libere `saving`.
				this.store.setSaving(true);
				return this.api.removerEstudianteDeGrupo(fromGrupoId, estudianteId).pipe(
					switchMap(() => this.asignarTrasQuitar(estudianteId, toGrupoId)),
				);
			},
			onCommit: () => this.refetchGrupos(),
			onError: (err) => {
				this.errHandler.handle(err, 'mover estudiante');
				this.refetchGrupos();
			},
		});
	}

	private asignarTrasQuitar(estudianteId: number, toGrupoId: number) {
		return this.api.asignarEstudiantes(toGrupoId, { estudianteIds: [estudianteId] }).pipe(
			catchError((err) => {
				this.errorHandler.showWarning(
					'Estudiante sin grupo',
					'Salió de su grupo, pero no se pudo asignar al nuevo. Asígnalo otra vez.',
				);
				return throwError(() => err);
			}),
		);
	}

	private buildDropRequest(estudianteId: number, fromGrupoId: number | null, toGrupoId: number | null) {
		if (fromGrupoId === null && toGrupoId !== null) {
			return {
				endpoint: `${this.grupoUrl}/${toGrupoId}/estudiantes`,
				method: 'POST' as const,
				payload: { estudianteIds: [estudianteId] },
				http$: () => this.api.asignarEstudiantes(toGrupoId, { estudianteIds: [estudianteId] }),
			};
		}
		if (fromGrupoId !== null && toGrupoId === null) {
			return {
				endpoint: `${this.grupoUrl}/${fromGrupoId}/estudiante/${estudianteId}`,
				method: 'DELETE' as const,
				payload: null,
				http$: () => this.api.removerEstudianteDeGrupo(fromGrupoId, estudianteId),
			};
		}
		return null;
	}

	private applyDropOptimistic(estudianteId: number, fromGrupoId: number | null, toGrupoId: number | null): void {
		if (fromGrupoId === null && toGrupoId !== null) {
			this.store.assignEstudianteOptimistic(estudianteId, toGrupoId);
		} else if (fromGrupoId !== null && toGrupoId === null) {
			this.store.removeEstudianteOptimistic(estudianteId, fromGrupoId);
		}
	}

	/** Configure max students per group with WAL → quirurgical update. */
	configurarMaxEstudiantes(max: number | null): void {
		const contenidoId = this.store.contenidoId();
		if (!contenidoId) return;

		const prevMax = this.store.maxEstudiantesPorGrupo();
		const dto: ConfigurarMaxEstudiantesDto = { maxEstudiantesPorGrupo: max };
		this.store.setSaving(true);

		// CUSTOM: contenidoId y grupoId comparten clave de fusión en el WAL.
		this.wal.execute({
			operation: 'CUSTOM',
			resourceType: 'grupoContenido',
			resourceId: contenidoId,
			endpoint: `${this.grupoUrl}/contenido/${contenidoId}/config`,
			method: 'PUT',
			payload: dto,
			http$: () => this.api.configurarMaxEstudiantes(contenidoId, dto),
			onCommit: () => {
				this.store.setMaxEstudiantes(max);
				this.store.setSaving(false);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'configurar máximo de estudiantes');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => this.store.setMaxEstudiantes(max),
				rollback: () => this.store.setMaxEstudiantes(prevMax),
			},
		});
	}

	// #endregion

	// #region Comandos de UI
	openAsignarDialog(grupoId: number): void {
		this.store.openAsignarDialog(grupoId);
	}
	closeAsignarDialog(): void { this.store.closeAsignarDialog(); }
	openConfirmDialog(): void { this.store.openConfirmDialog(); }
	closeConfirmDialog(): void { this.store.closeConfirmDialog(); }
	resetGrupos(): void { this.store.reset(); }
	// #endregion
}
