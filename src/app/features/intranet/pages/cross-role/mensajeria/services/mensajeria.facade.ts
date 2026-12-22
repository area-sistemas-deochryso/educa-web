import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { logger, createLoader, facadeErrorHandler } from '@core/helpers';
import { AuthService, ErrorHandlerService, WalFacadeHelper } from '@core/services';
import { SignalRService } from '@core/services/signalr';
import { environment } from '@config';
import {
	CrearConversacionDto,
	EnviarMensajeDto,
	EnviarMensajeResponseDto,
	MensajeDto,
} from '@data/models';
import { SalonMensajeriaApiService } from './mensajeria-api.service';
import { SalonMensajeriaStore } from './mensajeria.store';
import { PendingSends } from './pending-sends';

const FORO_PREFIX = 'Foro:';

// WAL cross-tab refetch: NO aplica. SignalR provee tiempo real cross-tab para mensajes;
// el WAL solo cubre la queue offline. Ver brief 091 §E y rules/optimistic-ui.md.
@Injectable({ providedIn: 'root' })
export class SalonMensajeriaFacade {
	// #region Dependencias
	private readonly api = inject(SalonMensajeriaApiService);
	private readonly store = inject(SalonMensajeriaStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly wal = inject(WalFacadeHelper);
	private readonly destroyRef = inject(DestroyRef);
	private readonly signalR = inject(SignalRService);
	private readonly auth = inject(AuthService);
	private readonly conversacionUrl = `${environment.apiUrl}/api/conversaciones`;
	private readonly errHandler = facadeErrorHandler({
		tag: 'SalonMensajeriaFacade',
		errorHandler: this.errorHandler,
	});
	private readonly conversacionesLoader = createLoader({
		tag: 'SalonMensajeriaFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setConversacionesLoading(loading),
	});
	private readonly detalleLoader = createLoader({
		tag: 'SalonMensajeriaFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setDetalleLoading(loading),
	});
	// #endregion

	// #region Estado privado
	private currentConversacionId: number | null = null;
	private signalRInitialized = false;
	/** Timestamp of last successful conversaciones fetch (prevents rapid refetch). */
	private lastConversacionesFetchMs = 0;
	private static readonly REFETCH_THROTTLE_MS = 5_000;
	private readonly pendingSends = new PendingSends();
	/** Contador incremental de ids temporales (negativos): `-Date.now()` colisiona con dos envíos en el mismo ms. */
	private nextTempId = -1;
	// #endregion

	// #region Estado expuesto
	readonly foroVm = this.store.foroVm;
	readonly mensajeriaVm = this.store.mensajeriaVm;
	// #endregion

	// #region SignalR setup
	private initSignalR(): void {
		if (this.signalRInitialized) return;
		this.signalRInitialized = true;

		this.signalR.nuevoMensaje$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((mensaje) => {
				// Mensajes propios ya se aplican vía el onCommit del POST (WAL) —
				// el eco de SignalR llega con un id que no matchea el tempId optimista
				// y duplicaba la burbuja. Ver brief 418 F5.
				if (mensaje.remitenteDni === this.auth.currentUser?.dni) return;
				const ownTempId = this.pendingSends.take(mensaje.contenido, this.currentConversacionId);
				if (ownTempId !== null) {
					this.store.replaceTempMensaje(ownTempId, mensaje.id);
					return;
				}

				this.store.addMensaje({ ...mensaje, esMio: false });
			});
	}

	/** Best-effort SignalR join — chat works via HTTP even if SignalR fails */
	private async joinConversacion(id: number): Promise<void> {
		try {
			this.initSignalR();

			if (this.currentConversacionId && this.currentConversacionId !== id) {
				await this.signalR.leaveConversacion(this.currentConversacionId);
			}
			this.currentConversacionId = id;
			await this.signalR.joinConversacion(id);
		} catch {
			logger.warn('SalonMensajeriaFacade: SignalR join falló, mensajería funciona sin real-time');
		}
	}

	private async leaveCurrentConversacion(): Promise<void> {
		try {
			if (this.currentConversacionId) {
				await this.signalR.leaveConversacion(this.currentConversacionId);
				this.currentConversacionId = null;
			}
		} catch {
			this.currentConversacionId = null;
		}
	}
	// #endregion

	// #region Foro commands
	/**
	 * Find or create the foro conversation for a salon.
	 * Resolves the foro conversation (with detail) for the horario in a single request.
	 * If not found, creates it with all students as participants.
	 */
	initForo(salonDescripcion: string, estudiantesDni: string[], horarioId: number): void {
		if (this.store.foroLoading()) return;
		this.store.setForoLoading(true);
		this.store.setConversacionDetalle(null);
		this.store.setCurrentHorarioId(horarioId);

		this.api
			.obtenerForo(horarioId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (foro) => {
					if (foro) {
						this.store.setForoConversacionId(foro.id);
						this.store.setConversacionDetalle(foro);
						this.store.setForoLoading(false);
						this.joinConversacion(foro.id);
					} else if (salonDescripcion && estudiantesDni.length > 0) {
						const foroAsunto = `${FORO_PREFIX} ${salonDescripcion}`;
						this.crearForoConversacion(foroAsunto, estudiantesDni, horarioId);
					} else {
						// Read-only student or no students — nothing to create
						this.store.setForoLoading(false);
					}
				},
				error: (err) => {
					this.errHandler.handle(err, 'cargar foro');
					this.store.setForoLoading(false);
				},
			});
	}

