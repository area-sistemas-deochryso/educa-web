// #region Imports
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { logger, showBlobInWindowOrDownload } from '@core/helpers';
import { FichasApiService } from '../services/fichas-api.service';
// #endregion

export interface ErrorHttpPdf {
	status?: number;
}

const MENSAJE_GENERICO = 'No se pudo generar el PDF de la ficha. Intenta de nuevo.';
const MENSAJE_RED = 'No hubo respuesta del servidor. Revisa tu conexión e intenta de nuevo.';
const MENSAJE_NO_EXISTE = 'La ficha ya no existe. Vuelve a la lista y actualízala.';
const MENSAJE_SIN_PERMISO = 'No tienes permiso para ver el PDF de esta ficha.';

/** Mensaje en español sin jerga según el estado HTTP; nunca el texto crudo del servidor. */
export function mensajeDeErrorPdf(err: ErrorHttpPdf | null | undefined): string {
	if (!err) return MENSAJE_GENERICO;
	if (err.status === 0) return MENSAJE_RED;
	if (err.status === 404) return MENSAJE_NO_EXISTE;
	if (err.status === 401 || err.status === 403) return MENSAJE_SIN_PERMISO;
	return MENSAJE_GENERICO;
}

/** Nombre con el que se descarga si el navegador bloquea la pestaña nueva (el mismo que fija el servidor). */
export function nombreArchivoPdf(id: number): string {
	return `ficha-inscripcion-${id}.pdf`;
}

/**
 * Pide el PDF de una ficha ya guardada y lo abre en una pestaña nueva (o lo descarga si la bloquean).
 * Se provee a nivel de componente (el error no sobrevive a la pantalla). El PDF refleja lo guardado en el servidor, nunca el formulario en pantalla. Una ficha a la vez.
 */
@Injectable()
export class FichaPdfService {
	private readonly api = inject(FichasApiService);

	/** Id de la ficha cuyo PDF se está pidiendo (`null` = ninguna). */
	readonly cargandoId = signal<number | null>(null);
	readonly error = signal<string | null>(null);

	/** Devuelve `true` si se abrió o descargó; si no, el motivo queda en `error`. */
	async ver(id: number): Promise<boolean> {
		if (this.cargandoId() !== null) return false;
		this.cargandoId.set(id);
		this.error.set(null);
		// La pestaña se abre aquí, todavía dentro del clic: tras la espera de la red el navegador ya la bloquearía.
		const ventana = window.open('', '_blank');
		try {
			const blob = await firstValueFrom(this.api.pdf(id));
			showBlobInWindowOrDownload(ventana, blob, nombreArchivoPdf(id));
			return true;
		} catch (err) {
			ventana?.close();
			// Solo el estado: el cuerpo puede traer datos de la ficha (INV-PG21).
			logger.error('[FichaPdfService] Error al pedir el PDF de la ficha', (err as ErrorHttpPdf).status);
			this.error.set(mensajeDeErrorPdf(err as ErrorHttpPdf));
			return false;
		} finally {
			this.cargandoId.set(null);
		}
	}
}
