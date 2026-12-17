import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import { PageHeaderComponent } from '@intranet-shared/components';
import { VideoconferenciasFacade } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.facade';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { VideoconferenciaSalaComponent } from '@features/intranet/pages/cross-role/videoconferencias/components/videoconferencia-sala/videoconferencia-sala.component';
import { EduStateBlock } from '@edu-ui';
import { PrejoinPanelComponent, PrejoinSeleccion } from './components/prejoin-panel/prejoin-panel.component';
import { SalaCardComponent } from './components/sala-card/sala-card.component';
import { ordenarSalas } from './services/estado-sala-estudiante';

/** Cada cuánto se relee el estado de las salas: lo decide el servidor y cambia con la clase y con el profesor. */
const REFRESH_INTERVAL_MS = 30_000;

/** Videoconferencias del estudiante: cada sala dice con texto si está abierta, y «Unirme» pasa por la pantalla previa. */
@Component({
	selector: 'app-estudiante-videoconferencias',
	standalone: true,
	imports: [PageHeaderComponent, EduStateBlock, SalaCardComponent, PrejoinPanelComponent, VideoconferenciaSalaComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-videoconferencias.component.html',
	styleUrl: './estudiante-videoconferencias.component.scss',
})
export class EstudianteVideoconferenciasComponent implements OnInit {
	private readonly facade = inject(VideoconferenciasFacade);
	private readonly destroyRef = inject(DestroyRef);
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

	protected readonly vm = this.facade.vm;
	protected readonly salas = computed(() => ordenarSalas(this.vm().items));
	protected readonly activeRoomName = computed(() => {
		const sala = this.vm().activeSala;
		return sala ? this.facade.getRoomName(sala.horarioId, sala.cursoNombre) : '';
	});

	/** Sala para la que está abierta la pantalla previa (copia del momento del clic). */
	protected readonly previa = signal<VideoconferenciaItem | null>(null);
	protected readonly seleccion = signal<PrejoinSeleccion>({ audioMuted: true, videoMuted: true });

	ngOnInit(): void {
		this.facade.loadCursos({ strict: true });

		timer(REFRESH_INTERVAL_MS, REFRESH_INTERVAL_MS)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => {
				if (!this.vm().inSala) this.facade.refreshCursos();
			});
	}

	protected onRetry(): void {
		this.facade.loadCursos({ strict: true });
	}

	protected onUnirse(sala: VideoconferenciaItem): void {
		this.previa.set(sala);
	}

	protected onEntrar(sala: VideoconferenciaItem, seleccion: PrejoinSeleccion): void {
		this.seleccion.set(seleccion);
		this.previa.set(null);
		this.facade.enterSala(sala);
	}

	protected onCancelar(): void {
		const id = this.previa()?.horarioId;
		this.previa.set(null);
		// Devuelve el foco al botón que abrió la pantalla previa (el panel que lo tenía ya no existe).
		queueMicrotask(() => setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`#unirme-${id} button`)?.focus()));
	}
}
