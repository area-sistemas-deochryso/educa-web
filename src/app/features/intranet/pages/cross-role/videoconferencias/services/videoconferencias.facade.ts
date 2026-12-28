// #region Imports
import { Injectable, inject, DestroyRef, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, of, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { createLoader, facadeErrorHandler, logger, resolveErrorMessage, withRetry } from '@core/helpers';
import { ErrorHandlerService } from '@core/services';
import { AuthService } from '@core/services/auth';
import { UserProfileService } from '@core/services/user';
import { environment } from '@config/environment';
import { canModerateVideoconference, getHorarioEndpoint } from '@shared/models';
import { VideoconferenciasStore } from './videoconferencias.store';
import { AperturaSalaRequest, MomentoClase, VideoconferenciaItem } from './videoconferencias.models';

// #endregion

export interface JaaSTokenResponse {
	jwt: string;
	appId: string;
}

interface HorarioDto {
	id: number;
	cursoId: number;
	cursoNombre: string;
	salonDescripcion: string;
	diaSemana: number;
	diaSemanaDescripcion: string;
	horaInicio: string;
	horaFin: string;
	profesorNombreCompleto: string | null;
	cantidadEstudiantes: number;
	habilitada: boolean;
	aperturaFueraDeHorario: boolean;
	aperturaDesde: string | null;
	aperturaHasta: string | null;
	momentoHoy?: MomentoClase | null;
	salaAbierta?: boolean;
	anio?: number | null;
	gradoSeccionDescripcion?: string | null;
	tieneClaseHoy?: boolean;
	diaActual?: number;
	minutosParaInicio?: number | null;
	minutosParaFin?: number | null;
}

// #region Implementation
@Injectable({ providedIn: 'root' })
export class VideoconferenciasFacade {
	// #region Dependencias
	private readonly http = inject(HttpClient);
	private readonly store = inject(VideoconferenciasStore);
	private readonly userProfile = inject(UserProfileService);
	private readonly authService = inject(AuthService);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly baseUrl = environment.apiUrl;
	private readonly loader = createLoader({
		tag: 'VideoconferenciasFacade',
		destroyRef: this.destroyRef,
		errHandler: facadeErrorHandler({ tag: 'VideoconferenciasFacade', errorHandler: this.errorHandler }),
		setLoading: (loading) => this.store.setLoading(loading),
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	readonly displayName = this.userProfile.displayName;

	readonly isModerator = computed(() => canModerateVideoconference(this.userProfile.userRole()));
	readonly isProfesor = this.userProfile.isProfesor;
	// #endregion

	// #region Comandos de carga
	/**
	 * `strict`: un fallo de carga llega al estado de error en vez de convertirse en lista vacía.
	 * Opt-in: la pantalla del profesor conserva su comportamiento actual (la rediseña F17).
	 */
	loadCursos(options?: { strict?: boolean }): void {
		if (this.store.loading()) return;
		this.store.setError(null);

		// El mismo texto va al toast y al estado de error: se arma acá, no en `facadeErrorHandler`.
		this.loader.run(this.getHorariosByRole(options?.strict ?? false).pipe(withRetry({ tag: 'VideoconferenciasFacade:loadCursos' })), {
			action: 'cargar cursos',
			onData: (horarios) => this.store.setItems(this.mapToItems(horarios)),
			onError: (err) => {
				const message = resolveErrorMessage(err, 'No se pudieron cargar los cursos');
				this.errorHandler.showError('Error', message);
				this.store.setError(message);
			},
			notify: false,
		});
	}

	/**
	 * Recarga los horarios sin spinner ni limpiar el error: el estado de apertura fuera de horario lo evalúa
	 * el BE (presencia del profesor, intervalo vigente) y cambia mientras la página está abierta.
	 */
	refreshCursos(): void {
		if (this.store.loading()) return;

		this.getHorariosByRole()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (horarios) => this.store.setItems(this.mapToItems(horarios)),
			});
	}
	// #endregion

	// #region Comandos de sala
	enterSala(item: VideoconferenciaItem): void {
		this.store.enterSala(item);
	}

	enterSalaConExcepcion(item: VideoconferenciaItem, token: JaaSTokenResponse): void {
		this.store.enterSalaConExcepcion(item, token);
	}

	leaveSala(): void {
		this.store.leaveSala();
	}

	/** Obtiene un JWT firmado del backend para autenticarse con JaaS. */
	getJaaSToken(roomName: string): Observable<JaaSTokenResponse> {
		return this.http
			.get<JaaSTokenResponse>(
				`${this.baseUrl}/api/Videoconferencia/token`,
				{ params: { roomName } },
			)
			.pipe(withRetry({ tag: 'VideoconferenciasFacade:getJaaSToken' }));
	}

	/**
	 * Habilita/deshabilita la sala de un horario (solo rol moderador — el backend re-valida).
	 * `apertura` es obligatoria al habilitar fuera del horario de clase: motivo + intervalo opcional.
	 */
	setHabilitacion(horarioId: number, habilitada: boolean, apertura?: AperturaSalaRequest): Observable<boolean> {
		return this.http.put<boolean>(
			`${this.baseUrl}/api/Videoconferencia/${horarioId}/habilitacion`,
			{ habilitada, desde: apertura?.desde ?? null, hasta: apertura?.hasta ?? null, motivo: apertura?.motivo ?? null },
		);
	}

	/**
	 * Latido de presencia del moderador dentro de la sala: mientras llegue, la sala habilitada queda abierta
	 * a los estudiantes fuera de horario. Falla en silencio — un latido perdido solo adelanta el cierre.
	 */
	sendPresencia(horarioId: number): Observable<boolean> {
		return this.http
			.post<boolean>(`${this.baseUrl}/api/Videoconferencia/${horarioId}/presencia`, {})
			.pipe(catchError((err) => {
				logger.warn('[Videoconferencias] presencia failed:', err);
				return of(false);
			}));
	}

	/** Excepción auditada del moderador para entrar fuera de la ventana horaria (motivo obligatorio). */
	requestExcepcion(roomName: string, motivo: string): Observable<JaaSTokenResponse> {
		return this.http.post<JaaSTokenResponse>(
			`${this.baseUrl}/api/Videoconferencia/token/excepcion`,
			{ roomName, motivo },
		);
	}

	/** Refleja en el store el valor de habilitación confirmado por el backend. */
	applyHabilitacionLocal(horarioId: number, habilitada: boolean): void {
		this.store.updateHabilitacion(horarioId, habilitada);
	}

	/**
	 * Genera el nombre de sala determinístico para Jitsi. En la sede demo antepone `demo` para que la sala quede
	 * marcada en el servicio externo (ADR-0015); el BE acepta ambos prefijos y valida contra el horario demo.
	 */
	getRoomName(horarioId: number, cursoNombre: string): string {
		const sanitized = cursoNombre
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '') // Quitar acentos (ó → o)
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '')
			.replace(/(^-|-$)/g, '');
		const prefijo = this.authService.esDemo() ? 'educawebsalademo' : 'educawebsala';
		return `${prefijo}${horarioId}${sanitized}`;
	}
	// #endregion

	// #region Helpers privados
	/** Resuelve el endpoint de horarios consultando la policy del rol. */
	private getHorariosByRole(strict = false): Observable<HorarioDto[]> {
		const endpoint = getHorarioEndpoint(this.userProfile.userRole());
		const entityId = this.userProfile.entityId();

		const HORARIO_ENDPOINTS: Record<string, string> = {
			'mis-horarios': `${this.baseUrl}/api/EstudianteCurso/mis-horarios`,
			'by-profesor': `${this.baseUrl}/api/Horario/profesor/${entityId}`,
			all: `${this.baseUrl}/api/Horario`,
		};

		return this.http
			.get<HorarioDto[]>(HORARIO_ENDPOINTS[endpoint])
			.pipe(
				catchError((err) => {
					logger.warn('[Videoconferencias] getHorarios failed:', err);
					return strict ? throwError(() => err) : of([]);
				}),
			);
	}

	private mapToItems(horarios: HorarioDto[]): VideoconferenciaItem[] {
		return horarios.map((h) => ({
			horarioId: h.id,
			cursoId: h.cursoId,
			cursoNombre: h.cursoNombre,
			salonDescripcion: h.salonDescripcion,
			diaSemana: h.diaSemana,
			diaSemanaDescripcion: h.diaSemanaDescripcion,
			horaInicio: h.horaInicio,
			horaFin: h.horaFin,
			profesorNombreCompleto: h.profesorNombreCompleto,
			cantidadEstudiantes: h.cantidadEstudiantes,
			habilitada: h.habilitada,
			aperturaFueraDeHorario: h.aperturaFueraDeHorario ?? false,
			aperturaDesde: h.aperturaDesde ?? null,
			aperturaHasta: h.aperturaHasta ?? null,
			momentoHoy: h.momentoHoy ?? null,
			salaAbierta: h.salaAbierta ?? false,
			anio: h.anio ?? null,
			gradoSeccionDescripcion: h.gradoSeccionDescripcion ?? null,
			tieneClaseHoy: h.tieneClaseHoy ?? false,
			diaActual: h.diaActual ?? null,
			minutosParaInicio: h.minutosParaInicio ?? null,
			minutosParaFin: h.minutosParaFin ?? null,
		}));
	}
	// #endregion
}
// #endregion
