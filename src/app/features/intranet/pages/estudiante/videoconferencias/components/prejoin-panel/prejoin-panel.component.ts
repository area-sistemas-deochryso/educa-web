import {
	AfterViewInit,
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	computed,
	effect,
	inject,
	input,
	output,
	signal,
	viewChild,
} from '@angular/core';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { EduButton } from '@edu-ui';
import { MedioKind, PrejoinMediaService, detenerPistas, mensajeFalla } from '../../services/prejoin-media.service';

/** Estado inicial del micrófono y la cámara con que se entra a la sala (Jitsi: «silenciado» = apagado). */
export interface PrejoinSeleccion {
	readonly audioMuted: boolean;
	readonly videoMuted: boolean;
}

/**
 * «Antes de entrar»: el estudiante decide si entra con micrófono y cámara. Solo pide permiso al encender un
 * interruptor. Un permiso negado o un equipo sin dispositivo se dicen con texto y **nunca bloquean la entrada**.
 */
@Component({
	selector: 'app-prejoin-panel',
	standalone: true,
	imports: [EduButton],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './prejoin-panel.component.html',
	styleUrl: './prejoin-panel.component.scss',
})
export class PrejoinPanelComponent implements AfterViewInit {
	private readonly media = inject(PrejoinMediaService);
	private readonly destroyRef = inject(DestroyRef);

	readonly sala = input.required<VideoconferenciaItem>();
	readonly entrar = output<PrejoinSeleccion>();
	readonly cancelar = output<void>();

	private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
	private readonly video = viewChild<ElementRef<HTMLVideoElement>>('vista');

	protected readonly micOn = signal(false);
	protected readonly camOn = signal(false);
	protected readonly probando = signal<MedioKind | null>(null);
	protected readonly micAviso = signal<string | null>(null);
	protected readonly camAviso = signal<string | null>(null);
	protected readonly stream = signal<MediaStream | null>(null);
	protected readonly estadoCamara = computed(() => (this.camOn() ? 'Así te verá tu profesor' : 'Tu cámara está apagada'));

	private destruido = false;

	constructor() {
		effect(() => {
			const el = this.video()?.nativeElement;
			if (el) el.srcObject = this.stream();
		});
		this.destroyRef.onDestroy(() => {
			this.destruido = true;
			detenerPistas(this.stream());
		});
	}

	ngAfterViewInit(): void {
		this.titulo().nativeElement.focus();
	}

	protected async onToggleMic(): Promise<void> {
		if (this.probando()) return;
		this.micAviso.set(null);
		if (this.micOn()) {
			this.micOn.set(false);
			return;
		}

		this.probando.set('audio');
		const r = await this.media.solicitar('audio');
		this.probando.set(null);
		if (this.destruido) return detenerPistas(r.ok ? r.stream : null);

		// El micrófono solo se prueba: el medio real lo abre Jitsi al entrar.
		if (r.ok) detenerPistas(r.stream);
		this.micOn.set(r.ok);
		if (!r.ok) this.micAviso.set(mensajeFalla('audio', r.falla));
	}

	protected async onToggleCam(): Promise<void> {
		if (this.probando()) return;
		this.camAviso.set(null);
		if (this.camOn()) {
			this.apagarCamara();
			return;
		}

		this.probando.set('video');
		const r = await this.media.solicitar('video');
		this.probando.set(null);
		if (this.destruido) return detenerPistas(r.ok ? r.stream : null);

		if (r.ok) {
			this.stream.set(r.stream);
			this.camOn.set(true);
		} else {
			this.camAviso.set(mensajeFalla('video', r.falla));
		}
	}

	protected onEntrar(): void {
		const seleccion = { audioMuted: !this.micOn(), videoMuted: !this.camOn() };
		this.apagarCamara();
		this.entrar.emit(seleccion);
	}

	protected onCancelar(): void {
		this.apagarCamara();
		this.cancelar.emit();
	}

	private apagarCamara(): void {
		detenerPistas(this.stream());
		this.stream.set(null);
		this.camOn.set(false);
	}
}
