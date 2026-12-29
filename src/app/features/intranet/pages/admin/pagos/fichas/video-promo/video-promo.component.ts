import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	computed,
	effect,
	inject,
	input,
	signal,
	untracked,
	viewChild,
} from '@angular/core';

import { VideoPromo, filtrarVigentes, formatearDuracion, videoSrc } from './video-promo.config';

const INACTIVIDAD_AMPLIADA_MS = 60_000;
const FOCUSABLES = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * Reproductor promocional de matrícula para la tablet de inscripción. Autoplay siempre mudo (con `playsinline`),
 * avanza solo por la lista y vuelve al primero al terminar el último. Sin pista de subtítulos: los videos no la traen.
 * `pausar` permite que la pantalla anfitriona lo detenga (p. ej. mientras el padre firma).
 */
@Component({
	selector: 'app-video-promo',
	standalone: true,
	templateUrl: './video-promo.component.html',
	styleUrl: './video-promo.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoPromoComponent {
	private readonly destroyRef = inject(DestroyRef);

	readonly lista = input.required<VideoPromo[]>();
	readonly modo = input<'chips' | 'lista'>('chips');
	readonly pausar = input<boolean>(false);

	private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('video');
	private readonly videoAmpRef = viewChild<ElementRef<HTMLVideoElement>>('videoAmp');
	private readonly overlayRef = viewChild<ElementRef<HTMLDialogElement>>('overlay');
	private readonly cerrarRef = viewChild<ElementRef<HTMLButtonElement>>('cerrarBtn');
	private readonly ampliarRef = viewChild<ElementRef<HTMLButtonElement>>('ampliarBtn');

	readonly indice = signal(0);
	readonly silenciado = signal(true);
	readonly ampliado = signal(false);
	readonly falloCarga = signal(false);
	readonly progreso = signal(0);
	readonly detenido = signal(false);

	readonly videos = computed(() => filtrarVigentes(this.lista()));
	readonly total = computed(() => this.videos().length);
	readonly indiceEfectivo = computed(() => Math.min(this.indice(), Math.max(this.total() - 1, 0)));
	readonly actual = computed<VideoPromo | undefined>(() => this.videos()[this.indiceEfectivo()]);
	readonly src = computed(() => {
		const v = this.actual();
		return v ? videoSrc(v) : '';
	});

	private temporizador: ReturnType<typeof setTimeout> | null = null;
	private tiempoGuardado = 0;
	private estabaPausadoExterno = false;

	constructor() {
		effect(() => {
			const externo = this.pausar();
			const principal = this.videoRef()?.nativeElement;
			untracked(() => {
				if (externo) {
					this.activo(principal)?.pause();
					this.estabaPausadoExterno = true;
				} else if (this.estabaPausadoExterno) {
					this.estabaPausadoExterno = false;
					if (!this.detenido()) this.reproducir(this.activo(principal));
				}
			});
		});
		this.destroyRef.onDestroy(() => this.limpiarTemporizador());
	}

	/** Video que el usuario está viendo (el ampliado si el overlay está abierto). */
	private activo(principal?: HTMLVideoElement): HTMLVideoElement | undefined {
		return this.videoAmpRef()?.nativeElement ?? principal ?? this.videoRef()?.nativeElement;
	}

	private reproducir(v: HTMLVideoElement | undefined): void {
		if (!v || this.pausar()) return;
		this.detenido.set(false);
		const p = v.play() as Promise<void> | undefined;
		// Si el navegador rechaza reproducir con sonido, se vuelve a mudo: nunca autoplay con sonido.
		p?.catch(() => this.silenciado.set(true));
	}

	formatear(seg: number): string {
		return formatearDuracion(seg);
	}

	irA(i: number): void {
		this.indice.set(i);
		this.reiniciarEstado();
		this.tocado();
	}

	siguiente(): void {
		const n = this.total();
		if (n === 0) return;
		this.irA((this.indiceEfectivo() + 1) % n);
		if (n === 1) this.repetir();
	}

	anterior(): void {
		const n = this.total();
		if (n === 0) return;
		this.irA((this.indiceEfectivo() - 1 + n) % n);
		if (n === 1) this.repetir();
	}

	repetir(): void {
		const v = this.activo();
		if (v) {
			v.currentTime = 0;
			this.reproducir(v);
		}
		this.falloCarga.set(false);
		this.tocado();
	}

	alternarSonido(): void {
		this.silenciado.update((s) => !s);
		this.tocado();
	}

	alternarPausa(): void {
		const v = this.activo();
		if (!v) return;
		if (v.paused) {
			this.reproducir(v);
		} else {
			v.pause();
			this.detenido.set(true);
		}
		this.tocado();
	}

	alTerminar(): void {
		this.siguiente();
	}

	alActualizarTiempo(v: HTMLVideoElement): void {
		this.tiempoGuardado = v.currentTime;
		this.progreso.set(v.duration > 0 ? Math.min(100, (v.currentTime / v.duration) * 100) : 0);
	}

	alFallar(): void {
		this.falloCarga.set(true);
	}

	/** Al cargar: retoma desde donde iba (al abrir/cerrar la vista ampliada) y arranca explícito, con respaldo a mudo. */
	alCargar(v: HTMLVideoElement): void {
		this.falloCarga.set(false);
		if (this.tiempoGuardado > 0 && Number.isFinite(v.duration) && this.tiempoGuardado < v.duration) {
			v.currentTime = this.tiempoGuardado;
		}
		if (this.pausar() || this.detenido()) v.pause();
		else this.reproducir(v);
	}

	private reiniciarEstado(): void {
		this.progreso.set(0);
		this.tiempoGuardado = 0;
		this.falloCarga.set(false);
	}

	// #region Vista ampliada
	ampliar(): void {
		this.ampliado.set(true);
		this.tocado();
		setTimeout(() => {
			const dlg = this.overlayRef()?.nativeElement;
			if (dlg && !dlg.open) dlg.showModal();
			this.cerrarRef()?.nativeElement.focus();
		});
	}

	cerrar(): void {
		if (!this.ampliado()) return;
		this.limpiarTemporizador();
		this.detenido.set(false);
		this.ampliado.set(false);
		this.ampliarRef()?.nativeElement.focus();
	}

	/** Cada toque dentro del overlay reinicia el conteo de 60 s; sin toques, vuelve solo a la ficha. */
	tocado(): void {
		this.limpiarTemporizador();
		if (!this.ampliado()) return;
		this.temporizador = setTimeout(() => this.cerrar(), INACTIVIDAD_AMPLIADA_MS);
	}

	/** Atrapa Tab dentro del overlay. */
	alTeclaOverlay(e: KeyboardEvent): void {
		this.tocado();
		if (e.key !== 'Tab') return;
		const items = Array.from(this.overlayRef()?.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLES) ?? []);
		if (items.length === 0) return;
		const primero = items[0];
		const ultimo = items[items.length - 1];
		const enActivo = document.activeElement;
		if (e.shiftKey && enActivo === primero) {
			e.preventDefault();
			ultimo.focus();
		} else if (!e.shiftKey && enActivo === ultimo) {
			e.preventDefault();
			primero.focus();
		}
	}

	private limpiarTemporizador(): void {
		if (this.temporizador !== null) {
			clearTimeout(this.temporizador);
			this.temporizador = null;
		}
	}
	// #endregion
}