	refreshForo(): void {
		const foroId = this.store.foroConversacionId();
		if (foroId) {
			this.loadConversacionDetalle(foroId);
		}
	}
	// #endregion

	// #region Mensajería commands
	loadConversaciones(horarioId?: number, force = false): void {
		if (this.store.conversacionesLoading()) return;

		// Skip refetch if data was loaded recently (prevents rapid back→open→back floods)
		const now = Date.now();
		if (!force && now - this.lastConversacionesFetchMs < SalonMensajeriaFacade.REFETCH_THROTTLE_MS) {
			return;
		}

		this.store.setCurrentHorarioId(horarioId ?? null);

		this.store.setErrores({ conversacionesError: false });
		this.conversacionesLoader.run(this.api.listarConversaciones(horarioId), {
			action: 'cargar conversaciones',
			onError: () => this.store.setErrores({ conversacionesError: true }),
			onData: (conversaciones) => {
				this.store.setConversaciones(conversaciones);
				this.lastConversacionesFetchMs = Date.now();
			},
		});

		this.loadDestinatarios();
	}

	loadDestinatarios(): void {
		if (this.store.destinatarios().length > 0) return;
		this.store.setErrores({ destinatariosError: false });

		this.api
			.getDestinatarios()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (data) => {
					const all = [...data.profesores, ...data.estudiantes, ...data.companeros];
					this.store.setDestinatarios(all);
					this.store.setProfesoresDisponibles(data.profesores);
				},
				error: (err) => {
					logger.error('SalonMensajeriaFacade: Error al cargar destinatarios', err);
					this.store.setErrores({ destinatariosError: true });
				},
			});
	}

	openConversacion(id: number): void {
		this.store.setVistaDetalle(true);
		this.loadConversacionDetalle(id);
		this.api
			.marcarLeido(id)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => this.store.marcarConversacionLeida(id));
	}

	backToList(): void {
		this.leaveCurrentConversacion();
		this.store.setVistaDetalle(false);
		this.store.setConversacionDetalle(null);
		const horarioId = this.store.currentHorarioId();
		this.loadConversaciones(horarioId ?? undefined);
	}

	/** Create conversation with WAL → multi-step: create then load detail. */
	crearConversacion(dto: CrearConversacionDto, alCrear?: () => void): void {
		if (this.store.sending()) return;
		this.store.setSending(true);

		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'conversaciones',
			endpoint: `${this.conversacionUrl}/crear`,
			method: 'POST',
			payload: dto,
			// The sync engine sends the request itself and hands the raw response to onCommit (`http$` is only the
			// fallback without WAL), so the detail has to be requested here and not chained inside `http$`.
			http$: () => this.api.crearConversacion(dto),
			onCommit: ({ conversacionId }) => {
				this.store.setVistaDetalle(true);
				this.store.setConversacionDetalle(null);
				this.loadConversacionDetalle(conversacionId);
				this.store.setSending(false);
				alCrear?.();
				// El split-view muestra lista + detalle a la vez, pero este flujo navega
				// directo al detalle sin pasar por backToList() — sin este refetch la
				// conversación recién creada no aparece en la lista hasta recargar la página
				// o hacer click manual en el ícono de refresco.
				this.loadConversaciones(this.store.currentHorarioId() ?? undefined, true);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'crear conversación');
				this.store.setSending(false);
			},
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
		});
	}
	// #endregion

	// #region Shared commands

	/** Send message with WAL → optimistic add + rollback on failure. */
	enviarMensaje(conversacionId: number, contenido: string): void {
		this.store.setSending(true);
		const dto: EnviarMensajeDto = { conversacionId, contenido };
		const userDni = this.auth.currentUser?.dni ?? '';
		const userName = this.auth.currentUser?.nombreCompleto ?? '';

		// Temporary ID for optimistic add (replaced by server ID on commit or SignalR dedup)
		const tempId = this.nextTempId--;
		this.pendingSends.add(tempId, contenido, conversacionId);
		const optimisticMensaje: MensajeDto = {
			id: tempId,
			remitenteDni: userDni,
			remitenteNombre: userName,
			contenido,
			fechaEnvio: new Date().toISOString(),
			esMio: true,
		};

		this.wal.execute<EnviarMensajeResponseDto>({
			operation: 'CREATE',
			resourceType: 'conversaciones',
			endpoint: `${this.conversacionUrl}/mensaje`,
			method: 'POST',
			payload: dto,
			http$: () => this.api.enviarMensaje(dto),
			onCommit: (response) => {
				// Replace temp message with server-confirmed ID
				this.store.replaceTempMensaje(tempId, response.mensajeId);
				this.pendingSends.remove(tempId);
				this.store.setSending(false);
			},
			onError: (err) => {
				this.pendingSends.remove(tempId);
				this.errHandler.handle(err, 'enviar mensaje');
				this.store.setSending(false);
			},
			optimistic: {
				apply: () => {
					this.store.addMensaje(optimisticMensaje);
				},
				rollback: () => {
					this.store.removeMensaje(tempId);
				},
			},
		});
	}

	reset(): void {
		this.leaveCurrentConversacion();
		this.store.reset();
		this.lastConversacionesFetchMs = 0;
	}
	// #endregion

	// #region Helpers privados
	private crearForoConversacion(
		asunto: string,
		estudiantesDni: string[],
		horarioId: number,
	): void {
		const dto: CrearConversacionDto = {
			asunto,
			destinatariosDni: estudiantesDni,
			// Sin mensaje inicial: el foro nace vacío y el profesor decide qué publicar (H19, brief 805).
			horarioId,
		};

		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'conversaciones',
			endpoint: `${this.conversacionUrl}/crear`,
			method: 'POST',
			payload: dto,
			http$: () => this.api.crearConversacion(dto),
			optimistic: {
				apply: () => this.store.setForoLoading(true),
				rollback: () => this.store.setForoLoading(false),
			},
			onCommit: (response) => {
				this.store.setForoConversacionId(response.conversacionId);
				this.loadConversacionDetalle(response.conversacionId);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'crear foro');
				this.store.setForoLoading(false);
			},
		});
	}

	private loadConversacionDetalle(id: number): void {
		if (this.store.detalleLoading()) return;

		this.store.setErrores({ detalleError: false });
		this.detalleLoader.run(this.api.obtenerConversacion(id), {
			action: 'cargar conversación',
			onData: (detalle) => {
				this.store.setConversacionDetalle(detalle);
				this.store.setForoLoading(false);
				this.joinConversacion(id);
			},
			onError: () => this.store.marcarErrorDetalle(),
		});
	}

	// #endregion
}
