// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { logger } from '@core/helpers';
import type { FichaDetalle, FichaFirmaCongelada, FichaFirmaDatos, FichaFirmanteRol } from '@data/models';
import { FichasApiService } from '../services/fichas-api.service';
import {
	type ErrorHttpFirma,
	firmanteInicial,
	mensajeDeErrorFirma,
	mensajeDeErrorLectura,
	motivoSinFirma,
	puedeConfirmar,
	siguienteFirmante,
} from './ficha-firma.logic';
// #endregion

export type ResultadoFirmar = { tipo: 'firmada' } | { tipo: 'recargada' } | { tipo: 'error' };

/**
 * Estado de la pantalla «Firmar ficha» (xrepo-125 F10, INV-PG28). Se provee a nivel de componente.
 * - Carga el detalle y la firma juntos; `version` del GET viaja en el POST: si los datos cambiaron el servidor responde
 *   409 y se vuelve a cargar (la firma dibujada se descarta: se firmó sobre otros datos).
 * - 4xx/429 nunca se reintentan. Nada de la ficha, el documento ni la imagen se registra en logs (INV-PG21): solo el status.
 * - La imagen de una firma congelada llega como blob del API y se muestra con un object URL que se revoca al cambiar de
 *   firma, al cerrarla y al destruir (nunca queda una URL pública).
 */
@Injectable()
export class FichaFirmaFacade {
	private readonly api = inject(FichasApiService);
	private readonly destroyRef = inject(DestroyRef);

	readonly ficha = signal<FichaDetalle | null>(null);
	readonly firma = signal<FichaFirmaDatos | null>(null);
	readonly cargando = signal(true);
	readonly errorCarga = signal<string | null>(null);

	readonly firmante = signal<FichaFirmanteRol | null>(null);
	readonly hayTrazo = signal(false);
	readonly enviando = signal(false);
	readonly errorFirma = signal<string | null>(null);
	/** Se acaba de registrar una firma en esta visita: muestra la confirmación. */
	readonly firmada = signal(false);
	/** El servidor pidió volver a mostrar los datos tras un 409. */
	readonly recargadaPorCambio = signal(false);

	// Firma congelada que se está viendo.
	readonly verId = signal<number | null>(null);
	readonly congelada = signal<FichaFirmaCongelada | null>(null);
	readonly imagenUrl = signal<string | null>(null);
	readonly cargandoCongelada = signal(false);
	readonly errorCongelada = signal<string | null>(null);

	readonly motivo = computed(() => motivoSinFirma(this.firma(), this.ficha()));
	readonly puedeConfirmar = computed(() =>
		puedeConfirmar({
			hayTrazo: this.hayTrazo(),
			firmante: this.firmante(),
			firma: this.firma(),
			enviando: this.enviando(),
			motivo: this.motivo(),
		}),
	);

	private idActual: number | null = null;
	/** Descarta respuestas de una petición vieja si se pidió otra firma entre medias. */
	private secuenciaCongelada = 0;

	constructor() {
		this.destroyRef.onDestroy(() => this.revocarImagen());
	}

	async cargar(id: number): Promise<void> {
		this.idActual = id;
		this.cargando.set(true);
		this.errorCarga.set(null);
		try {
			const [ficha, firma] = await Promise.all([firstValueFrom(this.api.detalle(id)), firstValueFrom(this.api.firma(id))]);
			this.ficha.set(ficha);
			this.aplicarFirma(firma);
		} catch (err) {
			logger.error('[FichaFirmaFacade] Error al cargar la firma', (err as ErrorHttpFirma).status);
			this.errorCarga.set(mensajeDeErrorLectura(err as ErrorHttpFirma));
		} finally {
			this.cargando.set(false);
		}
	}

	recargar(): void {
		if (this.idActual !== null) void this.cargar(this.idActual);
	}

	elegirFirmante(rol: FichaFirmanteRol): void {
		this.firmante.set(rol);
	}

	setHayTrazo(valor: boolean): void {
		this.hayTrazo.set(valor);
	}

