import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { resolveErrorMessage } from '@core/helpers';
import { ErrorHandlerService } from '@core/services';
import { PageHeaderComponent } from '@intranet-shared/components';
import { EduStateBlock } from '@edu-ui';
import { VideoconferenciasFacade } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.facade';
import type { AperturaSalaRequest, VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { VideoconferenciaSalaComponent } from '@features/intranet/pages/cross-role/videoconferencias/components/videoconferencia-sala/videoconferencia-sala.component';
import { VideoconferenciaExcepcionDialogComponent } from '@features/intranet/pages/cross-role/videoconferencias/components/videoconferencia-excepcion-dialog/videoconferencia-excepcion-dialog.component';
import { VideoconferenciaAperturaDialogComponent } from '@features/intranet/pages/cross-role/videoconferencias/components/videoconferencia-apertura-dialog/videoconferencia-apertura-dialog.component';
import { SalaProfesorCardComponent } from './components/sala-profesor-card/sala-profesor-card.component';
import { estadoSalaProfesor, ordenarSalasProfesor, salasDeHoy } from './services/estado-sala-profesor';

/** Cada cuánto se relee el estado de las salas: lo decide el servidor y cambia con la clase y con la presencia. */
const REFRESH_INTERVAL_MS = 30_000;

export type FiltroSalas = 'hoy' | 'todas';

/** Videoconferencias del profesor: estado de cada sala según el servidor, apertura a estudiantes y entrada. */
@Component({
	selector: 'app-profesor-videoconferencias',
	standalone: true,
	imports: [
		PageHeaderComponent,
		EduStateBlock,
		SalaProfesorCardComponent,
		VideoconferenciaSalaComponent,
		VideoconferenciaExcepcionDialogComponent,
		VideoconferenciaAperturaDialogComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './profesor-videoconferencias.component.html',
	styleUrl: './profesor-videoconferencias.component.scss',
})
export class ProfesorVideoconferenciasComponent implements OnInit {
	private readonly facade = inject(VideoconferenciasFacade);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly destroyRef = inject(DestroyRef);

	protected readonly vm = this.facade.vm;
	/** Hora de referencia para la pista de entrada; se renueva con cada relectura del servidor. */
	protected readonly ahora = signal(new Date());

	private readonly filtroElegido = signal<FiltroSalas | null>(null);
	protected readonly deHoy = computed(() => salasDeHoy(this.vm().items));
	/** Sin elección explícita: «Hoy» si hay clases hoy; si no, toda la semana. */
	protected readonly filtro = computed<FiltroSalas>(() => this.filtroElegido() ?? (this.deHoy().length > 0 ? 'hoy' : 'todas'));
	protected readonly salas = computed(() => ordenarSalasProfesor(this.filtro() === 'hoy' ? this.deHoy() : this.vm().items));

	protected readonly activeRoomName = computed(() => {
		const sala = this.vm().activeSala;
		return sala ? this.facade.getRoomName(sala.horarioId, sala.cursoNombre) : '';
	});

	protected readonly excepcionDialog = viewChild(VideoconferenciaExcepcionDialogComponent);
	protected readonly excepcionSaving = signal(false);
	protected readonly savingHabilitacion = signal<ReadonlySet<number>>(new Set());
	private excepcionItem: VideoconferenciaItem | null = null;

	protected readonly aperturaDialog = viewChild(VideoconferenciaAperturaDialogComponent);
	protected readonly aperturaSaving = signal(false);
	/** Horario cuyo interruptor el profesor acaba de encender y espera la confirmación del diálogo de apertura. */
	protected readonly pendingApertura = signal<number | null>(null);
	private aperturaItem: VideoconferenciaItem | null = null;

	ngOnInit(): void {
		this.facade.loadCursos({ strict: true });

		timer(REFRESH_INTERVAL_MS, REFRESH_INTERVAL_MS)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => {
				if (this.vm().inSala) return;
				this.ahora.set(new Date());
				this.facade.refreshCursos();
			});
	}

	protected setFiltro(filtro: FiltroSalas): void {
		this.filtroElegido.set(filtro);
	}

	protected onRetry(): void {
		this.facade.loadCursos({ strict: true });
	}

	protected onUnirse(sala: VideoconferenciaItem): void {
		this.facade.enterSala(sala);
	}

	protected isSaving(sala: VideoconferenciaItem): boolean {
		return this.savingHabilitacion().has(sala.horarioId);
	}

	protected habilitadaDe(sala: VideoconferenciaItem): boolean {
		return sala.habilitada || this.pendingApertura() === sala.horarioId;
	}

	protected onCambiarHabilitacion(sala: VideoconferenciaItem, habilitada: boolean): void {
		// Abrir con la clase no en curso (según el servidor) exige motivo e intervalo opcional: se pide en el diálogo.
		if (habilitada && estadoSalaProfesor(sala).fueraDeClase) {
			this.aperturaItem = sala;
			this.pendingApertura.set(sala.horarioId);
			this.aperturaDialog()?.open({ cursoNombre: sala.cursoNombre });
			return;
		}
		this.guardarHabilitacion(sala, habilitada);
	}

	protected onCerrarApertura(): void {
		this.pendingApertura.set(null);
		this.aperturaItem = null;
	}

	protected onConfirmarApertura(apertura: AperturaSalaRequest): void {
		const item = this.aperturaItem;
		if (!item) return;
		this.aperturaSaving.set(true);
		this.guardarHabilitacion(item, true, apertura, () => this.aperturaDialog()?.close(), () => this.aperturaSaving.set(false));
	}

	private guardarHabilitacion(
		item: VideoconferenciaItem,
		habilitada: boolean,
		apertura?: AperturaSalaRequest,
		onSuccess?: () => void,
		onFinalize?: () => void,
	): void {
		this.savingHabilitacion.update((s) => new Set(s).add(item.horarioId));

		this.facade
			.setHabilitacion(item.horarioId, habilitada, apertura)
			.pipe(
				finalize(() => {
					this.savingHabilitacion.update((s) => {
						const next = new Set(s);
						next.delete(item.horarioId);
						return next;
					});
					onFinalize?.();
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe({
				next: (nuevoValor) => {
					this.facade.applyHabilitacionLocal(item.horarioId, nuevoValor);
					onSuccess?.();
					// El servidor evalúa la apertura (presencia/intervalo): se relee para reflejar el estado real.
					this.ahora.set(new Date());
					this.facade.refreshCursos();
				},
				error: (err) => {
					this.errorHandler.showError('Error', resolveErrorMessage(err, 'No se pudo cambiar el estado de la sala'));
				},
			});
	}

	protected onSolicitarExcepcion(sala: VideoconferenciaItem): void {
		this.excepcionItem = sala;
		this.excepcionDialog()?.open({ cursoNombre: sala.cursoNombre });
	}

	protected onConfirmarExcepcion(motivo: string): void {
		const item = this.excepcionItem;
		if (!item) return;

		const roomName = this.facade.getRoomName(item.horarioId, item.cursoNombre);
		this.excepcionSaving.set(true);

		this.facade
			.requestExcepcion(roomName, motivo)
			.pipe(finalize(() => this.excepcionSaving.set(false)), takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (token) => {
					this.excepcionDialog()?.close();
					this.facade.enterSalaConExcepcion(item, token);
				},
				error: (err) => {
					this.errorHandler.showError('Error', resolveErrorMessage(err, 'No se pudo habilitar la excepción'));
				},
			});
	}
}
