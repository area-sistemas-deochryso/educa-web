import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, Subject, EMPTY } from 'rxjs';
import { switchMap, debounceTime, distinctUntilChanged, catchError, tap } from 'rxjs/operators';

import { logger, createLoader, facadeErrorHandler } from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import { environment } from '@config';
import { HealthPermissionsApiService } from './health-permissions-api.service';
import { HealthPermissionsStore } from './health-permissions.store';
import { CreateHealthExitRequest, SymptomDto, ValidateDatesRequest } from '@features/intranet/pages/profesor/models';

@Injectable({ providedIn: 'root' })
export class HealthPermissionsFacade {
	// #region Dependencias
	private api = inject(HealthPermissionsApiService);
	private store = inject(HealthPermissionsStore);
	private destroyRef = inject(DestroyRef);
	private wal = inject(WalFacadeHelper);
	private crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly apiUrl = `${environment.apiUrl}/api/permisos-salud`;
	private readonly resumenLoader = createLoader({
		tag: 'HealthPermissionsFacade',
		destroyRef: this.destroyRef,
		errHandler: facadeErrorHandler({ tag: 'HealthPermissionsFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this.store.setLoading(loading),
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Validacion de fechas (debounced)
	private validateTrigger$ = new Subject<ValidateDatesRequest>();

	constructor() {
		this.validateTrigger$
			.pipe(
				debounceTime(500),
				distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
				tap(() => this.store.clearFechasValidacion()),
				switchMap((dto) =>
					this.api.validarFechas(dto).pipe(
						catchError((err) => {
							logger.error('Error validando fechas', err);
							return EMPTY;
						}),
					),
				),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((result) => this.store.setFechasValidacion(result));

		const reloadCurrent = () => {
			if (this._salonId !== null) this.loadResumen(this._salonId);
		};
		this.crossTabRefetch.subscribe({
			resourceType: 'permisos-salud-salida',
			refetchItems: reloadCurrent,
			destroyRef: this.destroyRef,
		});
		this.crossTabRefetch.subscribe({
			resourceType: 'permisos-salud-justificacion',
			refetchItems: reloadCurrent,
			destroyRef: this.destroyRef,
		});
	}
	// #endregion

	// #region Carga de datos
	private _salonId: number | null = null;

	loadResumen(salonId: number): void {
		if (this.store.loading()) return;
		this._salonId = salonId;

		const requests$ = this.store.sintomas().length > 0
			? forkJoin({
					resumen: this.api.getResumen(salonId),
					estudiantes: this.api.getEstudiantes(salonId),
				})
			: forkJoin({
					resumen: this.api.getResumen(salonId),
					estudiantes: this.api.getEstudiantes(salonId),
					sintomas: this.api.getSintomas(),
				});

		this.resumenLoader.run(requests$, {
			action: 'cargar resumen de permisos salud',
			notify: false,
			onData: (result) => {
				this.store.setPermisosSalida(result.resumen.permisosSalida);
				this.store.setJustificaciones(result.resumen.justificaciones);
				this.store.setEstudiantes(result.estudiantes);
				if ('sintomas' in result) {
					this.store.setSintomas((result as { sintomas: SymptomDto[] }).sintomas);
				}
			},
		});
	}
	// #endregion

	// #region Permiso de salida
	crearPermisoSalida(dto: CreateHealthExitRequest): void {
		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'permisos-salud-salida',
			endpoint: `${this.apiUrl}/salida`,
			method: 'POST',
			payload: dto,
			http$: () => this.api.crearPermisoSalida(dto),
			optimistic: {
				apply: () => this.store.closeExitDialog(),
				rollback: () => {},
			},
			onCommit: (permiso) => {
				this.store.addPermisoSalida(permiso);
				logger.log('Permiso de salida creado');
			},
			onError: (err) => logger.error('Error creando permiso de salida', err),
		});
	}

	anularPermisoSalida(id: number): void {
		const cached = this.store.getPermisoSalidaById(id);

		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'permisos-salud-salida',
			resourceId: id,
			endpoint: `${this.apiUrl}/salida/${id}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.anularPermisoSalida(id),
			optimistic: {
				apply: () => this.store.removePermisoSalida(id),
				rollback: () => { if (cached) this.store.addPermisoSalida(cached); },
			},
			onCommit: () => logger.log('Permiso de salida anulado'),
			onError: (err) => logger.error('Error anulando permiso', err),
		});
	}
	// #endregion

	// #region Justificacion medica
	crearJustificacion(formData: FormData): void {
		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'permisos-salud-justificacion',
			endpoint: `${this.apiUrl}/justificacion`,
			method: 'POST',
			payload: formData,
			http$: () => this.api.crearJustificacion(formData),
			optimistic: {
				apply: () => this.store.closeJustificationDialog(),
				rollback: () => {},
			},
			onCommit: (justificacion) => {
				this.store.addJustificacion(justificacion);
				logger.log('Justificación médica creada');
			},
			onError: (err) => logger.error('Error creando justificación', err),
		});
	}

	anularJustificacion(id: number): void {
		const cached = this.store.getJustificacionById(id);

		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'permisos-salud-justificacion',
			resourceId: id,
			endpoint: `${this.apiUrl}/justificacion/${id}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.anularJustificacion(id),
			optimistic: {
				apply: () => this.store.removeJustificacion(id),
				rollback: () => { if (cached) this.store.addJustificacion(cached); },
			},
			onCommit: () => logger.log('Justificación médica anulada'),
			onError: (err) => logger.error('Error anulando justificación', err),
		});
	}

	validarFechas(estudianteId: number, fechas: Date[]): void {
		if (!fechas.length) {
			this.store.clearFechasValidacion();
			return;
		}

		this.validateTrigger$.next({
			estudianteId,
			fechas: fechas.map((f) => f.toISOString().split('T')[0]),
		});
	}
	// #endregion

	// #region UI
	openExitDialog(): void {
		this.store.openExitDialog();
	}

	closeExitDialog(): void {
		this.store.closeExitDialog();
	}

	openJustificationDialog(): void {
		this.store.openJustificationDialog();
	}

	closeJustificationDialog(): void {
		this.store.closeJustificationDialog();
	}
	// #endregion
}
