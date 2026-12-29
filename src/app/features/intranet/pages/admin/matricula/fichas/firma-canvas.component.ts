// #region Imports
import {
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	NgZone,
	OnDestroy,
	afterNextRender,
	inject,
	input,
	output,
	signal,
	viewChild,
} from '@angular/core';

import { FICHA_FIRMA_MAX_BYTES } from '@data/models';
import { primerPngQueCabe } from './ficha-firma.logic';
// #endregion

interface Punto {
	/** Normalizados (0..1) sobre el lienzo: el trazo sobrevive a un cambio de ancho (girar el celular). */
	x: number;
	y: number;
}

const GROSOR_CSS_PX = 2.5;

/**
 * Lienzo para firmar con el dedo, un lápiz o el mouse (xrepo-125 F10). Pointer events + `touch-action: none`: el dedo
 * dibuja en vez de desplazar la página. El bitmap se reescala por `devicePixelRatio` para que el trazo no salga borroso.
 * Los trazos se guardan normalizados y se redibujan al cambiar el ancho (el redimensionado vacía el canvas).
 * No guarda nada fuera de memoria: la firma solo sale por `exportar()` hacia el API.
 */
@Component({
	selector: 'app-firma-canvas',
	standalone: true,
	templateUrl: './firma-canvas.component.html',
	styleUrl: './firma-canvas.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FirmaCanvasComponent implements OnDestroy {
	private readonly zone = inject(NgZone);
	private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');

	/** Etiqueta accesible del lienzo (lo que describe a un lector de pantalla). */
	readonly etiqueta = input('Lienzo para firmar');
	readonly deshabilitado = input(false);

	/** Cambia al dibujar el primer trazo y al borrar. */
	readonly trazoCambio = output<boolean>();

	protected readonly hayTrazo = signal(false);
	protected readonly anuncio = signal('');

	private trazos: Punto[][] = [];
	private actual: Punto[] | null = null;
	private ctx: CanvasRenderingContext2D | null = null;
	private observador: ResizeObserver | null = null;
	private anchoCss = 0;
	private altoCss = 0;
	private dpr = 1;

	constructor() {
		afterNextRender(() => this.iniciar());
	}

	ngOnDestroy(): void {
		this.observador?.disconnect();
	}

	private iniciar(): void {
		const canvas = this.canvasRef().nativeElement;
		this.ctx = canvas.getContext('2d');
		this.ajustarTamano();
		if (typeof ResizeObserver !== 'undefined') {
			// Fuera de la zona: un cambio de tamaño no debe disparar detección de cambios por sí solo.
			this.zone.runOutsideAngular(() => {
				this.observador = new ResizeObserver(() => this.ajustarTamano());
				this.observador.observe(canvas);
			});
		}
	}

	/** Reescala el bitmap al tamaño CSS × `devicePixelRatio` y redibuja lo ya trazado. */
	private ajustarTamano(): void {
		const canvas = this.canvasRef().nativeElement;
		const ancho = canvas.clientWidth;
		const alto = canvas.clientHeight;
		if (!this.ctx || ancho === 0 || alto === 0) return;
		const dpr = window.devicePixelRatio || 1;
		if (ancho === this.anchoCss && alto === this.altoCss && dpr === this.dpr) return;
		this.anchoCss = ancho;
		this.altoCss = alto;
		this.dpr = dpr;
		canvas.width = Math.round(ancho * dpr);
		canvas.height = Math.round(alto * dpr);
		this.redibujar();
	}

	private configurarPincel(): void {
		const ctx = this.ctx;
		if (!ctx) return;
		ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
		ctx.lineWidth = GROSOR_CSS_PX;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.strokeStyle = '#111827';
		ctx.fillStyle = '#111827';
	}

	private redibujar(): void {
		const ctx = this.ctx;
		if (!ctx) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		this.configurarPincel();
		for (const trazo of this.trazos) this.dibujarTrazo(trazo);
	}

	private dibujarTrazo(trazo: Punto[]): void {
		const ctx = this.ctx;
		if (!ctx || trazo.length === 0) return;
		const px = (p: Punto) => ({ x: p.x * this.anchoCss, y: p.y * this.altoCss });
		const primero = px(trazo[0]);
		if (trazo.length === 1) {
			// Un toque sin mover deja un punto, no nada.
			ctx.beginPath();
			ctx.arc(primero.x, primero.y, GROSOR_CSS_PX / 2, 0, Math.PI * 2);
			ctx.fill();
			return;
		}
		ctx.beginPath();
		ctx.moveTo(primero.x, primero.y);
		for (let i = 1; i < trazo.length; i++) {
			const p = px(trazo[i]);
			ctx.lineTo(p.x, p.y);
		}
		ctx.stroke();
	}

	// #region Puntero
	protected alBajar(e: PointerEvent): void {
		if (this.deshabilitado() || (e.pointerType === 'mouse' && e.button !== 0)) return;
		const canvas = this.canvasRef().nativeElement;
		e.preventDefault();
		canvas.setPointerCapture?.(e.pointerId);
		this.actual = [this.punto(e)];
		this.trazos.push(this.actual);
		this.dibujarTrazo(this.actual);
	}

	protected alMover(e: PointerEvent): void {
		if (!this.actual) return;
		e.preventDefault();
		const previo = this.actual[this.actual.length - 1];
		const nuevo = this.punto(e);
		this.actual.push(nuevo);
		const ctx = this.ctx;
		if (!ctx) return;
		ctx.beginPath();
		ctx.moveTo(previo.x * this.anchoCss, previo.y * this.altoCss);
		ctx.lineTo(nuevo.x * this.anchoCss, nuevo.y * this.altoCss);
		ctx.stroke();
	}

	protected alSoltar(e: PointerEvent): void {
		if (!this.actual) return;
		this.canvasRef().nativeElement.releasePointerCapture?.(e.pointerId);
		this.actual = null;
		if (!this.hayTrazo()) {
			this.hayTrazo.set(true);
			this.anuncio.set('Firma dibujada. Pulsa Confirmar firma para guardarla o Borrar para empezar de nuevo.');
			this.trazoCambio.emit(true);
		}
	}

	private punto(e: PointerEvent): Punto {
		const rect = this.canvasRef().nativeElement.getBoundingClientRect();
		const x = (e.clientX - rect.left) / (rect.width || 1);
		const y = (e.clientY - rect.top) / (rect.height || 1);
		return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
	}

	/** Alternativa de teclado para vaciar el lienzo (el trazo en sí requiere puntero). */
	protected alTecla(e: KeyboardEvent): void {
		if (e.key === 'Delete' || e.key === 'Backspace' || e.key === 'Escape') {
			e.preventDefault();
			this.borrar();
		}
	}
	// #endregion

	/** Vacía el lienzo. Lo llama el padre tras firmar o al recargar datos nuevos. */
	borrar(): void {
		const habiaTrazo = this.hayTrazo();
		this.trazos = [];
		this.actual = null;
		this.redibujar();
		this.hayTrazo.set(false);
		if (habiaTrazo) {
			this.anuncio.set('Lienzo en blanco.');
			this.trazoCambio.emit(false);
		}
	}

	/** Hay trazo sin confirmar (para el aviso al salir). */
	tieneTrazo(): boolean {
		return this.hayTrazo();
	}

	/**
	 * PNG sobre fondo blanco (un PNG transparente se vería negro en algunos visores). Si pesa más de 500 KB se reexporta
	 * a menor escala hasta que quepa; `null` si no hay trazo o ninguna escala cabe.
	 */
	async exportar(): Promise<Blob | null> {
		const origen = this.canvasRef().nativeElement;
		if (!this.hayTrazo() || origen.width === 0) return null;
		return primerPngQueCabe((escala) => this.renderPng(origen, escala), FICHA_FIRMA_MAX_BYTES);
	}

	private renderPng(origen: HTMLCanvasElement, escala: number): Promise<Blob | null> {
		const destino = document.createElement('canvas');
		destino.width = Math.max(1, Math.round(origen.width * escala));
		destino.height = Math.max(1, Math.round(origen.height * escala));
		const ctx = destino.getContext('2d');
		if (!ctx) return Promise.resolve(null);
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, destino.width, destino.height);
		ctx.drawImage(origen, 0, 0, destino.width, destino.height);
		return new Promise((resolve) => destino.toBlob((b) => resolve(b), 'image/png'));
	}
}
