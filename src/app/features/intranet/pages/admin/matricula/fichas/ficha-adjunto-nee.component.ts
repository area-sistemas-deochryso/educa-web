// #region Imports
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { ADJUNTO_ACCEPT } from './ficha-form.adjunto';
// #endregion

/**
 * Documento adjunto de la necesidad educativa especial (xrepo-131 F10): «Documento adjunto (PDF, JPG o PNG, hasta 5 MB)».
 * Presentacional: muestra el nombre del adjunto actual con «Descargar» y «Quitar» y un selector de archivo. La validación,
 * la subida y la confirmación de «Quitar» las hace quien lo usa.
 */
@Component({
	selector: 'app-ficha-adjunto-nee',
	standalone: true,
	templateUrl: './ficha-adjunto-nee.component.html',
	styleUrl: './ficha-adjunto-nee.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaAdjuntoNeeComponent {
	/** Nombre del adjunto actual (el guardado o el que espera al guardado); `null` = ninguno. */
	readonly nombre = input<string | null>(null);
	/** El archivo está guardado en el servidor: solo entonces se puede descargar. */
	readonly guardado = input(false);
	/** Elegido pero todavía sin subir (se sube al guardar la ficha). */
	readonly enCola = input(false);
	readonly ocupado = input(false);
	readonly error = input<string | null>(null);
	/** Ficha de solo consulta: no se sube ni se quita nada. */
	readonly soloLectura = input(false);

	readonly elegir = output<File>();
	readonly quitar = output();
	readonly descargar = output();

	protected readonly accept = ADJUNTO_ACCEPT;

	protected alElegir(evento: Event): void {
		const entrada = evento.target as HTMLInputElement;
		const archivo = entrada.files?.item(0) ?? null;
		// Se vacía el control para poder volver a elegir el mismo archivo después de un rechazo.
		entrada.value = '';
		if (archivo !== null) this.elegir.emit(archivo);
	}
}
