/* eslint-disable max-lines -- Razón: el componente ya rozaba el límite (301 líneas); los guards de ciclo de vida (destroyed, takeUntilDestroyed, timer de conexión) suman ~14 líneas cohesivas con el manejo de Jitsi. Partirlo fragmentaría el flujo token→script→init sin ganancia real. */
// #region Imports
import {
	Component,
	ChangeDetectionStrategy,
	inject,
	DestroyRef,
	OnInit,
	OnDestroy,
	ElementRef,
	viewChild,
	signal,
	input,
	computed,
	HostListener,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { logger, resolveErrorMessage } from '@core/helpers';
import { ErrorHandlerService } from '@core/services';
import { VideoconferenciasFacade } from '../../services/videoconferencias.facade';
import {
	JitsiApi,
	MODERATOR_TOOLBAR_BUTTONS,
	PARTICIPANT_TOOLBAR_BUTTONS,
	ParticipantInfo,
	addParticipant,
	buildJitsiOptions,
	countStaff,
	countTeachers,
	decodeJwtExp,
	normalizeName,
	reconcileParticipantRoles,
	removeParticipant,
	renameParticipant,
	setParticipantModerator,
} from './jitsi-api.types';
import { startPresenciaHeartbeat } from './presencia-heartbeat';
import { EduButton, EduSpinner } from '@edu-ui';

// #endregion

declare const JitsiMeetExternalAPI: new (domain: string, options: Record<string, unknown>) => JitsiApi;

/** Avisar (con opción de reconectar) 5 min antes de que expire el JWT de JaaS. */
const EXPIRY_WARNING_MARGIN_MS = 5 * 60 * 1000;

@Component({
	selector: 'app-videoconferencia-sala',
	standalone: true,
	imports: [EduButton, EduSpinner],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './videoconferencia-sala.component.html',
	styleUrl: './videoconferencia-sala.component.scss',
})
export class VideoconferenciaSalaComponent implements OnInit, OnDestroy {
	// #region Dependencias
	private readonly facade = inject(VideoconferenciasFacade);
	private readonly hostEl = inject(ElementRef);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly destroyRef = inject(DestroyRef);
	// #endregion

	// #region Inputs
	readonly roomName = input.required<string>();
	readonly cursoNombre = input.required<string>();
	readonly profesorNombreCompleto = input<string | null>(null);
	/** Token ya emitido vía excepción del moderador — si viene seteado, se salta el GET normal (que volvería a fallar por la misma razón que disparó la excepción). */
	readonly preFetchedToken = input<{ jwt: string; appId: string } | null>(null);
	/** Horario de la sala: el moderador reporta su presencia contra este id mientras está dentro. */
	readonly horarioId = input.required<number>();
	/** Estado inicial elegido en la pantalla previa del estudiante; por defecto entra con ambos apagados. */
	readonly inicio = input({ audioMuted: true, videoMuted: true });
	// #endregion

	// #region Estado local
	readonly jitsiContainer = viewChild<ElementRef<HTMLDivElement>>('jitsiContainer');
	readonly connecting = signal(true);
	readonly connectingStep = signal<'auth' | 'script' | 'joining'>('auth');
	readonly errorMsg = signal<string | null>(null);
	readonly isFullscreen = signal(false);
	readonly syncingParticipants = signal(false);

	private jitsiApi: JitsiApi | null = null;
	private expiryWarningTimer: ReturnType<typeof setTimeout> | null = null;
	private stopPresencia: (() => void) | null = null;
	private connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
	/** Una respuesta o carga de script tardía no debe armar timers ni inyectar Jitsi tras salir de la sala. */
	private destroyed = false;
	// #endregion

	// #region Participantes
	private readonly _participants = signal<Map<string, ParticipantInfo>>(new Map());
	private readonly _selfJoined = signal(false);

	readonly totalParticipants = computed(() => {
		const count = this._participants().size;
		return this._selfJoined() ? count + 1 : count;
	});

	private readonly profesorNormalized = computed(() => normalizeName(this.profesorNombreCompleto()));

	readonly teacherCount = computed(() =>
		countTeachers(
			this._participants(),
			this.profesorNormalized(),
			this._selfJoined() && this.facade.isProfesor(),
		),
	);

	readonly staffCount = computed(() =>
		countStaff(
			this._participants(),
			this.profesorNormalized(),
			this._selfJoined() && this.facade.isModerator() && !this.facade.isProfesor(),
		),
	);

	readonly studentCount = computed(
		() => this.totalParticipants() - this.teacherCount() - this.staffCount(),
	);
	// #endregion

	// #region Lifecycle
	ngOnInit(): void {
		this.fetchTokenAndLoad();
	}

	ngOnDestroy(): void {
		this.destroyed = true;
		this.exitFullscreen();
		this.disposeJitsi();
	}
	// #endregion

	// #region Event handlers
	onVolver(): void {
		this.exitFullscreen();
		this.disposeJitsi();
		this.facade.leaveSala();
	}

	onToggleFullscreen(): void {
		if (this.isFullscreen()) {
			this.exitFullscreen();
		} else {
			this.enterFullscreen();
		}
	}

	onRefreshParticipants(): void {
		this.syncParticipantRoles();
	}

	/** Sincronizar signal cuando el usuario sale con ESC o F11 */
	@HostListener('document:fullscreenchange')
	onFullscreenChange(): void {
		this.isFullscreen.set(!!document.fullscreenElement);
	}
	// #endregion

	// #region Fullscreen
	private enterFullscreen(): void {
		const el = this.hostEl.nativeElement as HTMLElement;
		el.requestFullscreen?.().catch(() => {
			// Fallback silencioso si el navegador bloquea fullscreen
		});
	}

	private exitFullscreen(): void {
		if (document.fullscreenElement) {
			document.exitFullscreen?.().catch(() => {});
		}
	}
	// #endregion

	// #region Jitsi integration
	/** Obtiene JWT + appId del backend antes de cargar el script de JaaS */
	private fetchTokenAndLoad(): void {
		this.connectingStep.set('auth');

		const preFetched = this.preFetchedToken();
		if (preFetched) {
			this.onTokenObtained(preFetched.appId, preFetched.jwt);
			return;
		}

		this.facade.getJaaSToken(this.roomName()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (response) => this.onTokenObtained(response.appId, response.jwt),
			error: (err) => {
				// Cubre la carrera "el estado mostrado en la tarjeta quedó desactualizado" (ej. el
				// profesor deshabilitó la sala mientras el estudiante tenía la tarjeta abierta): el
				// mensaje refleja el errorCode real del gate en vez de un genérico.
				this.errorMsg.set(resolveErrorMessage(err, 'No se pudo obtener acceso a la sala'));
				this.connecting.set(false);
			},
		});
	}

	/** Camino común tras obtener token (fetch inicial, excepción del moderador o reconexión). */
	private onTokenObtained(appId: string, jwt: string): void {
		if (this.destroyed) return;
		if (!appId) {
			this.errorMsg.set('Servicio de videoconferencia no configurado');
			this.connecting.set(false);
			return;
		}
		this.connectingStep.set('script');
		this.scheduleExpiryWarning(jwt);
		this.loadJitsiScript(appId, jwt);
	}

	/** Avisa antes de que expire el JWT (BE lo dimensiona al fin de la clase + margen) con opción de reconectar. */
	private scheduleExpiryWarning(jwt: string): void {
		this.clearExpiryTimer();

		const exp = decodeJwtExp(jwt);
		if (!exp) return;

		const msUntilWarning = exp * 1000 - Date.now() - EXPIRY_WARNING_MARGIN_MS;
		if (msUntilWarning <= 0) return;

		this.expiryWarningTimer = setTimeout(() => {
			this.errorHandler.showWarning(
				'Sesión por expirar',
				'La videollamada va a desconectarse en unos minutos por vencimiento de la sesión. Reconecta para seguir sin cortes.',
				15000,
				{ label: 'Reconectar', callback: () => this.reconnect() },
			);
		}, msUntilWarning);
	}

	/** Obtiene un JWT nuevo y reinicia Jitsi en el mismo contenedor, sin recargar la página. */
	private reconnect(): void {
		this.connecting.set(true);
		this.connectingStep.set('auth');
		this.errorMsg.set(null);
		this.disposeJitsi();

		this.facade.getJaaSToken(this.roomName()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (response) => this.onTokenObtained(response.appId, response.jwt),
			error: (err) => {
				this.errorMsg.set(resolveErrorMessage(err, 'No se pudo reconectar a la sala'));
				this.connecting.set(false);
			},
		});
	}

	private loadJitsiScript(appId: string, jwt: string): void {
		const scriptUrl = `https://8x8.vc/${appId}/external_api.js`;

		if (typeof JitsiMeetExternalAPI !== 'undefined') {
			this.connectingStep.set('joining');
			this.initJitsi(appId, jwt);
			return;
		}

		const script = document.createElement('script');
		script.src = scriptUrl;
		script.async = true;
		script.onload = () => {
			if (this.destroyed) return;
			this.connectingStep.set('joining');
			this.initJitsi(appId, jwt);
		};
		script.onerror = () => {
			this.errorMsg.set('No se pudo cargar el servicio de videoconferencia');
			this.connecting.set(false);
			logger.error('VideoconferenciaSala: Error al cargar script de JaaS');
		};
		document.head.appendChild(script);
	}

	private initJitsi(appId: string, jwt: string): void {
		if (this.destroyed) return;
		const container = this.jitsiContainer()?.nativeElement;
		if (!container) {
			this.errorMsg.set('Error al inicializar la sala');
			this.connecting.set(false);
			return;
		}

		const toolbarButtons = this.facade.isModerator() ? MODERATOR_TOOLBAR_BUTTONS : PARTICIPANT_TOOLBAR_BUTTONS;

		try {
			this.jitsiApi = new JitsiMeetExternalAPI('8x8.vc', buildJitsiOptions({
				appId,
				roomName: this.roomName(),
				parentNode: container,
				jwt,
				displayName: this.facade.displayName() || '',
				cursoNombre: this.cursoNombre(),
				toolbarButtons,
				inicio: this.inicio(),
			}));

			this.setupJitsiEvents();

			// Fallback: si Jitsi nunca conecta en 10s, avisar en vez de spinner mudo (P10 DEP-9).
			this.connectTimeoutTimer = setTimeout(() => {
				this.connectTimeoutTimer = null;
				if (this.connecting()) this.errorMsg.set('Videoconferencia no disponible temporalmente');
				this.connecting.set(false);
			}, 10000);
		} catch (err) {
			logger.error('VideoconferenciaSala: Error al inicializar Jitsi', err);
			this.errorMsg.set('Error al inicializar la sala de videoconferencia');
			this.connecting.set(false);
		}
	}

	private setupJitsiEvents(): void {
		if (!this.jitsiApi) return;

		this.jitsiApi.addEventListener('videoConferenceJoined', () => {
			this.connecting.set(false);
			this._selfJoined.set(true);
			this.startPresencia();
			// Sincronizar roles de participantes ya presentes en la sala
			this.syncParticipantRoles(1500);
		});

		this.jitsiApi.addEventListener('videoConferenceLeft', () => {
			this.onVolver();
		});

		this.jitsiApi.addEventListener('readyToClose', () => {
			this.onVolver();
		});

		// Tracking de participantes remotos
		this.jitsiApi.addEventListener('participantJoined', (data: unknown) => {
			const { id, displayName } = data as { id: string; displayName: string };
			this._participants.update((map) => addParticipant(map, id, displayName));
			// Re-sync diferido: displayName puede llegar vacío y resolverse con un getParticipantsInfo posterior
			this.syncParticipantRoles(800);
		});

		this.jitsiApi.addEventListener('participantLeft', (data: unknown) => {
			const { id } = data as { id: string };
			this._participants.update((map) => removeParticipant(map, id));
		});

		// Jitsi emite role change cuando el JWT otorga moderator
		this.jitsiApi.addEventListener('participantRoleChanged', (data: unknown) => {
			const { id, role } = data as { id: string; role: string };
			this._participants.update((map) => setParticipantModerator(map, id, role === 'moderator'));
		});

		// Cubre el caso de displayName tardío o renombrado
		this.jitsiApi.addEventListener('displayNameChange', (data: unknown) => {
			const { id, displayname } = data as { id: string; displayname: string };
			if (!id || !displayname) return;
			this._participants.update((map) => renameParticipant(map, id, displayname));
		});
	}

	/** Consulta roles reales de participantes ya presentes en la sala */
	private syncParticipantRoles(delay = 0): void {
		if (!this.jitsiApi) return;

		this.syncingParticipants.set(true);

		const doSync = (): void => {
			try {
				// getParticipantsInfo() del IframeAPI de Jitsi es sincrono — retorna Array, no Promise.
				const info = this.jitsiApi?.getParticipantsInfo() ?? [];
				this._participants.update((map) => reconcileParticipantRoles(info, map));
			} catch {
				// Silencioso: el conteo seguirá basándose en los eventos
			} finally {
				this.syncingParticipants.set(false);
			}
		};

		if (delay > 0) {
			setTimeout(doSync, delay);
		} else {
			doSync();
		}
	}

	/**
	 * Mientras el moderador está dentro de la sala avisa al BE (latido): con la sala habilitada, eso mantiene abierto el
	 * ingreso de estudiantes fuera de horario. Solo el rol moderador — el BE rechaza el latido de cualquier otro.
	 */
	private startPresencia(): void {
		if (!this.facade.isModerator() || this.stopPresencia) return;
		this.stopPresencia = startPresenciaHeartbeat(() => this.facade.sendPresencia(this.horarioId()).subscribe());
	}

	private disposeJitsi(): void {
		this.clearExpiryTimer();
		if (this.connectTimeoutTimer) {
			clearTimeout(this.connectTimeoutTimer);
			this.connectTimeoutTimer = null;
		}
		this.stopPresencia?.();
		this.stopPresencia = null;

		if (this.jitsiApi) {
			try {
				this.jitsiApi.dispose();
			} catch {
				// Jitsi can throw during dispose if already cleaned up
			}
			this.jitsiApi = null;
		}
	}

	private clearExpiryTimer(): void {
		if (!this.expiryWarningTimer) return;
		clearTimeout(this.expiryWarningTimer);
		this.expiryWarningTimer = null;
	}
	// #endregion
}
