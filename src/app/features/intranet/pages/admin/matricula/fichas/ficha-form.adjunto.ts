// #region Adjunto de la necesidad educativa especial (xrepo-131 F10)
/** Tamaño máximo del documento adjunto: 5 MB. El servidor decide; aquí solo se evita un viaje inútil. */
export const ADJUNTO_MAX_BYTES = 5 * 1024 * 1024;

/** Extensiones y tipos MIME que acepta el adjunto: PDF, JPG o PNG. */
export const ADJUNTO_EXTENSIONES: readonly string[] = ['pdf', 'jpg', 'jpeg', 'png'];
export const ADJUNTO_TIPOS: readonly string[] = ['application/pdf', 'image/jpeg', 'image/png'];

/** Valor del atributo `accept` del selector de archivo. */
export const ADJUNTO_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

export interface ArchivoAdjunto {
	name: string;
	size: number;
	type: string;
}

const extensionDe = (nombre: string): string => {
	const punto = nombre.lastIndexOf('.');
	return punto < 0 ? '' : nombre.slice(punto + 1).toLowerCase();
};

/**
 * Valida el archivo en el cliente. `null` = se puede enviar; si no, el mensaje en español para la persona. El tipo se mira
 * por extensión (el navegador no siempre informa el MIME) y, si lo informa, también por MIME. El servidor tiene la última palabra.
 */
export function errorDeAdjunto(archivo: ArchivoAdjunto): string | null {
	if (archivo.size <= 0) return 'El documento está vacío.';
	const extensionValida = ADJUNTO_EXTENSIONES.includes(extensionDe(archivo.name));
	const tipoValido = archivo.type === '' || ADJUNTO_TIPOS.includes(archivo.type);
	if (!extensionValida || !tipoValido) return 'El documento debe ser un PDF, JPG o PNG.';
	if (archivo.size > ADJUNTO_MAX_BYTES) return 'El documento pesa más de 5 MB.';
	return null;
}
// #endregion
