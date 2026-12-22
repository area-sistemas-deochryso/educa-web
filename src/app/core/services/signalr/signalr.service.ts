import { Injectable, computed, inject, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { logger } from '@core/helpers';
import { environment } from '@config/environment';
import { SessionCorrelationService } from '@core/services/trace';

// #region Types
export interface SignalRMensaje {
	id: number;
	remitenteDni: string;
	remitenteNombre: string;
	contenido: string;
	fechaEnvio: string;
	esMio: boolean;
}

export interface SignalRTypingEvent {
	conversacionId: number;
	dni: string;
	nombre: string;
}
// #endregion

@Injectable({ providedIn: 'root' })
export class SignalRService {
	// #region Estado privado
	private readonly sessionCorrelation = inject(SessionCorrelationService);
	private connection: signalR.HubConnection | null = null;
	private readonly _connected = signal(false);
	private readonly _reconnecting = signal(false);
	private readonly _wasConnected = signal(false);
	private readonly joinedGroups = new Set<number>();
	// #endregion

	// #region Lecturas públicas
	readonly connected = this._connected.asReadonly();
	readonly reconnecting = this._reconnecting.asReadonly();
	readonly disconnected = computed(() => this._wasConnected() && !this._connected() && !this._reconnecting());
	// #endregion

	// #region Event subjects
	private readonly nuevoMensajeSubject = new Subject<SignalRMensaje>();
	private readonly typingSubject = new Subject<SignalRTypingEvent>();

	readonly nuevoMensaje$ = this.nuevoMensajeSubject.asObservable();
	readonly typing$ = this.typingSubject.asObservable();
	// #endregion

	// #region Connection lifecycle
	private connectPromise: Promise<void> | null = null;

	/** Concurrent callers share one in-flight connect so no HubConnection is orphaned. */
	connect(): Promise<void> {
		if (this.connection?.state === signalR.HubConnectionState.Connected) return Promise.resolve();
		if (this.connectPromise) return this.connectPromise;

		const attempt = this.doConnect().finally(() => {
			if (this.connectPromise === attempt) this.connectPromise = null;
		});
		this.connectPromise = attempt;
		return attempt;
	}

	private async doConnect(): Promise<void> {

		// Netlify no soporta WebSocket upgrade ni SSE persistente (timeout ~26s).
		// Long Polling es el único transporte compatible con Netlify.
		const transport = environment.production
			? signalR.HttpTransportType.LongPolling
			: undefined;

		this.connection = new signalR.HubConnectionBuilder()
			.withUrl(this.sessionCorrelation.hubUrl('/chathub'), {
				withCredentials: true,
				transport,
			})
			.withAutomaticReconnect([0, 2000, 5000, 10000, 30000, 60000])
			.build();

		this.registerHandlers();

		try {
			await this.connection.start();
			this._connected.set(true);
			this._wasConnected.set(true);
			logger.log('SignalR: Conectado al hub');
		} catch (err) {
			logger.error('SignalR: Error al conectar', err);
			throw err;
		}
	}

	async disconnect(): Promise<void> {
		if (!this.connection) return;

		this.joinedGroups.clear();
		this.connection.off('NuevoMensaje');
		this.connection.off('UserTyping');
		try {
			await this.connection.stop();
		} catch (err) {
			logger.error('SignalR: Error al desconectar', err);
		}
		this.connection = null;
		this._connected.set(false);
		this._wasConnected.set(false);
		logger.log('SignalR: Desconectado');
	}
	// #endregion

	// #region Group management
	async joinConversacion(conversacionId: number): Promise<void> {
		if (this.joinedGroups.has(conversacionId)) return;

		try {
			if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) {
				await this.connect();
			}

			if (!this.connection) return;
			await this.connection.invoke('JoinConversacion', conversacionId);
			this.joinedGroups.add(conversacionId);
			logger.log(`SignalR: Unido a conversación ${conversacionId}`);
		} catch (err) {
			logger.error(`SignalR: Error al unirse a conversación ${conversacionId}`, err);
		}
	}

	async leaveConversacion(conversacionId: number): Promise<void> {
		if (!this.connection || !this.joinedGroups.has(conversacionId)) return;

		try {
			await this.connection.invoke('LeaveConversacion', conversacionId);
			this.joinedGroups.delete(conversacionId);
			logger.log(`SignalR: Salió de conversación ${conversacionId}`);
		} catch (err) {
			logger.error(`SignalR: Error al salir de conversación ${conversacionId}`, err);
		}
	}

	async leaveAll(): Promise<void> {
		const groups = [...this.joinedGroups];
		for (const id of groups) {
			await this.leaveConversacion(id);
		}
	}
	// #endregion

	// #region Public event API

	private readonly pendingHandlers: { event: string; callback: (...args: unknown[]) => void }[] = [];

	/**
	 * Register a handler for a named SignalR event. If the connection is not yet
	 * established, the handler is queued and attached on next connect/reconnect.
	 */
	onEvent(event: string, callback: (...args: unknown[]) => void): () => void {
		const entry = { event, callback };
		this.pendingHandlers.push(entry);
		if (this.connection?.state === signalR.HubConnectionState.Connected) {
			this.connection.on(event, callback);
		}

		return () => {
			const idx = this.pendingHandlers.indexOf(entry);
			if (idx !== -1) this.pendingHandlers.splice(idx, 1);
			this.connection?.off(event, callback);
		};
	}

	// #endregion

	// #region Helpers privados
	private registerHandlers(): void {
		if (!this.connection) return;

		// Prevent handler duplication on reconnect
		this.connection.off('NuevoMensaje');
		this.connection.off('UserTyping');

		// Re-attach dynamic handlers registered via onEvent()
		for (const { event, callback } of this.pendingHandlers) {
			this.connection.off(event);
			this.connection.on(event, callback);
		}

		this.connection.on('NuevoMensaje', (raw: Record<string, unknown>) => {
			const mensaje = this.normalizeMensaje(raw);
			logger.log('SignalR: NuevoMensaje recibido', { id: mensaje.id, remitente: mensaje.remitenteNombre });
			this.nuevoMensajeSubject.next(mensaje);
		});

		this.connection.on('UserTyping', (raw: Record<string, unknown>) => {
			const data: SignalRTypingEvent = {
				conversacionId: (raw['conversacionId'] ?? raw['ConversacionId']) as number,
				dni: (raw['dni'] ?? raw['Dni']) as string,
				nombre: (raw['nombre'] ?? raw['Nombre']) as string,
			};
			this.typingSubject.next(data);
		});

		this.connection.onclose((err) => {
			this._connected.set(false);
			this._reconnecting.set(false);
			if (err) {
				const msg = String(err);
				// Stop reconnecting on auth failures — session expired
				if (msg.includes('401') || msg.includes('Unauthorized')) {
					logger.warn('SignalR: Sesión expirada, deteniendo reconexión');
					this.connection?.stop().catch(() => {});
					return;
				}
				logger.warn('SignalR: Conexión cerrada con error', err);
			}
		});

		this.connection.onreconnecting(() => {
			this._connected.set(false);
			this._reconnecting.set(true);
			logger.log('SignalR: Reconectando...');
		});

		this.connection.onreconnected(async () => {
			this._connected.set(true);
			this._reconnecting.set(false);
			logger.log('SignalR: Reconectado');

			// Re-join groups after reconnection
			const groups = [...this.joinedGroups];
			this.joinedGroups.clear();
			for (const id of groups) {
				await this.joinConversacion(id);
			}
		});
	}

	/** Normalizes PascalCase/camelCase property names from SignalR payload */
	private normalizeMensaje(raw: Record<string, unknown>): SignalRMensaje {
		return {
			id: (raw['id'] ?? raw['Id']) as number,
			remitenteDni: (raw['remitenteDni'] ?? raw['RemitenteDni']) as string,
			remitenteNombre: (raw['remitenteNombre'] ?? raw['RemitenteNombre']) as string,
			contenido: (raw['contenido'] ?? raw['Contenido']) as string,
			fechaEnvio: (raw['fechaEnvio'] ?? raw['FechaEnvio']) as string,
			esMio: (raw['esMio'] ?? raw['EsMio'] ?? false) as boolean,
		};
	}
	// #endregion
}