	/** Envía la firma. El PNG ya viene exportado y dentro del límite. Un segundo clic mientras envía no hace nada. */
	async firmar(imagen: Blob): Promise<ResultadoFirmar> {
		const firma = this.firma();
		const firmante = this.firmante();
		if (this.idActual === null || !firma || !firmante || this.enviando()) return { tipo: 'error' };
		this.enviando.set(true);
		this.errorFirma.set(null);
		this.firmada.set(false);
		this.recargadaPorCambio.set(false);
		try {
			const nueva = await firstValueFrom(this.api.firmar(this.idActual, imagen, firmante, firma.version));
			this.aplicarFirma(nueva);
			// Lista para firmar como el otro sin recargar: se elige a quien aún no firmó.
			this.firmante.set(siguienteFirmante(nueva, firmante));
			this.hayTrazo.set(false);
			this.firmada.set(true);
			// El estado de la etiqueta de la ficha cambió: se refleja sin volver a pedir el detalle completo.
			const ficha = this.ficha();
			if (ficha) this.ficha.set({ ...ficha, firmaEstado: nueva.estado });
			return { tipo: 'firmada' };
		} catch (err) {
			logger.error('[FichaFirmaFacade] Error al firmar la ficha', (err as ErrorHttpFirma).status);
			const r = mensajeDeErrorFirma(err as ErrorHttpFirma);
			this.errorFirma.set(r.mensaje);
			if (r.recargar && this.idActual !== null) {
				this.hayTrazo.set(false);
				this.recargadaPorCambio.set(true);
				await this.cargar(this.idActual);
				return { tipo: 'recargada' };
			}
			return { tipo: 'error' };
		} finally {
			this.enviando.set(false);
		}
	}

	/** Falta de un PNG válido (lienzo vacío o más de 500 KB a cualquier escala): se avisa sin llamar al servidor. */
	avisarImagenInvalida(): void {
		this.errorFirma.set('No se pudo preparar la firma. Bórrala, vuelve a firmar con un trazo más simple y confirma de nuevo.');
	}

	// #region Firma congelada
	async ver(firmaId: number): Promise<void> {
		if (this.idActual === null) return;
		const secuencia = ++this.secuenciaCongelada;
		this.revocarImagen();
		this.verId.set(firmaId);
		this.congelada.set(null);
		this.errorCongelada.set(null);
		this.cargandoCongelada.set(true);
		try {
			const [congelada, blob] = await Promise.all([
				firstValueFrom(this.api.firmaCongelada(this.idActual, firmaId)),
				firstValueFrom(this.api.firmaImagen(this.idActual, firmaId)),
			]);
			if (secuencia !== this.secuenciaCongelada) return;
			this.congelada.set(congelada);
			this.imagenUrl.set(URL.createObjectURL(blob));
		} catch (err) {
			if (secuencia !== this.secuenciaCongelada) return;
			logger.error('[FichaFirmaFacade] Error al ver la firma', (err as ErrorHttpFirma).status);
			this.errorCongelada.set(mensajeDeErrorLectura(err as ErrorHttpFirma));
		} finally {
			if (secuencia === this.secuenciaCongelada) this.cargandoCongelada.set(false);
		}
	}

	cerrarVista(): void {
		this.secuenciaCongelada++;
		this.revocarImagen();
		this.verId.set(null);
		this.congelada.set(null);
		this.errorCongelada.set(null);
		this.cargandoCongelada.set(false);
	}

	private revocarImagen(): void {
		const url = this.imagenUrl();
		if (url) URL.revokeObjectURL(url);
		this.imagenUrl.set(null);
	}
	// #endregion

	private aplicarFirma(firma: FichaFirmaDatos): void {
		this.firma.set(firma);
		// Si quien estaba elegido ya no puede firmar, se pierde la elección; con uno solo se preselecciona.
		const actual = this.firmante();
		if (actual === null || !firma.firmantes.some((f) => f.rol === actual)) this.firmante.set(firmanteInicial(firma));
	}
}
